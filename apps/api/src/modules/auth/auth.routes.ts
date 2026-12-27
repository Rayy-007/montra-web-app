import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../prisma';
import { authenticateJwt, AuthRequest } from '../../middleware/auth';
import { seedDefaultUserData } from '../categories/seed';
import {
  clearOAuthStateCookie,
  clearSessionCookie,
  generatePkcePair,
  isProductionEnvironment,
  issueSessionCookie,
  OAUTH_STATE_COOKIE_NAME,
  readAndVerifyOAuthStateCookie,
  setOAuthStateCookie,
  timingSafeStringEqual,
} from '../../lib/session';
import {
  issueOtp,
  normalizeEmail,
  registerOtpId,
  resetOtpId,
  verifyOtpToken,
} from '../../lib/otp';
import { sendOtpEmail, sendPasswordSecurityAlert, selectMailProvider } from '../../lib/mailer';
import { handleRouteError, sendApiError } from '../../lib/errors';
import { loginLimiter, otpSendLimiter, otpVerifyLimiter } from '../../lib/rateLimit';
import { getAppOrigin, sanitizeSafeInternalPath } from '../../lib/redirect';

const router = Router();
const BCRYPT_ROUNDS = 12;
const OAUTH_FETCH_TIMEOUT_MS = 10_000;

const otpSendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  name: z.string().trim().max(80).optional(),
});

const otpVerifySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  code: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
  name: z.string().trim().min(1, 'Please enter your name.').max(80, 'Name is too long.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const forgotSendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const forgotResetSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  code: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

function formatPublicUser(user: {
  id: string;
  email: string;
  name: string;
  currency: string;
  image: string | null;
  googleImage: string | null;
  role: string;
  emailVerified: Date | null;
  passwordHash: string | null;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    currency: user.currency,
    image: user.image,
    googleImage: user.googleImage,
    role: user.role,
    emailVerified: Boolean(user.emailVerified),
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
  };
}

function isRegisterInAppOtpEnabled(): boolean {
  return process.env.ALLOW_IN_APP_OTP?.trim().toLowerCase() === 'true';
}

function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${getAppOrigin()}/api/auth/google/callback`;
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OAUTH_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Legacy direct registration disabled per 2-step OTP flow
router.post('/register', (_req: Request, res: Response) => {
  return sendApiError(
    res,
    410,
    'Direct registration is disabled. Please verify your email using the 2-step verification code flow.',
    'DIRECT_REGISTER_DISABLED'
  );
});

// Step 1 — Send Registration OTP
router.post('/otp/send', otpSendLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = otpSendSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please enter a valid email address.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const email = normalizeEmail(parsed.data.email);
    const name = parsed.data.name?.trim();

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    if (existing) {
      if (existing.passwordHash) {
        return sendApiError(
          res,
          409,
          'This email is already registered. Please log in with your password.',
          'EMAIL_EXISTS_PASSWORD'
        );
      }
      return sendApiError(
        res,
        409,
        "This email is registered with Google. Please sign in using 'Continue with Google'.",
        'EMAIL_EXISTS_GOOGLE'
      );
    }

    const issued = await issueOtp({ identifier: registerOtpId(email) });
    if (!issued.ok) {
      return sendApiError(
        res,
        429,
        `Please wait ${issued.retryAfterSeconds}s before requesting another code.`,
        'RATE_LIMITED',
        { retryAfterSeconds: issued.retryAfterSeconds }
      );
    }

    const allowInAppOtp = isRegisterInAppOtpEnabled();
    const mailOutcome = await sendOtpEmail({
      to: email,
      purpose: 'register',
      code: issued.code,
      name,
    });

    if (!mailOutcome.ok) {
      if (allowInAppOtp) {
        return res.json({
          success: true,
          message: 'Your 6-digit verification code is ready below.',
          inAppOtpMode: true,
          inAppOtpCode: issued.code,
          sandboxNotice:
            'Email delivery is temporarily paused. Enter the verification code below to finish creating your account.',
        });
      }
      return sendApiError(
        res,
        502,
        mailOutcome.error ||
          'We could not send the verification email right now. Please try again shortly or sign in with Google.',
        'MAIL_DELIVERY_FAILED'
      );
    }

    return res.json({
      success: true,
      message: `A 6-digit verification code has been sent to ${email}.`,
      ...(mailOutcome.sandboxNotice ? { sandboxNotice: mailOutcome.sandboxNotice } : {}),
      ...(mailOutcome.devOtpCode && !isProductionEnvironment()
        ? { devOtpCode: mailOutcome.devOtpCode }
        : {}),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not send verification code. Please try again.');
  }
});

// Step 2 — Verify OTP & Create Account atomically
router.post('/otp/verify', otpVerifyLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please check your registration details.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const email = normalizeEmail(parsed.data.email);
    const name = parsed.data.name.trim();
    const { code, password } = parsed.data;
    const otpIdentifier = registerOtpId(email);

    const otpResult = await verifyOtpToken({
      identifier: otpIdentifier,
      code,
      deleteOnSuccess: false,
    });

    if (!otpResult.ok) {
      if (otpResult.reason === 'expired') {
        return sendApiError(
          res,
          400,
          'Your verification code has expired. Please request a new code.',
          'OTP_EXPIRED'
        );
      }
      if (otpResult.reason === 'max_attempts') {
        return sendApiError(
          res,
          400,
          'Too many incorrect attempts. Please request a new verification code.',
          'OTP_MAX_ATTEMPTS'
        );
      }
      return sendApiError(
        res,
        400,
        `Incorrect verification code. ${otpResult.remainingAttempts ?? 0} attempt(s) remaining.`,
        'OTP_INVALID'
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    if (existing) {
      await prisma.verificationToken.deleteMany({ where: { identifier: otpIdentifier } });
      if (existing.passwordHash) {
        return sendApiError(
          res,
          409,
          'This email is already registered. Please log in with your password.',
          'EMAIL_EXISTS_PASSWORD'
        );
      }
      return sendApiError(
        res,
        409,
        "This email is registered with Google. Please sign in using 'Continue with Google'.",
        'EMAIL_EXISTS_GOOGLE'
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const markEmailVerified = !(isRegisterInAppOtpEnabled() && selectMailProvider() === 'none');
    const user = await prisma.$transaction(
      async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            name,
            passwordHash,
            emailVerified: markEmailVerified ? new Date() : null,
            role: 'USER',
            currency: 'MMK',
          },
        });

        await tx.verificationToken.deleteMany({ where: { identifier: otpIdentifier } });
        await seedDefaultUserData(tx, created.id);
        return created;
      },
      { timeout: 15000, maxWait: 10000 }
    );

    issueSessionCookie(res, user);

    return res.status(201).json({
      success: true,
      user: formatPublicUser(user),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not complete registration. Please try again.');
  }
});

// Email / Password Login
router.post('/login', loginLimiter, async (req: Request, res: Response) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawEmail || !rawPassword) {
      return sendApiError(res, 400, 'Please enter your email and password.', 'VALIDATION_ERROR');
    }

    const parsed = loginSchema.safeParse({ email: rawEmail, password: rawPassword });
    if (!parsed.success) {
      return sendApiError(
        res,
        400,
        parsed.error.issues[0]?.message || 'Please enter a valid email and password.',
        'VALIDATION_ERROR'
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return sendApiError(
        res,
        404,
        'Email not found. Please register first.',
        'EMAIL_NOT_FOUND'
      );
    }

    if (!user.passwordHash) {
      return sendApiError(
        res,
        400,
        'This account was registered via Google. Please sign in with Google or add a password in Account Settings.',
        'USE_GOOGLE_LOGIN'
      );
    }

    const validPassword = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!validPassword) {
      return sendApiError(
        res,
        401,
        'Password is incorrect. Please try again.',
        'INVALID_PASSWORD'
      );
    }

    issueSessionCookie(res, user);

    return res.json({
      success: true,
      user: formatPublicUser(user),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not sign you in right now. Please try again.');
  }
});

// Logout
router.post('/logout', (_req: Request, res: Response) => {
  clearSessionCookie(res);
  return res.json({ success: true });
});

// Current authenticated user
router.get('/me', authenticateJwt, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
    });

    if (!user) {
      clearSessionCookie(res);
      return sendApiError(res, 404, 'User not found.', 'EMAIL_NOT_FOUND');
    }

    return res.json(formatPublicUser(user));
  } catch (err) {
    return handleRouteError(res, err, 'Failed to retrieve profile.');
  }
});

// Forgot Password — Step 1: Send Reset OTP
router.post('/forgot/send', otpSendLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = forgotSendSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please enter a valid email address.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const email = normalizeEmail(parsed.data.email);
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, passwordHash: true },
    });

    if (!user) {
      return sendApiError(
        res,
        404,
        'No account found with this email address. Please register first.',
        'EMAIL_NOT_FOUND'
      );
    }

    const issued = await issueOtp({ identifier: resetOtpId(email) });
    if (!issued.ok) {
      return sendApiError(
        res,
        429,
        `Please wait ${issued.retryAfterSeconds}s before requesting another code.`,
        'RATE_LIMITED',
        { retryAfterSeconds: issued.retryAfterSeconds }
      );
    }

    const mailOutcome = await sendOtpEmail({
      to: email,
      purpose: 'reset',
      code: issued.code,
      name: user.name,
    });

    if (!mailOutcome.ok) {
      return sendApiError(
        res,
        502,
        mailOutcome.error ||
          'We could not send the password reset email right now. Please try again shortly or sign in with Google.',
        'MAIL_DELIVERY_FAILED'
      );
    }

    return res.json({
      success: true,
      message: `A 6-digit password reset code has been sent to ${email}.`,
      isGoogleOnly: !user.passwordHash,
      ...(mailOutcome.sandboxNotice ? { sandboxNotice: mailOutcome.sandboxNotice } : {}),
      ...(mailOutcome.devOtpCode && !isProductionEnvironment()
        ? { devOtpCode: mailOutcome.devOtpCode }
        : {}),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not send reset code. Please try again.');
  }
});

// Forgot Password — Step 2: Verify OTP & Reset Password
router.post('/forgot/reset', otpVerifyLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = forgotResetSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please check your reset details.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const email = normalizeEmail(parsed.data.email);
    const otpIdentifier = resetOtpId(email);

    const otpResult = await verifyOtpToken({
      identifier: otpIdentifier,
      code: parsed.data.code,
      deleteOnSuccess: false,
    });

    if (!otpResult.ok) {
      if (otpResult.reason === 'expired') {
        return sendApiError(
          res,
          400,
          'Your reset code has expired. Please request a new code.',
          'OTP_EXPIRED'
        );
      }
      if (otpResult.reason === 'max_attempts') {
        return sendApiError(
          res,
          400,
          'Too many incorrect attempts. Please request a new reset code.',
          'OTP_MAX_ATTEMPTS'
        );
      }
      return sendApiError(
        res,
        400,
        `Incorrect reset code. ${otpResult.remainingAttempts ?? 0} attempt(s) remaining.`,
        'OTP_INVALID'
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, emailVerified: true },
    });

    if (!user) {
      await prisma.verificationToken.deleteMany({ where: { identifier: otpIdentifier } });
      return sendApiError(
        res,
        404,
        'No account found with this email address. Please register first.',
        'EMAIL_NOT_FOUND'
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          emailVerified: user.emailVerified ?? new Date(),
          tokenVersion: { increment: 1 },
        },
      }),
      prisma.verificationToken.deleteMany({ where: { identifier: otpIdentifier } }),
    ]);

    // Clear cookie if requester had an existing session
    clearSessionCookie(res);

    // Non-blocking security alert
    void sendPasswordSecurityAlert({
      to: email,
      method: 'reset',
      name: user.name,
    });

    return res.json({
      success: true,
      message: 'Your password has been reset. Please sign in with your new password.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not reset password. Please try again.');
  }
});

// Google OAuth — Step 1: Redirect to Google with state + PKCE
router.get('/google', (req: Request, res: Response) => {
  const appOrigin = getAppOrigin();
  const cfg = getGoogleOAuthConfig();

  if (!cfg) {
    return res.redirect(`${appOrigin}/login?error=OAuthNotConfigured`);
  }

  const { state, codeVerifier, codeChallenge } = generatePkcePair();
  const next = sanitizeSafeInternalPath(req.query.next, '/');

  setOAuthStateCookie(res, { state, codeVerifier, next });

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
    access_type: 'offline',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// Google OAuth — Step 2: Callback, verify state + PKCE, link/create account
router.get('/google/callback', async (req: Request, res: Response) => {
  const appOrigin = getAppOrigin();
  const stateCookie = readAndVerifyOAuthStateCookie(req.cookies?.[OAUTH_STATE_COOKIE_NAME]);
  clearOAuthStateCookie(res);

  if (req.query.error) {
    return res.redirect(`${appOrigin}/login?error=AccessDenied`);
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const returnedState = typeof req.query.state === 'string' ? req.query.state : '';

  if (!stateCookie || !returnedState || !timingSafeStringEqual(stateCookie.state, returnedState)) {
    return res.redirect(`${appOrigin}/login?error=OAuthStateInvalid`);
  }

  if (!code) {
    return res.redirect(`${appOrigin}/login?error=OAuthCallback`);
  }

  const cfg = getGoogleOAuthConfig();
  if (!cfg) {
    return res.redirect(`${appOrigin}/login?error=OAuthNotConfigured`);
  }

  try {
    const tokenRes = await fetchWithTimeout('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: cfg.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: stateCookie.codeVerifier,
      }).toString(),
    });

    if (!tokenRes.ok) {
      console.error('[Google OAuth] Token exchange failed:', tokenRes.status);
      return res.redirect(`${appOrigin}/login?error=OAuthCallback`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      id_token?: string;
    };

    if (!tokenData.access_token) {
      return res.redirect(`${appOrigin}/login?error=OAuthCallback`);
    }

    const userInfoRes = await fetchWithTimeout('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      console.error('[Google OAuth] Userinfo fetch failed:', userInfoRes.status);
      return res.redirect(`${appOrigin}/login?error=OAuthCallback`);
    }

    const profile = (await userInfoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return res.redirect(`${appOrigin}/login?error=OAuthEmailUnverified`);
    }

    const email = normalizeEmail(profile.email);
    const providerAccountId = profile.sub;
    const googlePicture =
      typeof profile.picture === 'string' && profile.picture.startsWith('https://')
        ? profile.picture
        : null;
    const expiresAt =
      typeof tokenData.expires_in === 'number'
        ? new Date(Date.now() + tokenData.expires_in * 1000)
        : null;

    const user = await prisma.$transaction(async (tx) => {
      const existingOAuth = await tx.oAuthAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: 'google',
            providerAccountId,
          },
        },
        include: { user: true },
      });

      if (existingOAuth) {
        await tx.oAuthAccount.update({
          where: { id: existingOAuth.id },
          data: {
            accessToken: tokenData.access_token ?? existingOAuth.accessToken,
            refreshToken: tokenData.refresh_token ?? existingOAuth.refreshToken,
            expiresAt: expiresAt ?? existingOAuth.expiresAt,
            scope: tokenData.scope ?? existingOAuth.scope,
            idToken: tokenData.id_token ?? existingOAuth.idToken,
          },
        });

        return tx.user.update({
          where: { id: existingOAuth.userId },
          data: {
            emailVerified: existingOAuth.user.emailVerified ?? new Date(),
            googleImage: googlePicture ?? existingOAuth.user.googleImage,
            image: existingOAuth.user.image ?? googlePicture ?? null,
          },
        });
      }

      const existingUserByEmail = await tx.user.findUnique({ where: { email } });

      if (existingUserByEmail) {
        // Account linking — preserve existing passwordHash and custom avatar
        await tx.oAuthAccount.create({
          data: {
            userId: existingUserByEmail.id,
            provider: 'google',
            providerAccountId,
            accessToken: tokenData.access_token ?? null,
            refreshToken: tokenData.refresh_token ?? null,
            expiresAt,
            scope: tokenData.scope ?? null,
            idToken: tokenData.id_token ?? null,
          },
        });

        return tx.user.update({
          where: { id: existingUserByEmail.id },
          data: {
            emailVerified: existingUserByEmail.emailVerified ?? new Date(),
            googleImage: googlePicture ?? existingUserByEmail.googleImage,
            image: existingUserByEmail.image ?? googlePicture ?? null,
          },
        });
      }

      // Brand-new Google user signup
      const displayName = (profile.name?.trim() || email.split('@')[0] || 'User').slice(0, 80);
      const createdUser = await tx.user.create({
        data: {
          email,
          name: displayName,
          passwordHash: null,
          emailVerified: new Date(),
          image: googlePicture,
          googleImage: googlePicture,
          role: 'USER',
          currency: 'MMK',
          oauthAccounts: {
            create: {
              provider: 'google',
              providerAccountId,
              accessToken: tokenData.access_token ?? null,
              refreshToken: tokenData.refresh_token ?? null,
              expiresAt,
              scope: tokenData.scope ?? null,
              idToken: tokenData.id_token ?? null,
            },
          },
        },
      });

      await seedDefaultUserData(tx, createdUser.id);
      return createdUser;
    }, { timeout: 15000, maxWait: 10000 });

    issueSessionCookie(res, user);
    const safeNext = sanitizeSafeInternalPath(stateCookie.next, '/');
    return res.redirect(`${appOrigin}/auth/post-login?next=${encodeURIComponent(safeNext)}`);
  } catch (err) {
    console.error('[Google OAuth] Callback error:', err);
    return res.redirect(`${appOrigin}/login?error=OAuthCallback`);
  }
});

export default router;
