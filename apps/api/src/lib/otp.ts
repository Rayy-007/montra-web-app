import crypto from 'crypto';
import prisma from '../prisma';
import { Prisma, PrismaClient } from '@prisma/client';

export const OTP_TTL_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

export function registerOtpId(email: string): string {
  return normalizeEmail(email);
}

export function resetOtpId(email: string): string {
  return `reset:${normalizeEmail(email)}`;
}

export function setPwdOtpId(email: string): string {
  return `setpwd:${normalizeEmail(email)}`;
}

export function changePwdOtpId(email: string): string {
  return `changepwd:${normalizeEmail(email)}`;
}

export function pwdProofId(userId: string): string {
  return `pwdproof:${userId}`;
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}

export function verifyOtpHash(code: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashOtp(code), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  if (candidate.length !== stored.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidate, stored);
}

export type IssueOtpResult =
  | { ok: true; code: string; expiresAt: Date }
  | { ok: false; retryAfterSeconds: number };

export async function issueOtp(options: {
  identifier: string;
  ttlMinutes?: number;
  cooldownSeconds?: number;
}): Promise<IssueOtpResult> {
  const ttlMinutes = options.ttlMinutes ?? OTP_TTL_MINUTES;
  const cooldownSeconds = options.cooldownSeconds ?? OTP_COOLDOWN_SECONDS;
  const now = Date.now();

  const recent = await prisma.verificationToken.findFirst({
    where: { identifier: options.identifier },
    orderBy: { createdAt: 'desc' },
  });

  if (recent) {
    const elapsedSeconds = Math.floor((now - recent.createdAt.getTime()) / 1000);
    if (elapsedSeconds < cooldownSeconds) {
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, cooldownSeconds - elapsedSeconds),
      };
    }
  }

  const code = generateOtpCode();
  const tokenHash = hashOtp(code);
  const expiresAt = new Date(now + ttlMinutes * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: options.identifier } }),
    prisma.verificationToken.create({
      data: {
        identifier: options.identifier,
        tokenHash,
        attempts: 0,
        expiresAt,
      },
    }),
  ]);

  return { ok: true, code, expiresAt };
}

export type ConsumeOtpResult =
  | { ok: true }
  | { ok: false; reason: 'expired' | 'invalid' | 'max_attempts'; remainingAttempts?: number };

/**
 * Validates and checks a 6-digit OTP.
 * When `deleteOnSuccess` is false, the caller is responsible for deleting
 * tokens inside its own transaction (so user creation + OTP deletion are atomic).
 */
export async function verifyOtpToken(options: {
  identifier: string;
  code: string;
  maxAttempts?: number;
  deleteOnSuccess?: boolean;
  client?: PrismaClient | Prisma.TransactionClient;
}): Promise<ConsumeOtpResult> {
  const maxAttempts = options.maxAttempts ?? OTP_MAX_ATTEMPTS;
  const db = options.client ?? prisma;

  const record = await db.verificationToken.findFirst({
    where: { identifier: options.identifier },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    return { ok: false, reason: 'expired' };
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    await db.verificationToken.deleteMany({ where: { identifier: options.identifier } });
    return { ok: false, reason: 'expired' };
  }

  if (record.attempts >= maxAttempts) {
    await db.verificationToken.deleteMany({ where: { identifier: options.identifier } });
    return { ok: false, reason: 'max_attempts' };
  }

  const isMatch = verifyOtpHash(options.code, record.tokenHash);
  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    if (nextAttempts >= maxAttempts) {
      await db.verificationToken.deleteMany({ where: { identifier: options.identifier } });
      return { ok: false, reason: 'max_attempts' };
    }
    await db.verificationToken.update({
      where: { id: record.id },
      data: { attempts: nextAttempts },
    });
    return {
      ok: false,
      reason: 'invalid',
      remainingAttempts: maxAttempts - nextAttempts,
    };
  }

  if (options.deleteOnSuccess !== false) {
    await db.verificationToken.deleteMany({ where: { identifier: options.identifier } });
  }

  return { ok: true };
}
