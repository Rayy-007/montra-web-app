'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, AlertCircle, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { Logo } from '../../../components/Logo';
import { GoogleAuthButton } from '../../../components/GoogleAuthButton';
import { extractApiError, getOAuthErrorMessage } from '../../../lib/authErrors';
import { sanitizeSafeInternalPath } from '../../../lib/authRedirect';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, user, loading: authLoading } = useAuth();

  const callbackUrl = sanitizeSafeInternalPath(searchParams.get('callbackUrl'), '/');
  const queryError = getOAuthErrorMessage(searchParams.get('error'));
  const resetSuccess = searchParams.get('reset') === 'success';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(`/auth/post-login?next=${encodeURIComponent(callbackUrl)}`);
    }
  }, [authLoading, user, callbackUrl, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(undefined);

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.push(`/auth/post-login?next=${encodeURIComponent(callbackUrl)}`);
    } catch (err: any) {
      const parsed = extractApiError(err, 'Invalid email or password. Please try again.');
      setError(parsed.message);
      setErrorCode(parsed.errorCode);
    } finally {
      setLoading(false);
    }
  };

  const activeError = error || queryError;

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-8 bg-[#F6F7FB] md:bg-white dark:bg-[#050714]">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <Logo size={52} className="mx-auto" />
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            Welcome back to Montra
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track your cashflow, budgets, and savings with confidence.
          </p>
        </div>

        {resetSuccess && !activeError && (
          <div className="flex items-start space-x-2 text-xs text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 p-3.5 rounded-2xl border border-teal-200 dark:border-teal-900/50">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>Your password has been reset. Sign in with your new password.</span>
          </div>
        )}

        {activeError && (
          <div className="space-y-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
            {errorCode === 'EMAIL_NOT_FOUND' && (
              <Link
                href="/register"
                className="inline-block font-semibold underline text-[#080E49] dark:text-[#8D9AFA] pl-6"
              >
                Create an account →
              </Link>
            )}
          </div>
        )}

        <GoogleAuthButton
          label="Continue with Google"
          next={callbackUrl}
          highlighted={errorCode === 'USE_GOOGLE_LOGIN'}
        />

        <div className="flex items-center space-x-3">
          <div className="h-px flex-1 bg-[#E7E9F2] dark:bg-[#1C2242]" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            or
          </span>
          <div className="h-px flex-1 bg-[#E7E9F2] dark:bg-[#1C2242]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Don&apos;t have an account?{' '}
            <Link
              href="/register"
              className="font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80 underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] md:bg-white dark:bg-[#050714] text-sm text-slate-400">
          Loading...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
