import crypto from 'crypto';

/**
 * Generates a cryptographically secure 6-digit numeric OTP string.
 */
export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Computes an HMAC-SHA256 digest of the OTP bound to the unique challengeId.
 */
export function hashOtp(challengeId: string, otp: string): string {
  return crypto.createHmac('sha256', challengeId).update(otp).digest('hex');
}

/**
 * Constant-time comparison between a submitted OTP and stored hash.
 */
export function verifyOtpHash(challengeId: string, otp: string, expectedHash: string): boolean {
  const actualHash = hashOtp(challengeId, otp);
  const actualBuf = Buffer.from(actualHash, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Masks an email address for safe UI display (e.g. ise_hod@gat.ac.in -> is***d@gat.ac.in).
 */
export function maskEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '***';

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);

  if (local.length <= 2) {
    return `${local[0]}***${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}${domain}`;
}
