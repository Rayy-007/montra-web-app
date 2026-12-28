'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  Home,
  TrendingUp,
  Receipt,
  PieChart,
  Target,
  Wallet,
  BarChart3,
  Plus,
  MoreHorizontal,
  LogOut,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCcw,
  Sun,
  Moon,
  Download,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinancialContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { MONTHS } from '../lib/utils';
import { Logo } from './Logo';
import { UserAvatar } from './UserAvatar';
import { SkyCloudBackdrop } from './SkyCloudBackdrop';
import { MonthlySummaryModal } from './MonthlySummaryModal';
import { AddExpenseModal } from './AddExpenseModal';
import { AddIncomeModal } from './AddIncomeModal';
import { TransferModal } from './TransferModal';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutGrid },
  { label: 'Income', href: '/incomes', icon: TrendingUp },
  { label: 'Expense', href: '/expenses', icon: Receipt },
  { label: 'Budget', href: '/budgets', icon: PieChart },
  { label: 'Goals', href: '/savings', icon: Target },
  { label: 'Wallet', href: '/wallets', icon: Wallet },
  { label: 'Analytics', href: '/stats', icon: BarChart3 },
  { label: 'Profile', href: '/profile', icon: UserCircle },
];

const MOBILE_LEFT_TABS: NavItem[] = [
  { label: 'Home', href: '/', icon: Home },
  { label: 'Expense', href: '/expenses', icon: Receipt },
];

const MOBILE_RIGHT_TAB: NavItem = { label: 'Wallet', href: '/wallets', icon: Wallet };

