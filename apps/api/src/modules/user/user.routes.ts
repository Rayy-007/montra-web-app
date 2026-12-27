import { Router, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../prisma';
import { authenticateJwt, AuthRequest } from '../../middleware/auth';
import {
  changePwdOtpId,
  hashOtp,
  issueOtp,
  normalizeEmail,
  pwdProofId,
  setPwdOtpId,
  verifyOtpHash,
  verifyOtpToken,
} from '../../lib/otp';
import { sendOtpEmail, sendPasswordSecurityAlert } from '../../lib/mailer';
import {
  clearPasswordProofCookie,
  isProductionEnvironment,
  issueSessionCookie,
  PWD_PROOF_COOKIE_NAME,
  readAndVerifyPasswordProofCookie,
  setPasswordProofCookie,
} from '../../lib/session';
import { handleRouteError, sendApiError } from '../../lib/errors';
import { otpSendLimiter, otpVerifyLimiter } from '../../lib/rateLimit';
import { ALLOWED_CURRENCIES, formatPresetAvatar, isValidPresetAvatarId } from '../../lib/avatars';
import { avatarStorage } from '../../lib/avatarStorage';

const router = Router();
router.use(authenticateJwt);

const BCRYPT_ROUNDS = 12;
const PWD_PROOF_TTL_MS = 5 * 60 * 1000;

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

const verifyPasswordOtpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit verification code.'),
});

const confirmPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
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

// Step 1 (Set or Change Password): Send 6-digit email OTP
router.post('/password/otp', otpSendLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, passwordHash: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    const email = normalizeEmail(user.email);
    const hasPassword = Boolean(user.passwordHash);
    const identifier = hasPassword ? changePwdOtpId(email) : setPwdOtpId(email);

    const issued = await issueOtp({ identifier });
    if (!issued.ok) {
      return sendApiError(
        res,
        429,
        `Please wait ${issued.retryAfterSeconds}s before requesting another code.`,
        'RATE_LIMITED',
        { retryAfterSeconds: issued.retryAfterSeconds }
      );
    }

    // Clear any previously issued proof token when a fresh OTP is requested
    await prisma.verificationToken.deleteMany({ where: { identifier: pwdProofId(user.id) } });
    clearPasswordProofCookie(res);

    const mailOutcome = await sendOtpEmail({
      to: email,
      purpose: hasPassword ? 'change_password' : 'set_password',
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
      mode: hasPassword ? 'change' : 'set',
      email,
      message: `A 6-digit verification code has been sent to ${email}.`,
      ...(mailOutcome.sandboxNotice ? { sandboxNotice: mailOutcome.sandboxNotice } : {}),
      ...(mailOutcome.devOtpCode && !isProductionEnvironment()
        ? { devOtpCode: mailOutcome.devOtpCode }
        : {}),
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not send verification code.');
  }
});

// Step 2 (Set or Change Password): Verify OTP & issue single-use httpOnly proof cookie (5m TTL)
router.post('/password/otp/verify', otpVerifyLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = verifyPasswordOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please enter the 6-digit verification code.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, passwordHash: true, tokenVersion: true },
    });

    if (!user) {
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    const email = normalizeEmail(user.email);
    const hasPassword = Boolean(user.passwordHash);
    const otpIdentifier = hasPassword ? changePwdOtpId(email) : setPwdOtpId(email);

    const otpResult = await verifyOtpToken({
      identifier: otpIdentifier,
      code: parsed.data.code,
      deleteOnSuccess: true,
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

    const proofSecret = crypto.randomBytes(32).toString('hex');
    const proofHash = hashOtp(proofSecret);
    const proofIdentifier = pwdProofId(user.id);
    const expiresAt = new Date(Date.now() + PWD_PROOF_TTL_MS);

    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier: proofIdentifier } }),
      prisma.verificationToken.create({
        data: {
          identifier: proofIdentifier,
          tokenHash: proofHash,
          attempts: 0,
          expiresAt,
        },
      }),
    ]);

    const purpose = hasPassword ? 'change' : 'set';
    setPasswordProofCookie(res, {
      sub: user.id,
      tv: user.tokenVersion,
      purpose,
      secret: proofSecret,
    });

    return res.json({
      success: true,
      mode: purpose,
      expiresInSeconds: Math.floor(PWD_PROOF_TTL_MS / 1000),
      message: 'Code verified. You can now set your new password.',
    });
  } catch (err) {
    return handleRouteError(res, err, 'Could not verify code. Please try again.');
  }
});

