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
} from 'lucide-react';
import api from '../../../lib/api';
import { Logo } from '../../../components/Logo';
import { extractApiError } from '../../../lib/authErrors';

function ForgotPasswordInner() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isGoogleOnly, setIsGoogleOnly] = useState(false);
  const [devNotice, setDevNotice] = useState<{ message?: string; code?: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendResetCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (step === 2) {
      setResending(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.post('/auth/forgot/send', { email: normalizedEmail });
      setStep(2);
      setCooldown(60);
      setIsGoogleOnly(Boolean(res.data?.isGoogleOnly));
      setInfoMessage(res.data?.message || 'A 6-digit reset code has been sent.');
      if (res.data?.devOtpCode || res.data?.sandboxNotice) {
        setDevNotice({ message: res.data.sandboxNotice, code: res.data.devOtpCode });
      } else {
        setDevNotice(null);
      }
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not send reset code. Please try again.');
      setError(parsed.message);
      if (parsed.retryAfterSeconds) {
        setCooldown(parsed.retryAfterSeconds);
      }
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = code.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit reset code.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/forgot/reset', {
        email: email.trim().toLowerCase(),
        code: cleanCode,
        newPassword,
      });
      router.push('/login?reset=success');
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not reset password. Please try again.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-8 bg-[#F6F7FB] md:bg-white dark:bg-[#050714]">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <Logo size={52} className="mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            {step === 1 ? 'Forgot your password?' : 'Set a new password'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {step === 1
              ? "Enter your account email and we'll send a 6-digit reset code."
              : `Enter the code sent to ${email.trim().toLowerCase()} and choose a new password.`}
          </p>
        </div>

        {error && (
          <div className="flex items-start space-x-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && step === 2 && !error && (
          <div className="flex items-start space-x-2 text-xs text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 p-3.5 rounded-2xl border border-teal-200 dark:border-teal-900/50">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <div>{infoMessage}</div>
              {isGoogleOnly && (
                <div className="mt-1 text-[11px] opacity-90">
                  Tip: This account uses Google sign-in — setting a password lets you sign in either way.
                </div>
              )}
            </div>
          </div>
        )}

        {devNotice && step === 2 && (
          <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 space-y-1">
            <div className="font-semibold">Local Dev Notice</div>
            <div>{devNotice.message}</div>
            {devNotice.code && (
              <div className="font-mono font-bold tracking-widest text-sm tabular-nums pt-0.5">
                Code: {devNotice.code}
              </div>
            )}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleSendResetCode} className="space-y-4">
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

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? 'Sending code...' : 'Send Reset Code'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                6-Digit Reset Code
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
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                New Password (min 8 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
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
              disabled={loading || code.length !== 6}
              className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? 'Resetting password...' : 'Reset Password'}</span>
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
                <span>Change email</span>
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || resending}
                onClick={() => handleSendResetCode()}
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
          <Link
            href="/login"
            className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80 underline"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] md:bg-white dark:bg-[#050714] text-sm text-slate-400">
          Loading...
        </div>
      }
    >
      <ForgotPasswordInner />
    </Suspense>
  );
}
