import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { UserRole } from '@prisma/client';

export const SESSION_COOKIE_NAME = 'montra_session';
export const OAUTH_STATE_COOKIE_NAME = 'montra_oauth_state';
export const PWD_PROOF_COOKIE_NAME = 'montra_pwd_proof';

const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes
const PWD_PROOF_MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes

let warnedFallbackSecret = false;

export function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;

  if (isProductionEnvironment()) {
    throw new Error('JWT_SECRET must be set in production.');
  }

  if (!warnedFallbackSecret) {
    warnedFallbackSecret = true;
    console.warn('[Security] JWT_SECRET not set; using temporary dev-only secret.');
  }
  return 'montra_dev_only_secret_key_do_not_use_in_prod';
}

export interface SessionJwtPayload {
  id: string;
  email: string;
  role: UserRole;
  tv: number;
}

export function signSessionToken(user: {
  id: string;
  email: string;
  role: UserRole;
  tokenVersion: number;
}): string {
  const payload: SessionJwtPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    tv: user.tokenVersion,
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionJwtPayload {
  return jwt.verify(token, getJwtSecret()) as SessionJwtPayload;
}

export function setSessionCookie(res: Response, token: string): void {
  const isProd = isProductionEnvironment();
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  });
}

export function issueSessionCookie(
  res: Response,
  user: { id: string; email: string; role: UserRole; tokenVersion: number }
): string {
  const token = signSessionToken(user);
  setSessionCookie(res, token);
  return token;
}

export function clearSessionCookie(res: Response): void {
  const isProd = isProductionEnvironment();
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  });
}

export interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  next: string;
}

export function setOAuthStateCookie(res: Response, payload: OAuthStatePayload): void {
  const isProd = isProductionEnvironment();
  const signed = jwt.sign(payload, getJwtSecret(), { expiresIn: '10m' });
  res.cookie(OAUTH_STATE_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: OAUTH_STATE_MAX_AGE_MS,
  });
}

export function readAndVerifyOAuthStateCookie(cookieVal: unknown): OAuthStatePayload | null {
  if (typeof cookieVal !== 'string' || !cookieVal) return null;
  try {
    return jwt.verify(cookieVal, getJwtSecret()) as OAuthStatePayload;
  } catch {
    return null;
  }
}

export function clearOAuthStateCookie(res: Response): void {
  const isProd = isProductionEnvironment();
  res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  });
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
  state: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const state = crypto.randomBytes(24).toString('base64url');
  return { codeVerifier, codeChallenge, state };
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface PwdProofPayload {
  sub: string;
  tv: number;
  purpose: 'set' | 'change';
  secret: string;
}

export function setPasswordProofCookie(res: Response, payload: PwdProofPayload): void {
  const isProd = isProductionEnvironment();
  const signed = jwt.sign(payload, getJwtSecret(), { expiresIn: '5m' });
  res.cookie(PWD_PROOF_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: PWD_PROOF_MAX_AGE_MS,
  });
}

export function readAndVerifyPasswordProofCookie(cookieVal: unknown): PwdProofPayload | null {
  if (typeof cookieVal !== 'string' || !cookieVal) return null;
  try {
    return jwt.verify(cookieVal, getJwtSecret()) as PwdProofPayload;
  } catch {
    return null;
  }
}

export function clearPasswordProofCookie(res: Response): void {
  const isProd = isProductionEnvironment();
  res.clearCookie(PWD_PROOF_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
  });
}
