import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../prisma';
import { authenticateJwt, AuthRequest } from '../../middleware/auth';
import { issueOtp, normalizeEmail, setPwdOtpId, verifyOtpToken } from '../../lib/otp';
import { sendOtpEmail, sendPasswordSecurityAlert } from '../../lib/mailer';
import { issueSessionCookie } from '../../lib/session';
import { handleRouteError, sendApiError } from '../../lib/errors';
import { otpSendLimiter, otpVerifyLimiter } from '../../lib/rateLimit';
import { ALLOWED_CURRENCIES, formatPresetAvatar, isValidPresetAvatarId } from '../../lib/avatars';
import { avatarStorage } from '../../lib/avatarStorage';

const router = Router();
router.use(authenticateJwt);

const BCRYPT_ROUNDS = 12;

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name cannot be empty.')
    .max(80, 'Name must be 80 characters or fewer.')
    .optional(),
  currency: z
    .enum(ALLOWED_CURRENCIES)
    .optional(),
});

const setPasswordSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Please enter your current password.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
});

const avatarPatchSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('vector'),
    avatarId: z.string().trim().min(1),
  }),
  z.object({
    mode: z.literal('google'),
  }),
  z.object({
    mode: z.literal('reset'),
  }),
]);

// Fetch connected accounts & profile metadata
router.get('/accounts', async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        googleImage: true,
        role: true,
        currency: true,
        passwordHash: true,
        emailVerified: true,
        createdAt: true,
        oauthAccounts: {
          where: { provider: 'google' },
          select: { providerAccountId: true },
          take: 1,
        },
      },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    const googleAccount = user.oauthAccounts[0] ?? null;

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      googleImage: user.googleImage,
      role: user.role,
      currency: user.currency,
      hasPassword: Boolean(user.passwordHash),
      emailVerified: Boolean(user.emailVerified),
      createdAt: user.createdAt,
      isGoogleConnected: Boolean(googleAccount),
      googleAccountId: googleAccount?.providerAccountId ?? null,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to load account settings.');
  }
});

// Update display name and/or default currency
router.patch('/profile', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Invalid profile update.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const data: { name?: string; currency?: string } = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.currency !== undefined) data.currency = parsed.data.currency;

    if (Object.keys(data).length === 0) {
      return sendApiError(res, 400, 'No changes were provided.', 'VALIDATION_ERROR');
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        googleImage: true,
        role: true,
        currency: true,
        passwordHash: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    return res.json({
      success: true,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        image: updated.image,
        googleImage: updated.googleImage,
        role: updated.role,
        currency: updated.currency,
        hasPassword: Boolean(updated.passwordHash),
        emailVerified: Boolean(updated.emailVerified),
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update profile.');
  }
});

// Google-only user — Step 1: Send OTP to set first password
router.post('/password/otp', otpSendLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, passwordHash: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    if (user.passwordHash) {
      return sendApiError(
        res,
        400,
        'Your account already has a password. Use Change Password instead.',
        'VALIDATION_ERROR'
      );
    }

    const email = normalizeEmail(user.email);
    const issued = await issueOtp({ identifier: setPwdOtpId(email) });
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
      purpose: 'set_password',
      code: issued.code,
      name: user.name,
    });

    if (!mailOutcome.ok) {
      return sendApiError(
        res,
        502,
        mailOutcome.error || 'We could not send the verification email right now. Please try again shortly.',
        'MAIL_DELIVERY_FAILED'
      );
    }

    return res.json({
      success: true,
      message: `A 6-digit confirmation code has been sent to ${email}.`,
      ...(mailOutcome.sandboxNotice ? { sandboxNotice: mailOutcome.sandboxNotice } : {}),
      ...(mailOutcome.devOtpCode && process.env.NODE_ENV !== 'production'
        ? { devOtpCode: mailOutcome.devOtpCode }
        : {}),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not send confirmation code.');
  }
});

