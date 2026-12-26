'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { UserAvatar, PresetAvatarSvg } from '../../components/UserAvatar';
import { CURRENCY_OPTIONS, PRESET_AVATARS, parsePresetAvatarId } from '../../lib/avatars';
import { extractApiError } from '../../lib/authErrors';

interface AccountState {
  id: string;
  name: string;
  email: string;
  image: string | null;
  googleImage: string | null;
  role: 'USER' | 'ADMIN';
  currency: string;
  hasPassword: boolean;
  emailVerified: boolean;
  createdAt: string;
  isGoogleConnected: boolean;
  googleAccountId: string | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [account, setAccount] = useState<AccountState | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Profile form state
  const [nameInput, setNameInput] = useState('');
  const [currencyInput, setCurrencyInput] = useState('MMK');
  const [savingProfile, setSavingProfile] = useState(false);

  // Avatar state
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarErrorCode, setAvatarErrorCode] = useState<string | undefined>(undefined);

  // Change Password state (hasPassword === true)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  // Set First Password OTP state (hasPassword === false)
  const [setPwdStep, setSetPwdStep] = useState<1 | 2>(1);
  const [otpCode, setOtpCode] = useState('');
  const [firstPassword, setFirstPassword] = useState('');
  const [confirmFirstPassword, setConfirmFirstPassword] = useState('');
  const [showFirstPwd, setShowFirstPwd] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpDevNotice, setOtpDevNotice] = useState<{ message?: string; code?: string } | null>(null);

  const loadAccount = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await api.get('/user/accounts');
      const data = res.data as AccountState;
      setAccount(data);
      setNameInput(data.name || '');
      setCurrencyInput(data.currency || 'MMK');
    } catch (err: any) {
      if (err?.response?.status !== 401) {
        setLoadError(extractApiError(err, 'Could not load your account details.').message);
      }
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login?callbackUrl=%2Fprofile');
      return;
    }
    loadAccount();
  }, [authLoading, user, router, loadAccount]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      showToast('Name cannot be empty.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.patch('/user/profile', {
        name: nameInput.trim(),
        currency: currencyInput,
      });
      const updated = res.data.user;
      setAccount((prev) =>
        prev
          ? {
              ...prev,
              name: updated.name,
              currency: updated.currency,
            }
          : prev
      );
      await refreshUser();
      showToast('Profile updated successfully', 'success');
    } catch (err: any) {
      showToast(extractApiError(err, 'Failed to update profile.').message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpdate = async (
    payload: { mode: 'vector'; avatarId: string } | { mode: 'google' } | { mode: 'reset' }
  ) => {
    setAvatarError(null);
    setAvatarErrorCode(undefined);
    setSavingAvatar(true);
    try {
      const res = await api.patch('/user/avatar', payload);
      setAccount((prev) =>
        prev
          ? {
              ...prev,
              image: res.data.image,
              googleImage: res.data.googleImage,
            }
          : prev
      );
      await refreshUser();
      showToast(
        payload.mode === 'reset'
          ? 'Avatar reset to default initials'
          : payload.mode === 'google'
          ? 'Google profile photo applied'
          : 'Avatar updated',
        'success'
      );
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not update avatar.');
      setAvatarError(parsed.message);
      setAvatarErrorCode(parsed.errorCode);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (!currentPassword) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }

    setPwdLoading(true);
    try {
      const res = await api.post('/user/password/change', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess(res.data?.message || 'Password updated successfully.');
      showToast('Password updated', 'success');
    } catch (err: any) {
      const parsed = extractApiError(err, 'Failed to change password.');
      setPwdError(parsed.message);
      if (parsed.errorCode === 'USE_OTP_SETUP') {
        await loadAccount();
      }
    } finally {
      setPwdLoading(false);
    }
  };

  const handleSendSetPwdOtp = async () => {
    setPwdError(null);
    setPwdSuccess(null);
    setOtpSending(true);
    try {
      const res = await api.post('/user/password/otp');
      setSetPwdStep(2);
      setOtpCooldown(60);
      setPwdSuccess(res.data?.message || 'Confirmation code sent to your email.');
      if (res.data?.devOtpCode || res.data?.sandboxNotice) {
        setOtpDevNotice({ message: res.data.sandboxNotice, code: res.data.devOtpCode });
      } else {
        setOtpDevNotice(null);
      }
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not send confirmation code.');
      setPwdError(parsed.message);
      if (parsed.retryAfterSeconds) {
        setOtpCooldown(parsed.retryAfterSeconds);
      }
    } finally {
      setOtpSending(false);
    }
  };

  const handleSetFirstPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setPwdError('Please enter the 6-digit confirmation code.');
      return;
    }
    if (firstPassword.length < 8) {
      setPwdError('Password must be at least 8 characters.');
      return;
    }
    if (firstPassword !== confirmFirstPassword) {
      setPwdError('Passwords do not match.');
      return;
    }

    setPwdLoading(true);
    try {
      const res = await api.post('/user/password/set', {
        code: cleanCode,
        newPassword: firstPassword,
      });
      setOtpCode('');
      setFirstPassword('');
      setConfirmFirstPassword('');
      setOtpDevNotice(null);
      setSetPwdStep(1);
      setPwdSuccess(res.data?.message || 'Password added to your account.');
      showToast('Password sign-in enabled', 'success');
      await Promise.all([loadAccount(), refreshUser()]);
    } catch (err: any) {
      setPwdError(extractApiError(err, 'Could not set password.').message);
    } finally {
      setPwdLoading(false);
    }
  };

  if (authLoading || pageLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-pulse">
        <div className="h-8 w-44 rounded-xl bg-[#E7E9F2]/70 dark:bg-[#141936]" />
        <div className="h-44 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]" />
        <div className="h-56 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]" />
      </div>
    );
  }

  if (loadError || !account) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[#BE123C] dark:text-rose-400 mx-auto" />
        <div className="text-sm font-semibold text-[#080E49] dark:text-slate-100">
          {loadError || 'Unable to load profile settings.'}
        </div>
        <button
          type="button"
          onClick={() => {
            setPageLoading(true);
            loadAccount();
          }}
          className="px-5 py-2 rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const activePresetId = parsePresetAvatarId(account.image);
  const isGooglePhotoActive = Boolean(account.googleImage && account.image === account.googleImage);
  const memberSince = new Date(account.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            Profile &amp; Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your avatar, account preferences, connected sign-in methods, and password.
          </p>
        </div>
        <Link
          href="/"
          className="self-start sm:self-auto text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline whitespace-nowrap"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* 1. Profile Summary & Avatar Manager */}
      <section className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <UserAvatar
            name={account.name}
            image={account.image}
            size={76}
            className="ring-4 ring-[#F6F7FB] dark:ring-[#141936]"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-[#080E49] dark:text-white truncate">
                {account.name}
              </h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#1C2242]">
                {account.role}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 truncate">
                <Mail className="w-3.5 h-3.5" />
                {account.email}
              </span>
              {account.emailVerified && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-teal-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified
                </span>
              )}
              <span className="tabular-nums">Member since {memberSince}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-[#E7E9F2] dark:border-[#1C2242] pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#080E49] dark:text-slate-100">
                Choose an Avatar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pick a minimal Montra preset, sync your Google photo, or reset to initials.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingAvatar}
                onClick={() => handleAvatarUpdate({ mode: 'google' })}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap disabled:opacity-50 ${
                  isGooglePhotoActive
                    ? 'bg-[#080E49] text-white border-[#080E49] dark:bg-[#3B49DF] dark:border-[#3B49DF]'
                    : 'bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-slate-200 border-[#E7E9F2] dark:border-[#1C2242] hover:border-[#080E49]/40'
                }`}
              >
                Use Google Photo
              </button>
              <button
                type="button"
                disabled={savingAvatar || account.image === null}
                onClick={() => handleAvatarUpdate({ mode: 'reset' })}
                className="inline-flex items-center space-x-1 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors whitespace-nowrap disabled:opacity-40"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {avatarError && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-2xl border border-rose-200 dark:border-rose-900/50">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{avatarError}</span>
              </div>
              {avatarErrorCode === 'GOOGLE_PHOTO_NEEDS_SYNC' && (
                <a
                  href="/api/auth/google?next=%2Fprofile"
                  className="font-semibold underline text-[#080E49] dark:text-[#8D9AFA] whitespace-nowrap"
                >
                  Sync with Google →
                </a>
              )}
            </div>
          )}

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
            {PRESET_AVATARS.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={savingAvatar}
                  title={preset.label}
                  aria-label={`Select ${preset.label} avatar`}
                  onClick={() => handleAvatarUpdate({ mode: 'vector', avatarId: preset.id })}
                  className={`relative aspect-square rounded-full overflow-hidden transition-all focus:outline-none disabled:opacity-60 ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-[#5B6CF9] dark:ring-offset-[#0B0F26] scale-105'
                      : 'opacity-85 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  <PresetAvatarSvg avatarId={preset.id} />
                  {selected && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Check className="w-4 h-4 text-white drop-shadow" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Account Details & Connected Methods Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Account Details */}
        <section className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F6F7FB] dark:bg-[#141936] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
              <UserIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#080E49] dark:text-slate-100">
                Account Details
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update your display name and default currency.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Default Currency
              </label>
              <select
                value={currencyInput}
                onChange={(e) => setCurrencyInput(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all cursor-pointer"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="dark:bg-[#0B0F26]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>

        {/* Connected Login Methods */}
        <section className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F6F7FB] dark:bg-[#141936] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#080E49] dark:text-slate-100">
                Connected Login Methods
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign-in options linked to {account.email}.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {/* Email & Password */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]">
              <div className="flex items-center space-x-3 min-w-0">
                <Lock className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#080E49] dark:text-slate-100">
                    Email &amp; Password
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {account.hasPassword ? 'Password sign-in active' : 'No password set yet'}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                  account.hasPassword
                    ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900'
                    : 'bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                }`}
              >
                {account.hasPassword ? 'Enabled' : 'Not set'}
              </span>
            </div>

            {/* Google */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]">
              <div className="flex items-center space-x-3 min-w-0">
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#080E49] dark:text-slate-100">
                    Google
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {account.isGoogleConnected
                      ? 'Linked for one-click sign-in'
                      : 'Sign in with your matching Google email to link'}
                  </div>
                </div>
              </div>
              {account.isGoogleConnected ? (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900">
                  Connected
                </span>
              ) : (
                <a
                  href="/api/auth/google?next=%2Fprofile"
                  className="px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-slate-100 border border-[#E7E9F2] dark:border-[#242B52] hover:bg-[#080E49] hover:text-white dark:hover:bg-[#3B49DF] transition-colors"
                >
                  Connect
                </a>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* 3. Password Management (Conditional: Set via OTP vs Change Password) */}
      <section className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 sm:p-6 space-y-5">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#F6F7FB] dark:bg-[#141936] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#080E49] dark:text-slate-100">
              {account.hasPassword ? 'Change Password' : 'Set a Password'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {account.hasPassword
                ? 'Updating your password signs out all other active devices.'
                : 'Add a password using a 6-digit email verification code so you can sign in with email too.'}
            </p>
          </div>
        </div>

        {pwdError && (
          <div className="flex items-start space-x-2 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/50">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{pwdError}</span>
          </div>
        )}

        {pwdSuccess && (
          <div className="flex items-start space-x-2 text-xs text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 p-3.5 rounded-2xl border border-teal-200 dark:border-teal-900/50">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{pwdSuccess}</span>
          </div>
        )}

        {account.hasPassword ? (
          <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd((p) => !p)}
                  aria-label="Toggle current password visibility"
                  className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-[#080E49] dark:hover:text-slate-200"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                New Password (min 8 chars)
              </label>
              <div className="relative">
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd((p) => !p)}
                  aria-label="Toggle new password visibility"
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
              <input
                type={showNewPwd ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                className="w-full px-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={pwdLoading}
                className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {pwdLoading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {otpDevNotice && setPwdStep === 2 && (
              <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Local Dev Notice</span>
                </div>
                <div>{otpDevNotice.message}</div>
                {otpDevNotice.code && (
                  <div className="font-mono font-bold tracking-widest text-sm tabular-nums pt-0.5">
                    Code: {otpDevNotice.code}
                  </div>
                )}
              </div>
            )}

            {setPwdStep === 1 ? (
              <button
                type="button"
                disabled={otpSending || otpCooldown > 0}
                onClick={handleSendSetPwdOtp}
                className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {otpSending
                  ? 'Sending code...'
                  : otpCooldown > 0
                  ? `Wait ${otpCooldown}s`
                  : 'Send Verification Code to Set Password'}
              </button>
            ) : (
              <form onSubmit={handleSetFirstPassword} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    6-Digit Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full pl-9 pr-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm font-bold tracking-[0.25em] tabular-nums text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    New Password (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showFirstPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={firstPassword}
                      onChange={(e) => setFirstPassword(e.target.value)}
                      placeholder="New password"
                      className="w-full pl-3.5 pr-10 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowFirstPwd((p) => !p)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-[#080E49] dark:hover:text-slate-200"
                    >
                      {showFirstPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type={showFirstPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmFirstPassword}
                    onChange={(e) => setConfirmFirstPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full px-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all placeholder:text-xs"
                  />
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={pwdLoading || otpCode.length !== 6}
                    className="px-6 py-2.5 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {pwdLoading ? 'Saving...' : 'Verify & Set Password'}
                  </button>
                  <button
                    type="button"
                    disabled={otpCooldown > 0 || otpSending}
                    onClick={handleSendSetPwdOtp}
                    className="inline-flex items-center space-x-1 text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] disabled:text-slate-400"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${otpSending ? 'animate-spin' : ''}`} />
                    <span className="tabular-nums">
                      {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend code'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