// Step 3 (Set or Change Password): Save new password using verified single-use proof
router.post('/password/confirm', otpVerifyLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = confirmPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Please check your password details.';
      return sendApiError(res, 400, msg, 'VALIDATION_ERROR');
    }

    const proofPayload = readAndVerifyPasswordProofCookie(req.cookies?.[PWD_PROOF_COOKIE_NAME]);
    if (!proofPayload || proofPayload.sub !== req.user!.id) {
      clearPasswordProofCookie(res);
      return sendApiError(
        res,
        400,
        'Your email verification expired. Please request a new 6-digit code.',
        'OTP_EXPIRED'
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
        emailVerified: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      clearPasswordProofCookie(res);
      return sendApiError(res, 404, 'Account not found.', 'EMAIL_NOT_FOUND');
    }

    const hadPassword = Boolean(user.passwordHash);
    const expectedPurpose = hadPassword ? 'change' : 'set';
    if (proofPayload.tv !== user.tokenVersion || proofPayload.purpose !== expectedPurpose) {
      clearPasswordProofCookie(res);
      return sendApiError(
        res,
        400,
        'Your verification session is no longer valid. Please request a new code.',
        'OTP_EXPIRED'
      );
    }

    const proofIdentifier = pwdProofId(user.id);
    const existingProof = await prisma.verificationToken.findFirst({
      where: { identifier: proofIdentifier },
      orderBy: { createdAt: 'desc' },
    });

    if (
      !existingProof ||
      existingProof.expiresAt.getTime() <= Date.now() ||
      !verifyOtpHash(proofPayload.secret, existingProof.tokenHash)
    ) {
      await prisma.verificationToken.deleteMany({ where: { identifier: proofIdentifier } });
      clearPasswordProofCookie(res);
      return sendApiError(
        res,
        400,
        'Your verification session expired. Please request a new 6-digit code.',
        'OTP_EXPIRED'
      );
    }

    if (user.passwordHash) {
      const sameAsCurrent = await bcrypt.compare(parsed.data.newPassword, user.passwordHash);
      if (sameAsCurrent) {
        return sendApiError(
          res,
          400,
          'Your new password must be different from your current password.',
          'VALIDATION_ERROR'
        );
      }
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);

    const updated = await prisma.$transaction(
      async (tx) => {
        const deleted = await tx.verificationToken.deleteMany({
          where: {
            identifier: proofIdentifier,
            tokenHash: existingProof.tokenHash,
          },
        });
        if (deleted.count === 0) {
          throw new Error('PROOF_ALREADY_USED');
        }
        return tx.user.update({
          where: { id: user.id },
          data: {
            passwordHash,
            emailVerified: user.emailVerified ?? new Date(),
            tokenVersion: { increment: 1 },
          },
          select: { id: true, email: true, role: true, tokenVersion: true },
        });
      },
      { timeout: 15000, maxWait: 10000 }
    );

    clearPasswordProofCookie(res);
    // Keep the current browser signed in while revoking older sessions
    issueSessionCookie(res, updated);

    void sendPasswordSecurityAlert({
      to: normalizeEmail(user.email),
      method: hadPassword ? 'changed' : 'created',
      name: user.name,
    });

    return res.json({
      success: true,
      mode: hadPassword ? 'changed' : 'created',
      message: hadPassword
        ? 'Password updated! Other active sessions have been signed out.'
        : 'Password added! You can now sign in with your email and password too.',
    });
  } catch (err: any) {
    if (err?.message === 'PROOF_ALREADY_USED') {
      clearPasswordProofCookie(res);
      return sendApiError(
        res,
        400,
        'This verification code was already used. Please request a new code.',
        'OTP_EXPIRED'
      );
    }
    return handleRouteError(res, err, 'Could not update password. Please try again.');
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
