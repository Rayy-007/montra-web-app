'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { Logo } from '../../../components/Logo';
import { GoogleAuthButton } from '../../../components/GoogleAuthButton';
import { extractApiError } from '../../../lib/authErrors';

function RegisterFormInner() {
  const router = useRouter();
  const { sendRegisterOtp, verifyRegisterOtp, user, loading: authLoading } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [devNotice, setDevNotice] = useState<{
    message?: string;
    code?: string;
    isInApp?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace('/auth/post-login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setErrorCode(undefined);
    setInfoMessage(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!normalizedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (step === 2) {
      setResending(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await sendRegisterOtp(trimmedName, normalizedEmail);
      setStep(2);
      setCooldown(60);
      setInfoMessage(res.message);
      const shownCode = res.inAppOtpCode || res.devOtpCode;
      if (shownCode || res.sandboxNotice) {
        setDevNotice({
          message: res.sandboxNotice,
          code: shownCode,
          isInApp: Boolean(res.inAppOtpMode),
        });
      } else {
        setDevNotice(null);
      }
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not send verification code. Please try again.');
      setError(parsed.message);
      setErrorCode(parsed.errorCode);
      if (parsed.retryAfterSeconds) {
        setCooldown(parsed.retryAfterSeconds);
      }
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const handleVerifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(undefined);

    const cleanCode = code.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      await verifyRegisterOtp({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        code: cleanCode,
      });
      router.push('/auth/post-login');
    } catch (err: any) {
      const parsed = extractApiError(err, 'Verification failed. Please try again.');
      setError(parsed.message);
      setErrorCode(parsed.errorCode);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-8 bg-[#F6F7FB] md:bg-white dark:bg-[#050714]">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <Logo size={52} className="mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            {step === 1 ? 'Create your Montra account' : 'Verify your email'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {step === 1
              ? 'Start tracking your finances in under a minute.'
              : `Enter the 6-digit code sent to ${email.trim().toLowerCase()}.`}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center space-x-2">
          <span
            className={`h-1.5 w-10 rounded-full transition-colors ${
              step === 1 ? 'bg-[#080E49] dark:bg-[#5B6CF9]' : 'bg-[#0F766E] dark:bg-teal-400'
            }`}
          />
          <span
            className={`h-1.5 w-10 rounded-full transition-colors ${
              step === 2 ? 'bg-[#080E49] dark:bg-[#5B6CF9]' : 'bg-[#E7E9F2] dark:bg-[#1C2242]'
            }`}
          />
        </div>

        {error && (
          <div className="space-y-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {errorCode === 'EMAIL_EXISTS_PASSWORD' && (
              <Link
                href="/login"
                className="inline-block font-semibold underline text-[#080E49] dark:text-[#8D9AFA] pl-6"
              >
                Sign in with your password →
              </Link>
            )}
          </div>
        )}

        {infoMessage && step === 2 && !error && (
          <div className="flex items-start space-x-2 text-xs text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 p-3.5 rounded-2xl border border-teal-200 dark:border-teal-900/50">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        {devNotice && step === 2 && (
          <div className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 space-y-2">
            <div className="font-semibold">
              {devNotice.isInApp ? 'Verification Code' : 'Local Dev Notice'}
            </div>
            {devNotice.message && <div className="leading-relaxed">{devNotice.message}</div>}
            {devNotice.code && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="font-mono font-extrabold tracking-[0.2em] text-base tabular-nums">
                  {devNotice.code}
                </div>
                <button
                  type="button"
                  onClick={() => setCode(devNotice.code || '')}
                  className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#080E49] text-white dark:bg-[#3B49DF] hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Fill Code
                </button>
              </div>
            )}
          </div>
        )}

        {step === 1 ? (
          <>
            <GoogleAuthButton
              label="Continue with Google"
              highlighted={errorCode === 'EMAIL_EXISTS_GOOGLE'}
            />

            <div className="flex items-center space-x-3">
              <div className="h-px flex-1 bg-[#E7E9F2] dark:bg-[#1C2242]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                or
              </span>
              <div className="h-px flex-1 bg-[#E7E9F2] dark:bg-[#1C2242]" />
            </div>

            <form onSubmit={handleSendCode} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password (min 8 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full pl-10 pr-10 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-[#080E49] dark:hover:text-slate-200 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <span>{loading ? 'Sending code...' : 'Send Verification Code'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerifyAndCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                6-Digit Verification Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full pl-10 pr-4 py-3 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-center text-lg font-extrabold tracking-[0.35em] tabular-nums text-[#080E49] dark:text-slate-100 placeholder:text-slate-300 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
                />
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5">
                Code expires in 10 minutes.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? 'Verifying...' : 'Verify & Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setCode('');
                  setError(null);
                  setInfoMessage(null);
                  setDevNotice(null);
                }}
                className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back / Change Email</span>
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => handleSendCode()}
                className="flex items-center space-x-1 font-semibold text-[#080E49] dark:text-[#8D9AFA] disabled:text-slate-400 dark:disabled:text-slate-600"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                <span className="tabular-nums">
                  {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend code'}
                </span>
              </button>
            </div>
          </form>
        )}

        <div className="text-center pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80 underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] md:bg-white dark:bg-[#050714] text-sm text-slate-400">
          Loading...
        </div>
      }
    >
      <RegisterFormInner />
    </Suspense>
  );
}