const MOBILE_MORE_ITEMS = [
  { label: 'Budget', href: '/budgets', icon: PieChart, desc: 'Monthly spending limits' },
  { label: 'Income', href: '/incomes', icon: TrendingUp, desc: 'Expected & received cash' },
  { label: 'Goals', href: '/savings', icon: Target, desc: 'Savings & targets' },
  { label: 'Analytics', href: '/stats', icon: BarChart3, desc: 'Charts & insights' },
  { label: 'Profile', href: '/profile', icon: UserCircle, desc: 'Account, password & avatar' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const { user, logout, sessionUnavailable, sessionIssue, retryingSession, nextRetryInSec, retrySession } = useAuth();
  const { month, year, setMonth, setYear, refreshData, invalidateCache } = useFinance();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(year);

  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  const pickerRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  const realDate = new Date();
  const realCurrentMonth = realDate.getMonth() + 1;
  const realCurrentYear = realDate.getFullYear();

  useEffect(() => {
    try {
      const saved = localStorage.getItem('montra-sidebar-collapsed');
      if (saved === 'true') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('montra-sidebar-collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setPickerYear(year);
  }, [year]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPickerOpen(false);
        setIsProfileOpen(false);
        setIsMoreOpen(false);
      }
    };
    if (isPickerOpen || isProfileOpen || isMoreOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPickerOpen, isProfileOpen, isMoreOpen]);

  useEffect(() => {
    setIsProfileOpen(false);
    setIsMoreOpen(false);
    setIsQuickAddOpen(false);
  }, [pathname]);

  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password' ||
    pathname.startsWith('/auth')
  ) {
    return (
      <main className="min-h-screen bg-white dark:bg-[#050714] flex flex-col">
        {children}
      </main>
    );
  }

  if (sessionUnavailable) {
    const copyByKind = {
      waking_api: {
        title: 'Server is waking up',
        desc: "We couldn't reach Montra's API right now. On free hosting this can happen after idle time — your session is safe and you haven't been logged out.",
      },
      waking_db: {
        title: 'Database is connecting',
        desc: "Montra's API is awake, but the database isn't responding yet. Wait a moment and retry — your session is safe.",
      },
      rate_limited: {
        title: 'Too many requests',
        desc: 'Please wait a short moment before trying to connect again. Your session is safe.',
      },
      server_error: {
        title: 'Connection error',
        desc: 'The server responded with an unexpected error while checking your session. Please try again in a moment.',
      },
    } as const;

    const issue = sessionIssue ?? { kind: 'waking_api' as const, attempts: 1 };
    const { title, desc } = copyByKind[issue.kind];
    const diagParts = [
      issue.status ? `HTTP ${issue.status}` : null,
      issue.errorCode || null,
    ].filter(Boolean);

    return (
      <div className="min-h-screen flex items-center justify-center px-5 py-8 bg-[#F6F7FB] md:bg-white dark:bg-[#050714]">
        <div className="w-full max-w-md bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-6 sm:p-8 text-center space-y-5">
          <Logo size={52} className="mx-auto" />
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-[#080E49] dark:text-white tracking-tight">
              {title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {desc}
            </p>
            {diagParts.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 dark:text-slate-400 border border-[#E7E9F2] dark:border-[#1C2242]">
                  {diagParts.join(' · ')}
                </span>
                {nextRetryInSec !== null && !retryingSession && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#1C2242]">
                    Auto-retry in {nextRetryInSec}s
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={retryingSession}
              onClick={() => void retrySession()}
              className="w-full py-3 px-4 bg-[#080E49] hover:bg-[#10185F] disabled:opacity-70 disabled:cursor-not-allowed dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full transition-colors flex items-center justify-center space-x-2"
            >
              <RotateCcw className={`w-4 h-4 ${retryingSession ? 'animate-spin' : ''}`} />
              <span>{retryingSession ? 'Checking Connection...' : 'Retry Connection'}</span>
            </button>
            <Link
              href="/login"
              className="block w-full py-2.5 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const notifyMonthChange = (m: number, y: number) => {
    const label = MONTHS.find((item) => item.value === m)?.label || `Month ${m}`;
    showToast(`Switched to ${label} ${y}`, 'info');
  };

  const handlePrevMonth = () => {
    const nextM = month === 1 ? 12 : month - 1;
    const nextY = month === 1 ? year - 1 : year;
    setMonth(nextM);
    setYear(nextY);
    notifyMonthChange(nextM, nextY);
  };

  const handleNextMonth = () => {
    const nextM = month === 12 ? 1 : month + 1;
    const nextY = month === 12 ? year + 1 : year;
    setMonth(nextM);
    setYear(nextY);
    notifyMonthChange(nextM, nextY);
  };

  const handleSelectMonth = (selectedM: number) => {
    setMonth(selectedM);
    setYear(pickerYear);
    setIsPickerOpen(false);
    if (selectedM !== month || pickerYear !== year) {
      notifyMonthChange(selectedM, pickerYear);
    }
  };

  const handleGoToCurrentMonth = () => {
    setMonth(realCurrentMonth);
    setYear(realCurrentYear);
    setPickerYear(realCurrentYear);
    setIsPickerOpen(false);
    if (realCurrentMonth !== month || realCurrentYear !== year) {
      notifyMonthChange(realCurrentMonth, realCurrentYear);
    }
  };

  const handleQuickAddSuccess = () => {
    invalidateCache();
    refreshData();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('montra:data-updated'));
    }
  };

  const currentMonthLabel = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const yearOptions = Array.from({ length: 36 }, (_, i) => 2020 + i);
  const isRouteMatch = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  const activeNav = NAV_ITEMS.find((item) => isRouteMatch(item.href));
  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => isRouteMatch(item.href));
  const isDark = resolvedTheme === 'dark';

  const renderMobileTab = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => {
          setIsQuickAddOpen(false);
          setIsMoreOpen(false);
        }}
        style={{ WebkitTapHighlightColor: 'transparent' }}
        className={`flex flex-col items-center justify-center py-2 px-1 touch-manipulation select-none transition-colors duration-150 ${
          isActive
            ? 'text-[#080E49] dark:text-[#8D9AFA] font-bold'
            : 'text-slate-400 dark:text-slate-500 hover:text-[#080E49] dark:hover:text-slate-200 font-medium'
        }`}
      >
        <Icon className="w-[21px] h-[21px]" />
        <span className="text-[11px] mt-1 tracking-tight leading-none whitespace-nowrap">
          {item.label}
        </span>
      </Link>
    );
  };

  const radialActions = [
    {
      id: 'expense',
      label: 'Add Expense',
      icon: ArrowUp,
      iconClass: 'text-[#BE123C] dark:text-rose-400',
      openTransform: 'translate(-92px, -68px) scale(1)',
      delay: isQuickAddOpen ? '0ms' : '0ms',
      onClick: () => {
        setIsQuickAddOpen(false);
        setIsExpenseModalOpen(true);
      },
    },
    {
      id: 'move',
      label: 'Move',
      icon: ArrowLeftRight,
      iconClass: 'text-[#080E49] dark:text-[#8D9AFA]',
      openTransform: 'translate(0px, -124px) scale(1)',
      delay: isQuickAddOpen ? '45ms' : '0ms',
      onClick: () => {
        setIsQuickAddOpen(false);
        setIsTransferModalOpen(true);
      },
    },
    {
      id: 'income',
      label: 'Add Income',
      icon: ArrowDown,
      iconClass: 'text-[#0F766E] dark:text-teal-400',
      openTransform: 'translate(92px, -68px) scale(1)',
      delay: isQuickAddOpen ? '90ms' : '0ms',
      onClick: () => {
        setIsQuickAddOpen(false);
        setIsIncomeModalOpen(true);
      },
    },
  ];

  return (
    <div className="min-h-screen flex bg-[#F6F7FB] md:bg-white dark:bg-[#050714] text-[#080E49] dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`hidden md:flex flex-col sticky top-0 h-screen flex-shrink-0 bg-[#F6F7FB] dark:bg-[#0A0E24] border-r border-[#E7E9F2] dark:border-[#1C2242] transition-[width] duration-200 ease-out z-40 ${
          collapsed ? 'w-[76px]' : 'w-[232px]'
        }`}
      >
        {/* Collapse Toggle Button on Sidebar Edge */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-4 top-4 z-50 w-8 h-8 rounded-full bg-white dark:bg-[#141936] border border-[#CBD0E4] dark:border-[#2C345E] shadow-md flex items-center justify-center text-[#080E49] dark:text-slate-100 hover:bg-[#080E49] hover:text-white hover:border-[#080E49] dark:hover:bg-[#3B49DF] dark:hover:border-[#3B49DF] transition-all cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" strokeWidth={2.25} />
          ) : (
            <ChevronLeft className="w-4 h-4" strokeWidth={2.25} />
          )}
        </button>

        {/* Brand Header */}
        <div
          className={`h-16 flex items-center border-b border-[#E7E9F2]/70 dark:border-[#1C2242]/70 ${
            collapsed ? 'justify-center px-2' : 'px-5'
          }`}
        >
          <Logo size={34} withText={!collapsed} textClassName="text-lg" href="/" />
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = isRouteMatch(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center rounded-xl transition-all duration-150 ${
                  collapsed ? 'justify-center h-11 w-11 mx-auto' : 'space-x-3 px-3.5 py-2.5'
                } ${
                  isActive
                    ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-[#141936] hover:text-[#080E49] dark:hover:text-white font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] flex-shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                {!collapsed && <span className="text-sm truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Utility: Clean Logout */}
        <div className="p-3 border-t border-[#E7E9F2]/70 dark:border-[#1C2242]/70">
          {user && (
            <button
              type="button"
              onClick={logout}
              title={collapsed ? 'Log out' : undefined}
              className={`flex items-center rounded-xl text-slate-600 dark:text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors font-medium text-sm ${
                collapsed ? 'justify-center h-10 w-10 mx-auto' : 'w-full space-x-3 px-3.5 py-2.5'
              }`}
            >
              <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
              {!collapsed && <span>Log out</span>}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="relative isolate flex-1 min-w-0 flex flex-col">
        {/* Global Animated Sky-Cloud Backdrop (Desktop & Mobile, Light & Dark) */}
        <SkyCloudBackdrop />

        {/* Compact Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/55 md:bg-white/60 dark:bg-[#050714]/55 backdrop-blur-md border-b border-white/50 md:border-[#E7E9F2]/60 dark:border-[#1C2242]/70 transition-colors">
          <div className="max-w-[1360px] mx-auto h-full px-5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 md:gap-3">
            {/* Left: Mobile Logo / Desktop Route Context */}
            <div className="flex items-center order-1 min-w-0 flex-shrink-0">
              <div className="md:hidden">
                <Logo size={32} href="/" />
              </div>
              <div className="hidden md:flex items-center space-x-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                <span>Montra</span>
                <span>/</span>
                <span className="text-[#080E49] dark:text-slate-100 font-bold">
                  {activeNav?.label || 'Dashboard'}
                </span>
              </div>
            </div>

            {/* Middle on Mobile / Right Group on Desktop: Month & Year Navigator */}
            <div className="relative order-2 md:ml-auto flex-shrink-0" ref={pickerRef}>
              <div className="flex items-center bg-white md:bg-[#F6F7FB] dark:bg-[#0B0F26] p-0.5 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-semibold text-[#080E49] dark:text-slate-200 transition-colors">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  title="Previous Month"
                  aria-label="Previous month"
                  className="p-1.5 hover:bg-[#F6F7FB] md:hover:bg-white dark:hover:bg-[#141936] rounded-full text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsPickerOpen(!isPickerOpen)}
                  title="Click to change active budgeting month & year"
                  className="flex items-center space-x-1.5 px-2 sm:px-3 py-1 hover:bg-[#F6F7FB] md:hover:bg-white dark:hover:bg-[#141936] rounded-full transition-colors font-semibold text-[#080E49] dark:text-slate-100 whitespace-nowrap"
                >
                  <Calendar className="hidden sm:inline-block w-3.5 h-3.5 text-[#3B49DF] dark:text-[#8D9AFA]" />
                  <span className="text-xs whitespace-nowrap">
                    <span className="inline sm:hidden">
                      {currentMonthLabel.slice(0, 3)} {year}
                    </span>
                    <span className="hidden sm:inline">
                      {currentMonthLabel} {year}
                    </span>
                  </span>
                  <ChevronDown
                    className={`hidden sm:inline-block w-3 h-3 text-slate-400 transition-transform duration-200 ${
                      isPickerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  title="Next Month"
                  aria-label="Next month"
                  className="p-1.5 hover:bg-[#F6F7FB] md:hover:bg-white dark:hover:bg-[#141936] rounded-full text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Month & Year Picker Popover (centered under pill on mobile, right-anchored on desktop) */}
              {isPickerOpen && (
                <div className="fixed left-5 right-5 top-[3.75rem] mx-auto max-w-xs md:absolute md:inset-x-auto md:top-auto md:right-0 md:mt-2 md:w-80 bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 z-50 animate-modal-slide">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E7E9F2] dark:border-[#1C2242]">
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={() => setPickerYear(pickerYear - 1)}
                        title="Previous Year"
                        className="p-1 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <select
                        value={pickerYear}
                        onChange={(e) => setPickerYear(Number(e.target.value))}
                        className="font-bold text-[#080E49] dark:text-slate-100 text-sm bg-transparent cursor-pointer px-1.5 py-0.5 rounded-md hover:bg-[#F6F7FB] dark:hover:bg-[#141936] focus:outline-none"
                      >
                        {yearOptions.map((y) => (
                          <option key={y} value={y} className="dark:bg-[#0B0F26]">
                            {y}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setPickerYear(pickerYear + 1)}
                        title="Next Year"
                        className="p-1 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoToCurrentMonth}
                      className="text-[11px] font-bold text-[#080E49] dark:text-[#8D9AFA] bg-[#F3F4FF] dark:bg-[#141936] hover:bg-[#E6E9FE] dark:hover:bg-[#1C2242] px-2.5 py-1 rounded-full transition-colors flex items-center space-x-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>This month</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {MONTHS.map((m) => {
                      const isSelected = month === m.value && year === pickerYear;
                      const isRealCurrent =
                        realCurrentMonth === m.value && realCurrentYear === pickerYear;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => handleSelectMonth(m.value)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all flex flex-col items-center justify-center ${
                            isSelected
                              ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white font-bold shadow-sm'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936]'
                          }`}
                        >
                          <span>{m.label.slice(0, 3)}</span>
                          {isRealCurrent && !isSelected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#3B49DF] dark:bg-[#8D9AFA] mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#E7E9F2] dark:border-[#1C2242] space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPickerOpen(false);
                        setIsSummaryModalOpen(true);
                      }}
                      className="w-full py-2 px-3 bg-[#F3F4FF] dark:bg-[#141936] hover:bg-[#E6E9FE] dark:hover:bg-[#1C2242] text-[#080E49] dark:text-slate-200 font-semibold rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-colors border border-[#E7E9F2] dark:border-[#1C2242]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {currentMonthLabel} {year} PDF</span>
                    </button>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 text-center">
                      Active period controls all ledgers &amp; budgets
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Controls: Theme Toggle + Profile Avatar (Dropdown on Mobile, Pill on Desktop) */}
            <div className="order-3 flex items-center space-x-1.5 md:space-x-2.5 flex-shrink-0">
              {/* Theme Switcher — pill on desktop beside profile */}
              <div className="hidden md:flex items-center p-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242]">
                <button
                  type="button"
                  onClick={() => isDark && toggleTheme()}
                  aria-label="Light theme"
                  title="Light theme"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    !isDark
                      ? 'bg-[#080E49] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => !isDark && toggleTheme()}
                  aria-label="Dark theme"
                  title="Dark theme"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                    isDark
                      ? 'bg-[#3B49DF] text-white shadow-sm'
                      : 'text-slate-500 hover:text-[#080E49]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Theme Toggle — circular icon button on mobile */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="md:hidden w-8 h-8 rounded-full bg-white dark:bg-[#0B0F26] text-slate-600 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center transition-colors"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              {user && (
                <div className="relative" ref={profileRef}>
                  {/* Mobile Profile Avatar Trigger */}
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen((prev) => !prev)}
                    aria-label="Open profile menu"
                    aria-haspopup="menu"
                    aria-expanded={isProfileOpen}
                    className="md:hidden rounded-full ring-2 ring-white dark:ring-[#050714] shadow-sm active:scale-95 transition-transform"
                  >
                    <UserAvatar name={user.name} image={user.image} size={32} />
                  </button>

                  {/* Desktop User Profile Pill Trigger */}
                  <button
                    type="button"
                    onClick={() => setIsProfileOpen((prev) => !prev)}
                    aria-label="Open profile menu"
                    aria-haspopup="menu"
                    aria-expanded={isProfileOpen}
                    title="Profile & Account Menu"
                    className="hidden md:flex items-center space-x-2.5 pl-2 pr-3 py-1 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:border-[#080E49]/40 dark:hover:border-[#5B6CF9]/60 transition-colors"
                  >
                    <UserAvatar name={user.name} image={user.image} size={28} />
                    <div className="text-left leading-tight">
                      <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 truncate max-w-[120px]">
                        {user.name}
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500">
                        {user.currency}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                        isProfileOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isProfileOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-2 z-50 animate-modal-slide"
                    >
                      <div className="flex items-center space-x-2.5 px-3 py-2.5 border-b border-[#E7E9F2] dark:border-[#1C2242] mb-1.5">
                        <UserAvatar name={user.name} image={user.image} size={36} />
                        <div className="min-w-0 flex-1 leading-tight">
                          <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 truncate">
                            {user.name}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                            {user.email}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border border-[#E7E9F2] dark:border-[#1C2242] flex-shrink-0">
                          {user.currency}
                        </span>
                      </div>

                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setIsProfileOpen(false)}
                        className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl md:rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors text-left mb-0.5"
                      >
                        <UserCircle className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
                        <span>Profile &amp; Settings</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsProfileOpen(false);
                          setIsSummaryModalOpen(true);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl md:rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors text-left mb-1"
                      >
                        <span className="flex items-center space-x-2.5 min-w-0">
                          <Download className="w-4 h-4 text-[#3B49DF] dark:text-[#8D9AFA] flex-shrink-0" />
                          <span className="truncate">Monthly Summary (PDF)</span>
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
                          {currentMonthLabel.slice(0, 3)} {year}
                        </span>
                      </button>

                      <div className="border-t border-[#E7E9F2] dark:border-[#1C2242] pt-1 mt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsProfileOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl md:rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Log out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content (extra horizontal inset & bottom clearance on mobile for notched nav) */}
        <main className="relative z-10 flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Notched Bottom Navigation Bar + Animated Radial Quick-Add */}
      <div className="md:hidden">
        {/* Radial Backdrop (kept mounted for smooth fade-in / fade-out animation) */}
        <div
          onClick={() => setIsQuickAddOpen(false)}
          aria-hidden={!isQuickAddOpen}
          className={`fixed inset-0 z-40 bg-[#080E49]/45 dark:bg-black/65 backdrop-blur-[2px] transition-opacity duration-250 ${
            isQuickAddOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* Animated Circular Arc Quick-Add Buttons (origin = exact center of + button) */}
        <div
          aria-hidden={!isQuickAddOpen}
          className={`fixed left-1/2 -translate-x-1/2 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-[55] w-0 h-0 ${
            isQuickAddOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {radialActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                tabIndex={isQuickAddOpen ? 0 : -1}
                onClick={action.onClick}
                style={{
                  transform: isQuickAddOpen
                    ? `translate(-50%, -50%) ${action.openTransform}`
                    : 'translate(-50%, -50%) translate(0px, 0px) scale(0.25)',
                  opacity: isQuickAddOpen ? 1 : 0,
                  transitionDelay: action.delay,
                  WebkitTapHighlightColor: 'transparent',
                  transitionTimingFunction: isQuickAddOpen
                    ? 'cubic-bezier(0.34, 1.56, 0.64, 1)'
                    : 'cubic-bezier(0.4, 0, 0.2, 1)',
                }}
                className={`absolute top-0 left-0 flex flex-col items-center touch-manipulation select-none transition-[transform,opacity] duration-300 group focus:outline-none ${
                  isQuickAddOpen ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <span className="w-[58px] h-[58px] rounded-full bg-white dark:bg-[#141936] border border-white/80 dark:border-[#2B3564] shadow-[0_12px_28px_rgba(8,14,73,0.22)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.55)] flex items-center justify-center group-active:scale-95 transition-transform">
                  <Icon className={`w-6 h-6 ${action.iconClass}`} />
                </span>
                <span className="mt-2 text-[11px] font-bold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)] whitespace-nowrap tracking-tight">
                  {action.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* More Popover Menu (Budget, Income, Goals, Analytics) */}
        <div ref={moreRef}>
          {isMoreOpen && (
            <div className="fixed bottom-[calc(5.1rem+env(safe-area-inset-bottom))] right-4 z-50 w-60 bg-white/95 dark:bg-[#0B0F26]/95 backdrop-blur-xl rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-2 space-y-1 animate-modal-slide">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  More
                </span>
                <button
                  type="button"
                  onClick={() => setIsMoreOpen(false)}
                  className="p-1 text-slate-400 hover:text-[#080E49] dark:hover:text-white rounded-full"
                  aria-label="Close more menu"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMoreOpen(false)}
                    className={`flex items-center space-x-3 px-3 py-2.5 rounded-2xl transition-colors ${
                      isActive
                        ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936]'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">{item.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          isActive ? 'text-white/75' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.desc}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Fixed Bottom Navigation Bar with Seamless Radial-Gradient Cutout */}
          <nav
            aria-label="Mobile Navigation"
            className="fixed bottom-0 inset-x-0 z-50"
          >
            <div className="relative h-[68px] w-full">
              {/* Single Continuous Surface with Seamless Concentric Center Notch */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 drop-shadow-[0_-6px_18px_rgba(8,14,73,0.07)] dark:drop-shadow-[0_-6px_22px_rgba(0,0,0,0.48)]"
              >
                <div
                  className="w-full h-full rounded-t-[28px] bg-white dark:bg-[#0A0E24]"
                  style={{
                    maskImage: 'radial-gradient(circle 36px at 50% 0px, transparent 35.5px, black 36px)',
                    WebkitMaskImage:
                      'radial-gradient(circle 36px at 50% 0px, transparent 35.5px, black 36px)',
                  }}
                />
              </div>

              {/* Centered Floating + / × Animated Button (z-30 strictly above tab bar grid!) */}
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  setIsQuickAddOpen((prev) => !prev);
                }}
                aria-label={isQuickAddOpen ? 'Close quick add' : 'Quick add transaction'}
                aria-expanded={isQuickAddOpen}
                style={{
                  transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                  WebkitTapHighlightColor: 'transparent',
                }}
                className={`absolute left-1/2 -translate-x-1/2 -top-7 z-30 w-14 h-14 rounded-full flex items-center justify-center text-white shadow-[0_10px_24px_rgba(8,14,73,0.28)] dark:shadow-[0_10px_24px_rgba(59,73,223,0.45)] transition-all duration-300 active:scale-95 touch-manipulation select-none focus:outline-none ${
                  isQuickAddOpen
                    ? 'bg-[#080E49] dark:bg-[#5B6CF9] rotate-45 scale-105'
                    : 'bg-[#080E49] dark:bg-[#3B49DF] rotate-0'
                }`}
              >
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </button>

              {/* Four Primary Slots: Home | Expense | (+) | Wallet | More */}
              <div className="relative z-10 h-full grid grid-cols-[1fr_1fr_76px_1fr_1fr] items-center max-w-md mx-auto px-2 pointer-events-none">
                <div className="pointer-events-auto">{renderMobileTab(MOBILE_LEFT_TABS[0])}</div>
                <div className="pointer-events-auto">{renderMobileTab(MOBILE_LEFT_TABS[1])}</div>
                <div aria-hidden="true" className="pointer-events-none" />
                <div className="pointer-events-auto">{renderMobileTab(MOBILE_RIGHT_TAB)}</div>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    setIsMoreOpen((prev) => !prev);
                  }}
                  aria-expanded={isMoreOpen}
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                  className={`pointer-events-auto flex flex-col items-center justify-center py-2 px-1 touch-manipulation select-none transition-colors duration-150 ${
                    isMoreActive || isMoreOpen
                      ? 'text-[#080E49] dark:text-[#8D9AFA] font-bold'
                      : 'text-slate-400 dark:text-slate-500 hover:text-[#080E49] dark:hover:text-slate-200 font-medium'
                  }`}
                >
                  <MoreHorizontal className="w-[21px] h-[21px]" />
                  <span className="text-[11px] mt-1 tracking-tight leading-none whitespace-nowrap">
                    More
                  </span>
                </button>
              </div>
            </div>

            {/* Safe-area bottom filler */}
            <div className="h-[env(safe-area-inset-bottom)] bg-white dark:bg-[#0A0E24]" />
          </nav>
        </div>
      </div>

      {/* Global Quick-Add Modals (reachable from centered + button on any tab) */}
      <AddExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSuccess={handleQuickAddSuccess}
      />

      <AddIncomeModal
        isOpen={isIncomeModalOpen}
        onClose={() => setIsIncomeModalOpen(false)}
        onSuccess={handleQuickAddSuccess}
      />

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={handleQuickAddSuccess}
      />

      {/* Monthly Summary PDF Modal */}
      <MonthlySummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        month={month}
        year={year}
      />
    </div>
  );
};
