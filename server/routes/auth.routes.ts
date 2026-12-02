import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import {
  signSessionToken,
  verifySessionToken,
  signChallengeToken,
  verifyChallengeToken,
  getSessionCookieOptions,
  COOKIE_NAME,
} from '../lib/session.js';
import { requireAuth } from '../middleware/auth.js';
import { logAuditEvent } from '../lib/audit.js';
import { sendLoginOtpEmail } from '../lib/mailer.js';
import { generateSixDigitOtp, hashOtp, verifyOtpHash, maskEmail } from '../lib/otp.js';
import {
  ROLES,
  OTP_EXPIRY_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
} from '../config/constants.js';

const router = Router();

const LoginSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(6).max(100),
});

const VerifyOtpSchema = z.object({
  challengeToken: z.string().trim().min(10, 'Verification session token is required'),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter a valid 6-digit verification code'),
});

const ResendOtpSchema = z.object({
  challengeToken: z.string().trim().min(10, 'Verification session token is required'),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
});

// POST /api/auth/login - Step 1: Verify password & dispatch 2FA Email OTP
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password } = LoginSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const user = await db.collection('users').findOne({
      username: username.toLowerCase(),
    });

    if (!user) {
      await logAuditEvent(db, {
        actorId: null,
        actorRole: 'ANONYMOUS',
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'user',
        details: { attemptedUsername: username, reason: 'USER_NOT_FOUND' },
      });

      res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DEACTIVATED', message: 'Account is deactivated. Contact admin.' },
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await logAuditEvent(db, {
        actorId: user._id,
        actorRole: user.role,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'user',
        details: { attemptedUsername: username, reason: 'BAD_PASSWORD' },
      });

      res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
      });
      return;
    }

    // If department user, verify parent department status
    let departmentData: { id: string; name: string; code: string } | null = null;
    if (user.role === ROLES.DEPARTMENT_USER && user.departmentId) {
      const dept = await db.collection('departments').findOne({ _id: user.departmentId });
      if (!dept || !dept.isActive) {
        res.status(403).json({
          success: false,
          error: { code: 'DEPARTMENT_DEACTIVATED', message: 'Your department is deactivated' },
        });
        return;
      }
      departmentData = {
        id: dept._id.toString(),
        name: dept.name,
        code: dept.code,
      };
    }

    // Option A (Strict): All users must have an institutional email configured for 2FA OTP delivery
    const userEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!userEmail) {
      await logAuditEvent(db, {
        actorId: user._id,
        actorRole: user.role,
        action: 'AUTH_2FA_EMAIL_MISSING',
        entityType: 'user',
        entityId: user._id,
      });

      res.status(403).json({
        success: false,
        error: {
          code: 'EMAIL_NOT_CONFIGURED',
          message: 'No institutional email configured for 2FA. Contact Admin.',
        },
      });
      return;
    }

    const now = new Date();

    // Invalidate any previous unused OTP challenges for this user
    await db.collection('loginOtps').updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now, invalidatedReason: 'NEW_LOGIN' } }
    );

    const challengeId = crypto.randomUUID();
    const otp = generateSixDigitOtp();
    const otpHash = hashOtp(challengeId, otp);
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_SECONDS * 1000);
    const maskedEmail = maskEmail(userEmail);

    await db.collection('loginOtps').insertOne({
      challengeId,
      userId: user._id,
      userRole: user.role,
      email: userEmail,
      emailMasked: maskedEmail,
      otpHash,
      attempts: 0,
      resendCount: 0,
      lastSentAt: now,
      usedAt: null,
      expiresAt,
      createdAt: now,
    });

    const mailResult = await sendLoginOtpEmail({
      to: userEmail,
      username: user.username,
      role: user.role,
      departmentName: departmentData?.name || null,
      otp,
      expiresInSeconds: OTP_EXPIRY_SECONDS,
    });

    if (!mailResult.success) {
      await db.collection('loginOtps').updateOne(
        { challengeId },
        { $set: { usedAt: new Date(), invalidatedReason: 'EMAIL_DELIVERY_FAILED' } }
      );

      res.status(503).json({
        success: false,
        error: {
          code: 'OTP_DELIVERY_FAILED',
          message: 'Unable to send verification code to your registered email. Please try again shortly or contact Admin.',
        },
      });
      return;
    }

    const challengeToken = signChallengeToken({
      userId: user._id.toString(),
      challengeId,
    });

    await logAuditEvent(db, {
      actorId: user._id,
      actorRole: user.role,
      action: 'AUTH_2FA_OTP_SENT',
      entityType: 'user',
      entityId: user._id,
      details: { maskedEmail },
    });

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your registered email',
      data: {
        requires2FA: true,
        challengeToken,
        maskedEmail,
        expiresInSeconds: OTP_EXPIRY_SECONDS,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/verify-otp - Step 2: Validate 6-digit OTP and issue session
router.post('/verify-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { challengeToken, otp } = VerifyOtpSchema.parse(req.body);

    let challengeClaims;
    try {
      challengeClaims = verifyChallengeToken(challengeToken);
    } catch {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CHALLENGE',
          message: 'Verification session expired or invalid. Please sign in again.',
        },
      });
      return;
    }

    const { db } = await connectToDatabase();
    const userObjectId = new ObjectId(challengeClaims.userId);
    const challenge = await db.collection('loginOtps').findOne({
      challengeId: challengeClaims.challengeId,
      userId: userObjectId,
    });

    if (!challenge || challenge.usedAt) {
      res.status(401).json({
        success: false,
        error: {
          code: 'OTP_INVALIDATED',
          message: 'Verification session is no longer valid. Please sign in again.',
        },
      });
      return;
    }

    const now = new Date();
    if (now > new Date(challenge.expiresAt)) {
      res.status(401).json({
        success: false,
        error: {
          code: 'OTP_EXPIRED',
          message: 'Verification code has expired. Please request a new code or sign in again.',
        },
      });
      return;
    }

    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      await db.collection('loginOtps').updateOne(
        { _id: challenge._id, usedAt: null },
        { $set: { usedAt: now, invalidatedReason: 'MAX_ATTEMPTS' } }
      );
      res.status(429).json({
        success: false,
        error: {
          code: 'OTP_MAX_ATTEMPTS',
          message: 'Too many incorrect attempts. Please sign in again to request a new code.',
        },
      });
      return;
    }

    const isOtpValid = verifyOtpHash(challenge.challengeId, otp, challenge.otpHash);
    if (!isOtpValid) {
      const nextAttempts = (challenge.attempts || 0) + 1;
      const reachedLimit = nextAttempts >= OTP_MAX_ATTEMPTS;

      await db.collection('loginOtps').updateOne(
        { _id: challenge._id },
        {
          $inc: { attempts: 1 },
          ...(reachedLimit ? { $set: { usedAt: now, invalidatedReason: 'MAX_ATTEMPTS' } } : {}),
        }
      );

      await logAuditEvent(db, {
        actorId: userObjectId,
        actorRole: challenge.userRole || 'ANONYMOUS',
        action: 'AUTH_2FA_FAILED',
        entityType: 'user',
        entityId: userObjectId,
        details: { attempts: nextAttempts, lockedOut: reachedLimit },
      });

      if (reachedLimit) {
        res.status(429).json({
          success: false,
          error: {
            code: 'OTP_MAX_ATTEMPTS',
            message: 'Maximum incorrect attempts reached. Please sign in again to request a new verification code.',
          },
        });
        return;
      }

      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_OTP',
          message: `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        },
      });
      return;
    }

    // Atomically mark OTP challenge as consumed so concurrent requests cannot reuse it
    const claimed = await db.collection('loginOtps').findOneAndUpdate(
      { _id: challenge._id, usedAt: null },
      { $set: { usedAt: now, verifiedAt: now } }
    );

    if (!claimed) {
      res.status(401).json({
        success: false,
        error: {
          code: 'OTP_ALREADY_USED',
          message: 'This verification code has already been used. Please sign in again.',
        },
      });
      return;
    }

    // Re-validate user and parent department active status
    const user = await db.collection('users').findOne({ _id: userObjectId });
    if (!user || !user.isActive) {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DEACTIVATED', message: 'Account is deactivated. Contact admin.' },
      });
      return;
    }

    let departmentData: { id: string; name: string; code: string } | null = null;
    if (user.role === ROLES.DEPARTMENT_USER && user.departmentId) {
      const dept = await db.collection('departments').findOne({ _id: user.departmentId });
      if (!dept || !dept.isActive) {
        res.status(403).json({
          success: false,
          error: { code: 'DEPARTMENT_DEACTIVATED', message: 'Your department is deactivated' },
        });
        return;
      }
      departmentData = {
        id: dept._id.toString(),
        name: dept.name,
        code: dept.code,
      };
    }

    const token = signSessionToken({
      userId: user._id.toString(),
      username: user.username,
      role: user.role,
      departmentId: user.departmentId ? user.departmentId.toString() : null,
    });

    res.cookie(COOKIE_NAME, token, getSessionCookieOptions());

    await logAuditEvent(db, {
      actorId: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user._id,
      details: { method: 'EMAIL_OTP_2FA' },
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        requires2FA: false,
        token,
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email || null,
          role: user.role,
          department: departmentData,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/resend-otp - Issue a fresh OTP for an active login challenge
router.post('/resend-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { challengeToken } = ResendOtpSchema.parse(req.body);

    let challengeClaims;
    try {
      challengeClaims = verifyChallengeToken(challengeToken);
    } catch {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CHALLENGE',
          message: 'Verification session expired or invalid. Please sign in again.',
        },
      });
      return;
    }

    const { db } = await connectToDatabase();
    const userObjectId = new ObjectId(challengeClaims.userId);
    const challenge = await db.collection('loginOtps').findOne({
      challengeId: challengeClaims.challengeId,
      userId: userObjectId,
      usedAt: null,
    });

    if (!challenge) {
      res.status(401).json({
        success: false,
        error: {
          code: 'OTP_INVALIDATED',
          message: 'Verification session is no longer active. Please sign in again.',
        },
      });
      return;
    }

    if ((challenge.resendCount || 0) >= OTP_MAX_RESENDS) {
      res.status(429).json({
        success: false,
        error: {
          code: 'MAX_RESENDS_EXCEEDED',
          message: 'Maximum code resend limit reached. Please sign in again.',
        },
      });
      return;
    }

    const now = new Date();
    const elapsedSeconds = Math.floor((now.getTime() - new Date(challenge.lastSentAt).getTime()) / 1000);
    if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
      res.status(429).json({
        success: false,
        error: {
          code: 'RESEND_COOLDOWN',
          message: `Please wait ${waitSeconds} second${waitSeconds === 1 ? '' : 's'} before requesting a new code.`,
        },
      });
      return;
    }

    const user = await db.collection('users').findOne({ _id: userObjectId });
    if (!user || !user.isActive) {
      res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DEACTIVATED', message: 'Account is deactivated. Contact admin.' },
      });
      return;
    }

    let departmentName: string | null = null;
    if (user.role === ROLES.DEPARTMENT_USER && user.departmentId) {
      const dept = await db.collection('departments').findOne({ _id: user.departmentId });
      if (!dept || !dept.isActive) {
        res.status(403).json({
          success: false,
          error: { code: 'DEPARTMENT_DEACTIVATED', message: 'Your department is deactivated' },
        });
        return;
      }
      departmentName = dept.name;
    }

    const userEmail = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!userEmail) {
      res.status(403).json({
        success: false,
        error: {
          code: 'EMAIL_NOT_CONFIGURED',
          message: 'No institutional email configured for 2FA. Contact Admin.',
        },
      });
      return;
    }

    const newOtp = generateSixDigitOtp();
    const newOtpHash = hashOtp(challenge.challengeId, newOtp);
    const newExpiresAt = new Date(now.getTime() + OTP_EXPIRY_SECONDS * 1000);
    const maskedEmail = maskEmail(userEmail);

    const mailResult = await sendLoginOtpEmail({
      to: userEmail,
      username: user.username,
      role: user.role,
      departmentName,
      otp: newOtp,
      expiresInSeconds: OTP_EXPIRY_SECONDS,
    });

    if (!mailResult.success) {
      res.status(503).json({
        success: false,
        error: {
          code: 'OTP_DELIVERY_FAILED',
          message: 'Unable to send verification code to your registered email. Please try again shortly.',
        },
      });
      return;
    }

    await db.collection('loginOtps').updateOne(
      { _id: challenge._id },
      {
        $set: {
          email: userEmail,
          emailMasked: maskedEmail,
          otpHash: newOtpHash,
          attempts: 0,
          lastSentAt: now,
          expiresAt: newExpiresAt,
        },
        $inc: { resendCount: 1 },
      }
    );

    const refreshedToken = signChallengeToken({
      userId: user._id.toString(),
      challengeId: challenge.challengeId,
    });

    await logAuditEvent(db, {
      actorId: user._id,
      actorRole: user.role,
      action: 'AUTH_2FA_OTP_RESENT',
      entityType: 'user',
      entityId: user._id,
      details: { maskedEmail, resendCount: (challenge.resendCount || 0) + 1 },
    });

    res.status(200).json({
      success: true,
      message: 'A fresh verification code has been sent to your email',
      data: {
        requires2FA: true,
        challengeToken: refreshedToken,
        maskedEmail,
        expiresInSeconds: OTP_EXPIRY_SECONDS,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    const { db } = await connectToDatabase();
    const user = await db.collection('users').findOne({ _id: new ObjectId(req.user!.userId) });

    if (!user) {
      res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    let departmentData = null;
    if (user.departmentId) {
      const dept = await db.collection('departments').findOne({ _id: user.departmentId });
      if (dept) {
        departmentData = {
          id: dept._id.toString(),
          name: dept.name,
          code: dept.code,
        };
      }
    }

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email || null,
          role: user.role,
          department: departmentData,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout - Clears all cookie formats and revokes session
router.post('/logout', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  // Clear cross-origin production cookie (SameSite=None, Secure=true)
  res.clearCookie(COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: true,
    sameSite: 'none',
  });

  // Clear dev / localhost cookie (SameSite=Lax, Secure=false)
  res.clearCookie(COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
  });

  // Clear same-origin HTTPS cookie (SameSite=Lax, Secure=true)
  res.clearCookie(COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
  });

  // Clear fallback root path cookie
  res.clearCookie(COOKIE_NAME, { path: '/' });

  // Optional audit logging if session token was present
  try {
    let token = req.cookies?.[COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const payload = verifySessionToken(token);
      const { db } = await connectToDatabase();
      await logAuditEvent(db, {
        actorId: new ObjectId(payload.userId),
        actorRole: payload.role,
        action: 'AUTH_LOGOUT',
        entityType: 'user',
        entityId: new ObjectId(payload.userId),
      });
    }
  } catch {}

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { currentPassword, newPassword } = ChangePasswordSchema.parse(req.body);
    const { db } = await connectToDatabase();

    const user = await db.collection('users').findOne({ _id: new ObjectId(req.user!.userId) });
    if (!user) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'Current password does not match' },
      });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { passwordHash: newHash, updatedAt: new Date() } }
    );

    await logAuditEvent(db, {
      actorId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'user',
      entityId: user._id,
    });

    res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (err) {
    next(err);
  }
});

export default router;

