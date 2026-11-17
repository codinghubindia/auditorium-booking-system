import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import { signSessionToken, verifySessionToken, getSessionCookieOptions, COOKIE_NAME } from '../lib/session.js';
import { requireAuth } from '../middleware/auth.js';
import { logAuditEvent } from '../lib/audit.js';
import { ROLES } from '../config/constants.js';

const router = Router();

const LoginSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(6).max(100),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
});

// POST /api/auth/login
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

    // Sign session token
    const token = signSessionToken({
      userId: user._id.toString(),
      username: user.username,
      role: user.role,
      departmentId: user.departmentId ? user.departmentId.toString() : null,
    });

    // Set HttpOnly Cookie
    res.cookie(COOKIE_NAME, token, getSessionCookieOptions());

    await logAuditEvent(db, {
      actorId: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user._id,
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token, // also return token for mobile / API client convenience
        user: {
          id: user._id.toString(),
          username: user.username,
          role: user.role,
          department: departmentData,
        },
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

