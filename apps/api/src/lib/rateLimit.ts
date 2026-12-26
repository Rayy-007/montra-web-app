import { rateLimit } from 'express-rate-limit';

export const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many verification code requests. Please wait a few minutes and try again.',
    message: 'Too many verification code requests. Please wait a few minutes and try again.',
    errorCode: 'RATE_LIMITED',
  },
});

export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many verification attempts. Please wait a few minutes and try again.',
    message: 'Too many verification attempts. Please wait a few minutes and try again.',
    errorCode: 'RATE_LIMITED',
  },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    errorCode: 'RATE_LIMITED',
  },
});
