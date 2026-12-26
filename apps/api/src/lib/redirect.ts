import { UserRole } from '@prisma/client';

export function sanitizeSafeInternalPath(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;
  if (trimmed.includes('\\') || /^\/[a-z]+:/i.test(trimmed)) return fallback;
  if (
    trimmed.startsWith('/auth') ||
    trimmed.startsWith('/login') ||
    trimmed.startsWith('/register') ||
    trimmed.startsWith('/forgot-password')
  ) {
    return fallback;
  }
  return trimmed;
}

export function resolvePostLoginPath(role: UserRole, rawNext: unknown): string {
  const safeNext = sanitizeSafeInternalPath(rawNext, '/');
  if (role === 'ADMIN') {
    return safeNext.startsWith('/admin') ? safeNext : '/';
  }
  if (safeNext.startsWith('/admin')) {
    return '/';
  }
  return safeNext;
}

export function getAppOrigin(): string {
  return (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
}
