import jwt from 'jsonwebtoken';
import { CookieOptions } from 'express';
import { COOKIE_NAME, OTP_EXPIRY_SECONDS, UserRole } from '../config/constants.js';

export interface SessionPayload {
  userId: string;
  username: string;
  role: UserRole;
  departmentId: string | null;
}

export interface ChallengePayload {
  userId: string;
  challengeId: string;
  purpose: 'LOGIN_2FA';
}

const getSecret = (): string => {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error('SESSION_SECRET environment variable is missing.');
  }
  return secret;
};

export function signSessionToken(payload: SessionPayload): string {
  const secret = getSecret();
  const expiresInSeconds = parseInt(process.env.SESSION_EXPIRY_SECONDS || '86400', 10);
  return jwt.sign(payload, secret, { expiresIn: expiresInSeconds });
}

export function verifySessionToken(token: string): SessionPayload {
  const secret = getSecret();
  const decoded = jwt.verify(token, secret) as SessionPayload & { purpose?: string };
  if (decoded.purpose === 'LOGIN_2FA') {
    throw new Error('Challenge token cannot be used as a session token');
  }
  return decoded;
}

export function signChallengeToken(payload: { userId: string; challengeId: string }): string {
  const secret = getSecret();
  // Allow enough window for OTP expiry + resends while DB enforces strict per-OTP TTL
  const expiresInSeconds = Math.max(OTP_EXPIRY_SECONDS * 3, 900);
  const challengePayload: ChallengePayload = {
    userId: payload.userId,
    challengeId: payload.challengeId,
    purpose: 'LOGIN_2FA',
  };
  return jwt.sign(challengePayload, secret, { expiresIn: expiresInSeconds });
}

export function verifyChallengeToken(token: string): ChallengePayload {
  const secret = getSecret();
  const decoded = jwt.verify(token, secret) as ChallengePayload;
  if (decoded.purpose !== 'LOGIN_2FA' || !decoded.userId || !decoded.challengeId) {
    throw new Error('Invalid 2FA challenge token');
  }
  return decoded;
}

export function getSessionCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  const expiresInSeconds = parseInt(process.env.SESSION_EXPIRY_SECONDS || '86400', 10);
  const configuredSameSite = process.env.COOKIE_SAME_SITE as 'none' | 'lax' | 'strict' | undefined;
  const sameSite = configuredSameSite || (isProduction ? 'none' : 'lax');
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE.toLowerCase() === 'true'
      : sameSite === 'none' || isProduction;

  return {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: expiresInSeconds * 1000,
    path: '/',
  };
}

export { COOKIE_NAME };

