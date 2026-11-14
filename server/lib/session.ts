import jwt from 'jsonwebtoken';
import { CookieOptions } from 'express';
import { COOKIE_NAME, UserRole } from '../config/constants.js';

export interface SessionPayload {
  userId: string;
  username: string;
  role: UserRole;
  departmentId: string | null;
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
  return jwt.verify(token, secret) as SessionPayload;
}

export function getSessionCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  const expiresInSeconds = parseInt(process.env.SESSION_EXPIRY_SECONDS || '86400', 10);
  const configuredSameSite = process.env.COOKIE_SAME_SITE as 'none' | 'lax' | 'strict' | undefined;
  const sameSite = configuredSameSite || (isProduction ? 'none' : 'lax');

  return {
    httpOnly: true,
    secure: isProduction ? true : false,
    sameSite: sameSite,
    maxAge: expiresInSeconds * 1000,
    path: '/',
  };
}

export { COOKIE_NAME };

