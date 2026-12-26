const OAUTH_QUERY_ERROR_MAP: Record<string, string> = {
  CredentialsSignin: 'Invalid email or password. Please try again.',
  OAuthAccountNotLinked:
    'This email is already linked to another sign-in method. Please sign in with your password first.',
  AccessDenied: 'Google sign-in was cancelled or denied. Please try again.',
  SessionRequired: 'Please sign in to continue.',
  OAuthSignin: 'Could not start Google sign-in. Please try again.',
  OAuthCallback: 'Google sign-in could not be completed. Please try again.',
  OAuthStateInvalid: 'Your sign-in session expired or was invalid. Please try again.',
  OAuthNotConfigured:
    'Google sign-in is not configured on the server yet. Please use email and password.',
  OAuthEmailUnverified: 'Your Google account email must be verified to sign in.',
};

const DB_INFRA_REGEX =
  /prisma|postgres|neon|pooler|econnrefused|etimedout|enotfound|econnreset|select .* from|socket hang up|:\d{4,5}\b/i;

export interface ParsedApiError {
  message: string;
  errorCode?: string;
  retryAfterSeconds?: number;
}

export function sanitizeUiErrorMessage(raw: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (OAUTH_QUERY_ERROR_MAP[trimmed]) return OAUTH_QUERY_ERROR_MAP[trimmed];
  if (DB_INFRA_REGEX.test(trimmed)) {
    return "We couldn't connect to our server right now. Please wait a moment and try again.";
  }
  return trimmed;
}

export function getOAuthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return OAUTH_QUERY_ERROR_MAP[code] || sanitizeUiErrorMessage(code, 'Sign-in failed. Please try again.');
}

export function extractApiError(err: any, fallback = 'Something went wrong. Please try again.'): ParsedApiError {
  const data = err?.response?.data;
  const rawMessage = data?.error || data?.message;
  const message = sanitizeUiErrorMessage(rawMessage, fallback);
  return {
    message,
    errorCode: typeof data?.errorCode === 'string' ? data.errorCode : undefined,
    retryAfterSeconds:
      typeof data?.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
  };
}