// Google-only user — Step 2: Verify OTP & set first password
router.post('/password/set', otpVerifyLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = setPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please check your password details.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, role: true, passwordHash: true, emailVerified: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    if (user.passwordHash) {
      return sendApiError(
        res,
        400,
        'Your account already has a password. Use Change Password instead.',
        'VALIDATION_ERROR'
      );
    }

    const email = normalizeEmail(user.email);
    const otpIdentifier = setPwdOtpId(email);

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
          'Your confirmation code has expired. Please request a new code.',
          'OTP_EXPIRED'
        );
      }
      if (otpResult.reason === 'max_attempts') {
        return sendApiError(
          res,
          400,
          'Too many incorrect attempts. Please request a new confirmation code.',
          'OTP_MAX_ATTEMPTS'
        );
      }
      return sendApiError(
        res,
        400,
        `Incorrect confirmation code. ${otpResult.remainingAttempts ?? 0} attempt(s) remaining.`,
        'OTP_INVALID'
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);

    const updated = await prisma.$transaction(
      async (tx) => {
        const u = await tx.user.update({
          where: { id: user.id },
          data: {
            passwordHash,
            emailVerified: user.emailVerified ?? new Date(),
            tokenVersion: { increment: 1 },
          },
          select: { id: true, email: true, role: true, tokenVersion: true },
        });
        await tx.verificationToken.deleteMany({ where: { identifier: otpIdentifier } });
        return u;
      },
      { timeout: 15000, maxWait: 10000 }
    );

    // Re-issue cookie for the current device so the user stays signed in
    issueSessionCookie(res, updated);

    void sendPasswordSecurityAlert({
      to: email,
      method: 'created',
      name: user.name,
    });

    return res.json({
      success: true,
      message: 'Password added! You can now sign in with your email and password too.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not set password. Please try again.');
  }
});

// Password user — Change Password
router.post('/password/change', otpVerifyLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please check your password details.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    if (!user.passwordHash) {
      return sendApiError(
        res,
        400,
        'Your account uses Google sign-in and has no password yet. Please verify your email to set a password.',
        'USE_OTP_SETUP'
      );
    }

    const currentValid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!currentValid) {
      return sendApiError(
        res,
        401,
        'Current password is incorrect. Please try again.',
        'INVALID_PASSWORD'
      );
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return sendApiError(
        res,
        400,
        'Your new password must be different from your current password.',
        'VALIDATION_ERROR'
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: { id: true, email: true, role: true, tokenVersion: true },
    });

    // Keep the current browser signed in while revoking older sessions
    issueSessionCookie(res, updated);

    void sendPasswordSecurityAlert({
      to: normalizeEmail(user.email),
      method: 'changed',
      name: user.name,
    });

    return res.json({
      success: true,
      message: 'Your password has been updated. Other active sessions have been signed out.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not change password. Please try again.');
  }
});

// Avatar selection (Preset vector / Google photo sync / Reset to initials)
router.patch('/avatar', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = avatarPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendApiError(res, 400, 'Please choose a valid avatar option.', 'VALIDATION_ERROR');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, image: true, googleImage: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    let nextImage: string | null = null;

    if (parsed.data.mode === 'vector') {
      if (!isValidPresetAvatarId(parsed.data.avatarId)) {
        return sendApiError(res, 400, 'Invalid preset avatar selected.', 'VALIDATION_ERROR');
      }
      nextImage = formatPresetAvatar(parsed.data.avatarId);
    } else if (parsed.data.mode === 'google') {
      if (!user.googleImage) {
        return sendApiError(
          res,
          400,
          'No Google profile photo is cached yet. Please sign in with Google to sync your photo.',
          'GOOGLE_PHOTO_NEEDS_SYNC'
        );
      }
      nextImage = user.googleImage;
    } else {
      nextImage = null;
    }

    // Clean up any previously uploaded avatar file when switching away (future upload support)
    if (user.image && avatarStorage.isManagedImageUrl(user.image)) {
      const oldKey = avatarStorage.extractOwnedKey(user.image, user.id);
      if (oldKey) {
        await avatarStorage.delete(oldKey).catch((err) => {
          console.error('[Avatar] Old file cleanup failed:', err);
        });
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { image: nextImage },
      select: { image: true, googleImage: true },
    });

    return res.json({
      success: true,
      image: updated.image,
      googleImage: updated.googleImage,
    });
  } catch (err) {
    return handleRouteError(res, err, 'Failed to update avatar.');
  }
});

export default router;
