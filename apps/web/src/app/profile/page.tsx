'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  FileText,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  Moon,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { UserAvatar, PresetAvatarSvg } from '../../components/UserAvatar';
import { MonthlySummaryModal } from '../../components/MonthlySummaryModal';
import { CURRENCY_OPTIONS, PRESET_AVATARS, parsePresetAvatarId } from '../../lib/avatars';
import { MONTHS } from '../../lib/utils';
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

type ActiveModal = 'avatar' | 'name' | 'currency' | 'connections' | null;
type AvatarDraft =
  | { mode: 'vector'; avatarId: string }
  | { mode: 'google' }
  | { mode: 'reset' };

function getAvatarDraftFromImage(
  image: string | null | undefined,
  googleImage: string | null | undefined
): AvatarDraft {
  const presetId = parsePresetAvatarId(image);
  if (presetId) {
    return { mode: 'vector', avatarId: presetId };
  }
  if (image && googleImage && image === googleImage) {
    return { mode: 'google' };
  }
  if (!image) {
    return { mode: 'reset' };
  }
  return { mode: 'google' };
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser, logout } = useAuth();
  const { month, year } = useFinance();
  const { resolvedTheme, autoTheme, setAutoTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [account, setAccount] = useState<AccountState | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [isTopMenuOpen, setIsTopMenuOpen] = useState(false);

  // Edit Name state
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Currency state
  const [savingCurrencyCode, setSavingCurrencyCode] = useState<string | null>(null);

  // Avatar state
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft>({ mode: 'reset' });
  const [googleTileError, setGoogleTileError] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarErrorCode, setAvatarErrorCode] = useState<string | undefined>(undefined);

  const topMenuRef = useRef<HTMLDivElement>(null);

  const loadAccount = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await api.get('/user/accounts');
      const data = res.data as AccountState;
      setAccount(data);
      setNameInput(data.name || '');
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
        setIsTopMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (topMenuRef.current && !topMenuRef.current.contains(e.target as Node)) {
        setIsTopMenuOpen(false);
      }
    };
    if (activeModal || isTopMenuOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeModal, isTopMenuOpen]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      showToast('Name cannot be empty.', 'error');
      return;
    }
    setSavingName(true);
    try {
      const res = await api.patch('/user/profile', { name: trimmed });
      const updated = res.data.user;
      setAccount((prev) => (prev ? { ...prev, name: updated.name } : prev));
      await refreshUser();
      showToast('Display name updated', 'success');
      setActiveModal(null);
    } catch (err: any) {
      showToast(extractApiError(err, 'Failed to update display name.').message, 'error');
    } finally {
      setSavingName(false);
    }
  };

  const handleSelectCurrency = async (code: string) => {
    if (!account || code === account.currency) {
      setActiveModal(null);
      return;
    }
    setSavingCurrencyCode(code);
    try {
      const res = await api.patch('/user/profile', { currency: code });
      const updated = res.data.user;
      setAccount((prev) => (prev ? { ...prev, currency: updated.currency } : prev));
      await refreshUser();
      showToast(`Default currency set to ${updated.currency}`, 'success');
      setActiveModal(null);
    } catch (err: any) {
      showToast(extractApiError(err, 'Failed to update currency.').message, 'error');
    } finally {
      setSavingCurrencyCode(null);
    }
  };

  const openAvatarModal = () => {
    if (!account) return;
    setAvatarError(null);
    setAvatarErrorCode(undefined);
    setGoogleTileError(false);
    setAvatarDraft(getAvatarDraftFromImage(account.image, account.googleImage));
    setActiveModal('avatar');
  };

  const handleSaveAvatar = async () => {
    if (!account) return;
    if (avatarDraft.mode === 'google' && !account.googleImage) {
      setAvatarError('Link your Google account first to use your Google photo.');
      setAvatarErrorCode('GOOGLE_PHOTO_NEEDS_SYNC');
      return;
    }

    setAvatarError(null);
    setAvatarErrorCode(undefined);
    setSavingAvatar(true);
    try {
      const res = await api.patch('/user/avatar', avatarDraft);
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
        avatarDraft.mode === 'reset'
          ? 'Avatar reset to default'
          : avatarDraft.mode === 'google'
          ? 'Google photo saved'
          : 'Avatar updated',
        'success'
      );
      setActiveModal(null);
    } catch (err: any) {
      const parsed = extractApiError(err, 'Could not update avatar.');
      setAvatarError(parsed.message);
      setAvatarErrorCode(parsed.errorCode);
    } finally {
      setSavingAvatar(false);
    }
  };

  if (authLoading || pageLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-pulse">
        <div className="flex items-center justify-between md:hidden">
          <div className="w-10 h-10 rounded-full bg-[#E7E9F2] dark:bg-[#141936]" />
          <div className="h-5 w-20 rounded-lg bg-[#E7E9F2] dark:bg-[#141936]" />
          <div className="w-10 h-10 rounded-full bg-[#E7E9F2] dark:bg-[#141936]" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-5">
          <div className="h-72 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]" />
          <div className="h-80 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]" />
        </div>
      </div>
    );
  }

  if (loadError || !account) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 text-center space-y-4">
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
          className="px-5 py-2.5 rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const isDraftUnlinkedGoogle = avatarDraft.mode === 'google' && !account.googleImage;
  const draftImageValue =
    avatarDraft.mode === 'vector'
      ? `avatar:${avatarDraft.avatarId}`
      : avatarDraft.mode === 'google'
      ? account.googleImage ?? null
      : null;
  const hasAvatarChanges =
    !isDraftUnlinkedGoogle && draftImageValue !== (account.image ?? null);
  const previewLabel =
    avatarDraft.mode === 'vector'
      ? PRESET_AVATARS.find((p) => p.id === avatarDraft.avatarId)?.label || 'Character'
      : avatarDraft.mode === 'google'
      ? account.googleImage
        ? 'Google Photo'
        : 'Google Photo (not linked)'
      : 'Default';
  const memberSince = new Date(account.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
  const currentMonthLabel = MONTHS.find((m) => m.value === month)?.label || `Month ${month}`;
  const isDark = resolvedTheme === 'dark';

  const FeaturedHighlightCard = !account.hasPassword ? (
    <Link
      href="/profile/password"
      className="flex items-center justify-between gap-3 p-4 rounded-3xl md:rounded-2xl bg-[#8D9AFA]/20 dark:bg-[#8D9AFA]/20 border border-[#3B49DF]/20 dark:border-[#8D9AFA]/30 hover:bg-[#8D9AFA]/25 dark:hover:bg-[#8D9AFA]/25 transition-colors group"
    >
      <div className="flex items-center space-x-3 min-w-0">
        <div className="w-10 h-10 rounded-full bg-white dark:bg-[#0B0F26] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] shadow-sm flex-shrink-0">
          <KeyRound className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#080E49] dark:text-white truncate">
            Add a Password
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
            Enable email + OTP password sign-in
          </div>
        </div>
      </div>
      <span className="w-8 h-8 rounded-full border border-[#080E49]/15 dark:border-white/25 flex items-center justify-center text-[#080E49] dark:text-white group-hover:scale-105 transition-transform flex-shrink-0">
        <ArrowUpRight className="w-4 h-4" />
      </span>
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => setIsSummaryModalOpen(true)}
      className="w-full text-left flex items-center justify-between gap-3 p-4 rounded-3xl md:rounded-2xl bg-[#8D9AFA]/20 dark:bg-[#8D9AFA]/20 border border-[#3B49DF]/20 dark:border-[#8D9AFA]/30 hover:bg-[#8D9AFA]/25 dark:hover:bg-[#8D9AFA]/25 transition-colors group"
    >
      <div className="flex items-center space-x-3 min-w-0">
        <div className="w-10 h-10 rounded-full bg-white dark:bg-[#0B0F26] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] shadow-sm flex-shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#080E49] dark:text-white truncate">
            Monthly Summary (PDF)
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
            Export {currentMonthLabel} {year} report
          </div>
        </div>
      </div>
      <span className="w-8 h-8 rounded-full border border-[#080E49]/15 dark:border-white/25 flex items-center justify-center text-[#080E49] dark:text-white group-hover:scale-105 transition-transform flex-shrink-0">
        <ArrowUpRight className="w-4 h-4" />
      </span>
    </button>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
      {/* Mobile Reference Top Bar (< Back | Profile | ...) */}
      <div className="flex items-center justify-between md:hidden">
        <Link
          href="/"
          aria-label="Back to dashboard"
          className="w-10 h-10 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-slate-200 active:scale-95 transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <h1 className="text-base font-extrabold text-[#080E49] dark:text-white tracking-tight">
          Profile
        </h1>

        <div className="relative" ref={topMenuRef}>
          <button
            type="button"
            onClick={() => setIsTopMenuOpen((prev) => !prev)}
            aria-label="Profile options"
            aria-expanded={isTopMenuOpen}
            className="w-10 h-10 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-slate-200 active:scale-95 transition-transform"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isTopMenuOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#0B0F26] rounded-3xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-1.5 z-40 animate-modal-slide">
              <button
                type="button"
                onClick={() => {
                  setIsTopMenuOpen(false);
                  setIsSummaryModalOpen(true);
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#080E49] dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
              >
                <FileText className="w-4 h-4 text-[#3B49DF] dark:text-[#8D9AFA]" />
                <span>Monthly Summary (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsTopMenuOpen(false);
                  toggleTheme();
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#080E49] dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-500" />
                )}
                <span>{isDark ? 'Switch to Light' : 'Switch to Dark'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsTopMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Header */}
      <div className="hidden md:flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
            Profile
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Personal identity, currency, and security settings.
          </p>
        </div>
        <Link
          href="/"
          className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline whitespace-nowrap"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* Main Content: 1-Col Mobile Reference / 2-Col Desktop Hub */}
      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-5 items-start">
        {/* Left / Top Hero Identity Column */}
        <div className="space-y-4">
          <section className="md:bg-white md:dark:bg-[#0B0F26] md:rounded-2xl md:border md:border-[#E7E9F2] md:dark:border-[#1C2242] md:p-6 flex flex-col items-center text-center pt-1 pb-2 md:py-6">
            {/* Avatar with Accent Gradient Ring */}
            <button
              type="button"
              onClick={openAvatarModal}
              aria-label="Change avatar"
              className="relative group focus:outline-none"
            >
              <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#3B49DF] via-[#8D9AFA] to-[#2DD4BF] shadow-sm group-hover:scale-[1.03] transition-transform">
                <div className="p-[2px] rounded-full bg-[#F6F7FB] md:bg-white dark:bg-[#050714] md:dark:bg-[#0B0F26]">
                  <UserAvatar name={account.name} image={account.image} size={88} />
                </div>
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white border-2 border-[#F6F7FB] md:border-white dark:border-[#050714] md:dark:border-[#0B0F26] flex items-center justify-center shadow-sm">
                <Pencil className="w-3.5 h-3.5" />
              </span>
            </button>

            <h2 className="mt-3.5 text-xl font-extrabold text-[#080E49] dark:text-white tracking-tight max-w-full truncate">
              {account.name}
            </h2>

            <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-full">
              <span className="truncate">{account.email}</span>
              {account.emailVerified && (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 flex-shrink-0"
                  aria-label="Email verified"
                />
              )}
            </div>

            <div className="mt-2.5 inline-flex items-center gap-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              <span className="px-2.5 py-0.5 rounded-full bg-white md:bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#1C2242] font-bold">
                {account.currency}
              </span>
              <span className="tabular-nums">Since {memberSince}</span>
            </div>
          </section>

          {/* Highlight Pill Card (Matches reference featured banner) */}
          {FeaturedHighlightCard}
        </div>

        {/* Right / Bottom Grouped Settings Card */}
        <div className="space-y-4">
          <section className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-2.5 sm:p-3 space-y-2">
            {/* Row 1: Personal Information */}
            <button
              type="button"
              onClick={() => {
                setNameInput(account.name);
                setActiveModal('name');
              }}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEFF8] dark:hover:bg-[#1A2146] transition-colors text-left group"
            >
              <div className="flex items-center space-x-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
                  <UserIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#080E49] dark:text-white">
                    Personal Information
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {account.name}
                  </div>
                </div>
              </div>
              <span className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#242B52] bg-white dark:bg-[#0B0F26] flex items-center justify-center text-slate-400 group-hover:text-[#080E49] dark:group-hover:text-white transition-colors flex-shrink-0">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </button>

            {/* Row 2: Default Currency */}
            <button
              type="button"
              onClick={() => setActiveModal('currency')}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEFF8] dark:hover:bg-[#1A2146] transition-colors text-left group"
            >
              <div className="flex items-center space-x-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
                  <Coins className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#080E49] dark:text-white">
                    Default Currency
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {CURRENCY_OPTIONS.find((c) => c.code === account.currency)?.label || account.currency}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-slate-200 border border-[#E7E9F2] dark:border-[#242B52] tabular-nums">
                  {account.currency}
                </span>
                <span className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#242B52] bg-white dark:bg-[#0B0F26] flex items-center justify-center text-slate-400 group-hover:text-[#080E49] dark:group-hover:text-white transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            {/* Row 3: Password & Security (Dedicated OTP Route) */}
            <Link
              href="/profile/password"
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEFF8] dark:hover:bg-[#1A2146] transition-colors text-left group"
            >
              <div className="flex items-center space-x-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#080E49] dark:text-white">
                    {account.hasPassword ? 'Change Password' : 'Set a Password'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {account.hasPassword
                      ? 'Verified via 6-digit email OTP'
                      : 'Add password sign-in via email OTP'}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <span
                  className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                    account.hasPassword
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 border border-amber-200 dark:border-amber-900'
                  }`}
                >
                  {account.hasPassword ? 'Enabled' : 'Not set'}
                </span>
                <span className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#242B52] bg-white dark:bg-[#0B0F26] flex items-center justify-center text-slate-400 group-hover:text-[#080E49] dark:group-hover:text-white transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </Link>

            {/* Row 4: Connected Accounts */}
            <button
              type="button"
              onClick={() => setActiveModal('connections')}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEFF8] dark:hover:bg-[#1A2146] transition-colors text-left group"
            >
              <div className="flex items-center space-x-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
                  <Link2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#080E49] dark:text-white">
                    Connected Accounts
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {account.isGoogleConnected
                      ? 'Google & email sign-in linked'
                      : 'Email sign-in · Link Google'}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2 flex-shrink-0">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                    account.isGoogleConnected
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900'
                      : 'bg-white dark:bg-[#0B0F26] text-slate-500 dark:text-slate-300 border border-[#E7E9F2] dark:border-[#242B52]'
                  }`}
                >
                  {account.isGoogleConnected ? 'Google' : '1 linked'}
                </span>
                <span className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#242B52] bg-white dark:bg-[#0B0F26] flex items-center justify-center text-slate-400 group-hover:text-[#080E49] dark:group-hover:text-white transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            {/* Row 5: Appearance & Auto Theme Switch */}
            <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] px-3.5 py-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0">
                    {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#080E49] dark:text-white">
                      Appearance
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {isDark ? 'Midnight Dark' : 'Minimal Light'}
                      {autoTheme ? ' · Auto' : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-slate-100 border border-[#E7E9F2] dark:border-[#242B52] hover:border-[#080E49]/40 transition-colors whitespace-nowrap"
                >
                  {isDark ? 'Use Light' : 'Use Dark'}
                </button>
              </div>

              <div className="border-t border-[#E7E9F2] dark:border-[#1C2242] pt-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#080E49] dark:text-slate-100">
                    Auto theme switch
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Light 6 AM – 6 PM, dark at night (MMT)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoTheme}
                  aria-label="Toggle auto theme switch"
                  onClick={() => setAutoTheme(!autoTheme)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#080E49]/25 dark:focus:ring-[#5B6CF9]/40 ${
                    autoTheme
                      ? 'bg-[#080E49] dark:bg-[#3B49DF]'
                      : 'bg-slate-300 dark:bg-[#2A325C]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      autoTheme ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Clean Log Out Row */}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center space-x-2 py-3.5 rounded-3xl md:rounded-2xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] text-sm font-bold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODAL 1: Avatar Picker (Google Photo + 11 Characters = 3x4 Grid)  */}
      {/* ================================================================= */}
      {activeModal === 'avatar' && (
        <div
          className="fixed inset-0 z-50 bg-[#080E49]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="avatar-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-5 sm:p-6 space-y-5 animate-modal-slide max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="avatar-modal-title"
                  className="text-base font-extrabold text-[#080E49] dark:text-white"
                >
                  Choose Avatar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick a photo or character to preview, then save.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 hover:text-[#080E49] dark:hover:text-white flex items-center justify-center flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Preview */}
            <div className="flex flex-col items-center space-y-2 py-0.5">
              <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#3B49DF] via-[#8D9AFA] to-[#2DD4BF]">
                <div className="p-[2px] rounded-full bg-white dark:bg-[#0B0F26]">
                  {avatarDraft.mode === 'google' && !account.googleImage ? (
                    <div className="w-20 h-20 rounded-full bg-[#F6F7FB] dark:bg-[#141936] flex items-center justify-center">
                      <svg className="w-9 h-9" viewBox="0 0 24 24" aria-hidden="true">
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
                    </div>
                  ) : (
                    <UserAvatar
                      name={account.name}
                      image={draftImageValue}
                      size={80}
                    />
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {previewLabel}
                </span>
                {hasAvatarChanges && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#242B52]">
                    Unsaved
                  </span>
                )}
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
                    Connect Google →
                  </a>
                )}
              </div>
            )}

            {/* 4x3 Grid: Google Photo + 11 Character Avatars */}
            <div className="grid grid-cols-4 gap-3">
              {/* Slot 1: Google Photo */}
              <button
                type="button"
                disabled={savingAvatar}
                onClick={() => {
                  setAvatarDraft({ mode: 'google' });
                  if (!account.googleImage) {
                    setAvatarError('Sign in with Google once to load your Google photo.');
                    setAvatarErrorCode('GOOGLE_PHOTO_NEEDS_SYNC');
                  } else {
                    setAvatarError(null);
                    setAvatarErrorCode(undefined);
                  }
                }}
                className="flex flex-col items-center space-y-1.5 group focus:outline-none disabled:opacity-60"
              >
                <div
                  className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden flex items-center justify-center bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#242B52] transition-all ${
                    avatarDraft.mode === 'google'
                      ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-[#5B6CF9] dark:ring-offset-[#0B0F26] scale-105'
                      : 'opacity-90 group-hover:opacity-100 group-hover:scale-105'
                  }`}
                >
                  {account.googleImage && !googleTileError ? (
                    <img
                      src={account.googleImage}
                      alt="Google photo"
                      referrerPolicy="no-referrer"
                      onError={() => setGoogleTileError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <svg className="w-6 h-6" viewBox="0 0 24 24" aria-hidden="true">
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
                  )}
                  {avatarDraft.mode === 'google' && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <Check className="w-5 h-5 text-white drop-shadow" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-semibold truncate max-w-full ${
                    avatarDraft.mode === 'google'
                      ? 'text-[#080E49] dark:text-[#8D9AFA] font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Google
                </span>
              </button>

              {/* Slots 2-12: 11 Fun Character Avatars */}
              {PRESET_AVATARS.map((preset) => {
                const selected =
                  avatarDraft.mode === 'vector' && avatarDraft.avatarId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={savingAvatar}
                    onClick={() => {
                      setAvatarDraft({ mode: 'vector', avatarId: preset.id });
                      setAvatarError(null);
                      setAvatarErrorCode(undefined);
                    }}
                    className="flex flex-col items-center space-y-1.5 group focus:outline-none disabled:opacity-60"
                  >
                    <div
                      className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden transition-all ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-[#5B6CF9] dark:ring-offset-[#0B0F26] scale-105'
                          : 'opacity-90 group-hover:opacity-100 group-hover:scale-105'
                      }`}
                    >
                      <PresetAvatarSvg avatarId={preset.id} />
                      {selected && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <Check className="w-5 h-5 text-white drop-shadow" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-semibold truncate max-w-full ${
                        selected
                          ? 'text-[#080E49] dark:text-[#8D9AFA] font-bold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Confirm Save & Reset Actions */}
            <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-[#E7E9F2] dark:border-[#1C2242]">
              <button
                type="button"
                disabled={savingAvatar || !hasAvatarChanges}
                onClick={handleSaveAvatar}
                className="flex-1 py-2.5 px-4 rounded-full text-xs font-bold bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {savingAvatar ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={savingAvatar || avatarDraft.mode === 'reset'}
                onClick={() => {
                  setAvatarDraft({ mode: 'reset' });
                  setAvatarError(null);
                  setAvatarErrorCode(undefined);
                }}
                className="inline-flex items-center justify-center space-x-1.5 py-2.5 px-4 rounded-full text-xs font-semibold border border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: Personal Information (Display Name)                      */}
      {/* ================================================================= */}
      {activeModal === 'name' && (
        <div
          className="fixed inset-0 z-50 bg-[#080E49]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="name-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-5 sm:p-6 space-y-5 animate-modal-slide"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="name-modal-title"
                  className="text-base font-extrabold text-[#080E49] dark:text-white"
                >
                  Personal Information
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update the display name shown across Montra.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 hover:text-[#080E49] dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveName} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={80}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-sm text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:bg-white dark:focus:bg-[#0B0F26] focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="flex items-center space-x-2 px-3.5 py-2.5 rounded-xl bg-[#F6F7FB]/70 dark:bg-[#141936]/60 border border-[#E7E9F2] dark:border-[#1C2242] text-sm text-slate-500 dark:text-slate-400">
                  <Mail className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">{account.email}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingName}
                  className="px-6 py-2.5 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {savingName ? 'Saving...' : 'Save Name'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 3: Default Currency Picker                                  */}
      {/* ================================================================= */}
      {activeModal === 'currency' && (
        <div
          className="fixed inset-0 z-50 bg-[#080E49]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="currency-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-5 sm:p-6 space-y-4 animate-modal-slide max-h-[82vh] flex flex-col"
          >
            <div className="flex items-center justify-between flex-shrink-0">
              <div>
                <h3
                  id="currency-modal-title"
                  className="text-base font-extrabold text-[#080E49] dark:text-white"
                >
                  Default Currency
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tap a currency to apply immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 hover:text-[#080E49] dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-1.5 pr-1">
              {CURRENCY_OPTIONS.map((opt) => {
                const isSelected = account.currency === opt.code;
                const isSavingThis = savingCurrencyCode === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    disabled={Boolean(savingCurrencyCode)}
                    onClick={() => handleSelectCurrency(opt.code)}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-left transition-colors disabled:opacity-60 ${
                      isSelected
                        ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                        : 'bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-slate-200 hover:bg-[#ECEFF8] dark:hover:bg-[#1A2146]'
                    }`}
                  >
                    <span className="text-xs font-bold">{opt.label}</span>
                    {isSavingThis ? (
                      <span className="text-[11px] opacity-80">Saving...</span>
                    ) : isSelected ? (
                      <Check className="w-4 h-4 flex-shrink-0" strokeWidth={2.5} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 4: Connected Accounts                                       */}
      {/* ================================================================= */}
      {activeModal === 'connections' && (
        <div
          className="fixed inset-0 z-50 bg-[#080E49]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="connections-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-5 sm:p-6 space-y-4 animate-modal-slide"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="connections-modal-title"
                  className="text-base font-extrabold text-[#080E49] dark:text-white"
                >
                  Connected Accounts
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Sign-in methods for {account.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 hover:text-[#080E49] dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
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
                {account.hasPassword ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-900">
                    Enabled
                  </span>
                ) : (
                  <Link
                    href="/profile/password"
                    onClick={() => setActiveModal(null)}
                    className="px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-[#080E49] dark:bg-[#3B49DF] text-white"
                  >
                    Set up
                  </Link>
                )}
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
                        : 'Link your matching Google email'}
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
          </div>
        </div>
      )}

      {/* Monthly Summary PDF Modal */}
      <MonthlySummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        month={month}
        year={year}
      />
    </div>
  );
}
