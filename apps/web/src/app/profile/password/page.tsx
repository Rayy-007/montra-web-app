'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import api from '../../../lib/api';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { extractApiError } from '../../../lib/authErrors';

type Step = 1 | 2 | 3 | 4;

export default function ProfilePasswordPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [pageLoading, setPageLoading] = useState(true);
  const [hasPassword, setHasPassword] = useState<boolean>(true);
  const [accountEmail, setAccountEmail] = useState<string>('');

  const [step, setStep] = useState<Step>(1);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [devNotice, setDevNotice] = useState<{ message?: string; code?: string } | null>(null);

  const loadAccountMeta = useCallback(async () => {
    try {
      const res = await api.get('/user/accounts');
      setHasPassword(Boolean(res.data?.hasPassword));
      setAccountEmail(res.data?.email || '');
    } catch (err: any) {
      if (err?.response?.status !== 401) {
        setError(extractApiError(err, 'Could not load account verification info.').message);
      }
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login?callbackUrl=%2Fprofile%2Fpassword');
      return;
    }
    loadAccountMeta();
  }, [authLoading, user, router, loadAccountMeta]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    setError(null);
    setInfoMsg(null);
    setSendingOtp(true);
    try {
      const res = await api.post('/user/password/otp');
      setHasPassword(res.data?.mode === 'change');
      setCooldown(60);
      setOtpCode('');
      setStep(2);
      setInfoMsg(res.data?.message || 'A 6-digit verification code has been sent.');
      if (res.data?.devOtpCode || res.data?.sandboxNotice) {
        setDevNotice({ message: res.data.sandboxNotice, code: res.data.devOtpCode });
      } else {
        setDevNotice(null);
      }
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not send verification code.');
      setError(parsed.message);
      if (parsed.retryAfterSeconds) {
        setCooldown(parsed.retryAfterSeconds);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    try {
      await api.post('/user/password/otp/verify', { code: cleanCode });
      setDevNotice(null);
      setOtpCode('');
      setStep(3);
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not verify code. Please try again.');
      setError(parsed.message);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      const res = await api.post('/user/password/confirm', { newPassword });
      setNewPassword('');
      setConfirmPassword('');
      setInfoMsg(res.data?.message || 'Password updated successfully.');
      showToast(hasPassword ? 'Password updated' : 'Password added', 'success');
      await refreshUser();
      setStep(4);
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not update password. Please try again.');
      setError(parsed.message);
      if (parsed.errorCode === 'OTP_EXPIRED') {
        setStep(1);
      }
    } finally {
      setSavingPwd(false);
    }
  };

  if (authLoading || pageLoading) {
    return (
      <div className="max-w-md mx-auto space-y-4 animate-pulse pt-2">
        <div className="h-10 w-36 rounded-full bg-[#E7E9F2] dark:bg-[#141936]" />
        <div className="h-80 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]" />
      </div>
    );
  }

  const pageTitle = hasPassword ? 'Change Password' : 'Set a Password';

  return (
    <div className="max-w-md mx-auto space-y-5 animate-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/profile"
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#080E49] dark:text-slate-200 hover:opacity-80 transition-opacity"
        >
          <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center">
            <ArrowLeft className="w-4 h-4" />
          </span>
          <span>Back to Profile</span>
        </Link>

        {step < 4 && (
          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums">
            Step {step} of 3
          </span>
        )}
      </div>

      {/* Main Card */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 sm:p-6 space-y-5">
        {/* Progress Pills */}
        {step < 4 && (
          <div className="grid grid-cols-3 gap-2">
            {[
              { num: 1, label: 'Request OTP' },
              { num: 2, label: 'Verify Code' },
              { num: 3, label: 'New Password' },
            ].map((item) => {
              const active = step === item.num;
              const completed = step > item.num;
              return (
                <div
                  key={item.num}
                  className={`py-1.5 px-2 rounded-full text-center text-[11px] font-bold transition-colors truncate ${
                    active
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : completed
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                      : 'bg-[#F6F7FB] dark:bg-[#141936] text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {item.label}
                </div>
              );
            })}
          </div>
        )}

        {/* Header Icon + Title */}
        {step < 4 && (
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-[#080E49] dark:text-white tracking-tight">
                {pageTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {step === 1 && 'Verify your email before updating your password.'}
                {step === 2 && `Enter the 6-digit code sent to ${accountEmail}`}
                {step === 3 && 'Choose a strong password (min 8 characters).'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start space-x-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && step === 2 && (
          <div className="flex items-start space-x-2 text-xs text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 p-3.5 rounded-2xl border border-teal-200 dark:border-teal-900/50">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {devNotice && step === 2 && (
          <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Local Dev Notice</span>
            </div>
            <div>{devNotice.message}</div>
            {devNotice.code && (
              <div className="font-mono font-bold tracking-widest text-sm tabular-nums pt-0.5">
                Code: {devNotice.code}
              </div>
            )}
          </div>
        )}

        {/* STEP 1: Request OTP */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Verification Email
              </div>
              <div className="flex items-center space-x-2 text-sm font-bold text-[#080E49] dark:text-slate-100">
                <Mail className="w-4 h-4 text-[#3B49DF] dark:text-[#8D9AFA] flex-shrink-0" />
                <span className="truncate">{accountEmail}</span>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              For security, we&apos;ll send a 6-digit one-time code to your email. Once you set a new password, all other active devices will be signed out.
            </p>

            <button
              type="button"
              disabled={sendingOtp || cooldown > 0}
              onClick={handleRequestOtp}
              className="w-full py-3 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {sendingOtp
                ? 'Sending verification code...'
                : cooldown > 0
                ? `Wait ${cooldown}s to request`
                : 'Send Verification Code'}
            </button>
          </div>
        )}

        {/* STEP 2: Enter & Verify OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                6-Digit Verification Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full pl-10 pr-4 py-3 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl text-center text-lg font-extrabold tracking-[0.35em] tabular-nums text-[#080E49] dark:text-white focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={verifyingOtp || otpCode.length !== 6}
              className="w-full py-3 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {verifyingOtp ? 'Verifying code...' : 'Verify Code'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfoMsg(null);
                  setStep(1);
                }}
                className="font-semibold text-slate-500 hover:text-[#080E49] dark:text-slate-400 dark:hover:text-white"
              >
                Back
              </button>

              <button
                type="button"
                disabled={sendingOtp || cooldown > 0}
                onClick={handleRequestOtp}
                className="inline-flex items-center space-x-1.5 font-semibold text-[#080E49] dark:text-[#8D9AFA] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${sendingOtp ? 'animate-spin' : ''}`} />
                <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}</span>
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: New Password Form */}
        {step === 3 && (
          <form onSubmit={handleSaveNewPassword} className="space-y-4">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900 text-[11px] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Email verified · Valid for 5 minutes</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                New Password (min 8 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  autoFocus
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full pl-10 pr-10 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-[#080E49] dark:hover:text-slate-200"
                >
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPwd}
              className="w-full py-3 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {savingPwd
                ? 'Saving password...'
                : hasPassword
                ? 'Save New Password'
                : 'Set Password'}
            </button>
          </form>
        )}

        {/* STEP 4: Success Confirmation */}
        {step === 4 && (
          <div className="py-4 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-[#080E49] dark:text-white">
                {hasPassword ? 'Password Updated!' : 'Password Added!'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {infoMsg}
              </p>
            </div>
            <Link
              href="/profile"
              className="inline-flex items-center justify-center w-full py-3 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-bold transition-colors"
            >
              Back to Profile
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
