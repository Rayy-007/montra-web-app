import { Response } from 'express';

export type ErrorCode =
  | 'EMAIL_EXISTS_PASSWORD'
  | 'EMAIL_EXISTS_GOOGLE'
  | 'EMAIL_NOT_FOUND'
  | 'INVALID_PASSWORD'
  | 'USE_GOOGLE_LOGIN'
  | 'USE_OTP_SETUP'
  | 'DB_UNREACHABLE'
  | 'DB_WRITE_FAILED'
  | 'GOOGLE_PHOTO_NEEDS_SYNC'
  | 'RATE_LIMITED'
  | 'OTP_EXPIRED'
  | 'OTP_INVALID'
  | 'OTP_MAX_ATTEMPTS'
  | 'INTERNAL_ERROR'
  | 'DIRECT_REGISTER_DISABLED'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'MAIL_DELIVERY_FAILED';

const DB_INFRA_REGEX =
  /prisma|postgres|neon|pooler|econnrefused|etimedout|enotfound|econnreset|select .* from|insert into|update .* set|socket hang up|:\d{4,5}\b|websocket|connection terminated|cannot connect/i;

const KNOWN_ERROR_MAP: Record<string, string> = {
  CredentialsSignin: 'Invalid email or password. Please try again.',
  OAuthAccountNotLinked:
    'This email is already linked to another sign-in method. Please sign in with your password first.',
  AccessDenied: 'Access was denied. Please try again.',
  SessionRequired: 'Please sign in to continue.',
  OAuthSignin: 'Could not start Google sign-in. Please try again.',
  OAuthCallback: 'Google sign-in could not be completed. Please try again.',
  OAuthStateInvalid: 'Your sign-in session expired or was invalid. Please try again.',
  OAuthNotConfigured: 'Google sign-in is not configured on the server yet.',
  OAuthEmailUnverified: 'Your Google account email must be verified to sign in.',
};

export function isDbUnreachableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; name?: string };
  const code = e.code || '';
  if (['P1001', 'P1002', 'P1008', 'P1017', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(code)) {
    return true;
  }
  const msg = e.message || '';
  return (
    e.name === 'PrismaClientInitializationError' ||
    /can't reach database|econnrefused|etimedout|enotfound|socket hang up|websocket|connection terminated/i.test(
      msg
    )
  );
}

export function isDbWriteError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; name?: string };
  return (
    e.name === 'PrismaClientKnownRequestError' &&
    typeof e.code === 'string' &&
    e.code.startsWith('P20')
  );
}

export function sanitizePublicErrorMessage(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return 'Something went wrong. Please try again.';
  }
  const trimmed = raw.trim();
  if (KNOWN_ERROR_MAP[trimmed]) {
    return KNOWN_ERROR_MAP[trimmed];
  }
  if (DB_INFRA_REGEX.test(trimmed)) {
    return "We couldn't connect to our server right now. Please wait a moment and try again.";
  }
  return trimmed;
}

export function sendApiError(
  res: Response,
  status: number,
  error: string,
  errorCode: ErrorCode,
  extra?: Record<string, unknown>
) {
  const safeError = sanitizePublicErrorMessage(error);
  return res.status(status).json({
    error: safeError,
    message: safeError,
    errorCode,
    ...extra,
  });
}

export function handleRouteError(res: Response, err: unknown, fallbackMessage: string) {
  console.error('[API Error]', err);
  if (isDbUnreachableError(err)) {
    return sendApiError(
      res,
      503,
      "We couldn't connect to our server right now. Please wait a moment and try again.",
      'DB_UNREACHABLE'
    );
  }
  if (isDbWriteError(err)) {
    return sendApiError(
      res,
      500,
      'We could not save your changes right now. Please try again.',
      'DB_WRITE_FAILED'
    );
  }
  return sendApiError(res, 500, fallbackMessage, 'INTERNAL_ERROR');
}
