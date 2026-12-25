'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  TrendingUp,
  Receipt,
  PieChart,
  Target,
  Wallet,
  BarChart3,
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
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinancialContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { MONTHS } from '../lib/utils';
import { Logo } from './Logo';
import { MonthlySummaryModal } from './MonthlySummaryModal';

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
];

const MOBILE_PRIMARY_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutGrid },
  { label: 'Income', href: '/incomes', icon: TrendingUp },
  { label: 'Expense', href: '/expenses', icon: Receipt },
  { label: 'Budget', href: '/budgets', icon: PieChart },
  { label: 'Analytics', href: '/stats', icon: BarChart3 },
];

const MOBILE_MORE_ITEMS = [
  { label: 'Goals', href: '/savings', icon: Target, desc: 'Savings & targets' },
  { label: 'Wallet', href: '/wallets', icon: Wallet, desc: 'Accounts & transfers' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { month, year, setMonth, setYear } = useFinance();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(year);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);

  const pickerRef = useRef<HTMLDivElement>(null);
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
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setIsMoreOpen(false);
      }
    };
    if (isPickerOpen || isMoreOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isPickerOpen, isMoreOpen]);

  useEffect(() => {
    setIsMoreOpen(false);
  }, [pathname]);

  if (pathname === '/login' || pathname === '/register') {
    return (
      <main className="min-h-screen bg-white dark:bg-[#050714] flex flex-col">
        {children}
      </main>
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

  const currentMonthLabel = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const yearOptions = Array.from({ length: 36 }, (_, i) => 2020 + i);
  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => item.href === pathname);
  const activeNav = NAV_ITEMS.find((item) => item.href === pathname);
  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'M';
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="min-h-screen flex bg-white dark:bg-[#050714] text-[#080E49] dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className={`hidden md:flex flex-col sticky top-0 h-screen flex-shrink-0 bg-[#F6F7FB] dark:bg-[#0A0E24] border-r border-[#E7E9F2] dark:border-[#1C2242] transition-[width] duration-200 ease-out z-30 ${
          collapsed ? 'w-[76px]' : 'w-[232px]'
        }`}
      >
        {/* Collapse Toggle Button on Sidebar Edge */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-7 z-40 w-6 h-6 rounded-full bg-white dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] shadow-sm flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-[#080E49] dark:hover:text-white hover:border-[#080E49]/30 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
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
            const isActive = pathname === item.href;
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

        {/* Bottom Utility Stack: Logout + Pill Theme Switcher */}
        <div className="p-3 border-t border-[#E7E9F2]/70 dark:border-[#1C2242]/70 space-y-3">
          {user && (
            <button
              type="button"
              onClick={logout}
              title={collapsed ? 'Log out' : undefined}
              className={`w-full flex items-center rounded-xl text-slate-600 dark:text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors font-medium text-sm ${
                collapsed ? 'justify-center h-10 w-10 mx-auto' : 'space-x-3 px-3.5 py-2.5'
              }`}
            >
              <LogOut className="w-[18px] h-[18px] flex-shrink-0" />
              {!collapsed && <span>Log out</span>}
            </button>
          )}

          {/* Reference-Inspired Pill Light / Dark Theme Switch */}
          {collapsed ? (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="w-10 h-10 mx-auto rounded-full bg-white dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] transition-colors"
            >
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          ) : (
            <div className="flex items-center p-1 rounded-full bg-[#ECEEF6] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] w-fit mx-auto">
              <button
                type="button"
                onClick={() => isDark && toggleTheme()}
                aria-label="Light theme"
                title="Light theme"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  !isDark
                    ? 'bg-[#080E49] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => !isDark && toggleTheme()}
                aria-label="Dark theme"
                title="Dark theme"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isDark
                    ? 'bg-[#3B49DF] text-white shadow-sm'
                    : 'text-slate-500 hover:text-[#080E49]'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Top Utility Bar */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/90 dark:bg-[#050714]/90 backdrop-blur-md border-b border-[#E7E9F2] dark:border-[#1C2242] transition-colors">
          <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile Logo / Desktop Route Context */}
            <div className="flex items-center space-x-2 min-w-0">
              <div className="md:hidden">
                <Logo size={30} withText textClassName="text-base" href="/" />
              </div>
              <div className="hidden md:flex items-center space-x-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                <span>Montra</span>
                <span>/</span>
                <span className="text-[#080E49] dark:text-slate-100 font-bold">
                  {activeNav?.label || 'Dashboard'}
                </span>
              </div>
            </div>

            {/* Right: Month/Year Navigator + Mobile Theme/Logout + User Chip */}
            <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
              {/* Interactive Month & Year Navigator */}
              <div className="relative" ref={pickerRef}>
                <div className="flex items-center bg-[#F6F7FB] dark:bg-[#0B0F26] p-0.5 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-semibold text-[#080E49] dark:text-slate-200 transition-colors">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    title="Previous Month"
                    className="p-1.5 hover:bg-white dark:hover:bg-[#141936] rounded-full text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(!isPickerOpen)}
                    title="Click to change active budgeting month & year"
                    className="flex items-center space-x-1.5 px-2 sm:px-3 py-1 hover:bg-white dark:hover:bg-[#141936] rounded-full transition-colors font-semibold text-[#080E49] dark:text-slate-100"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#3B49DF] dark:text-[#8D9AFA]" />
                    <span className="text-[11px] sm:text-xs whitespace-nowrap">
                      <span className="inline sm:hidden">
                        {currentMonthLabel.slice(0, 3)} &apos;{String(year).slice(2)}
                      </span>
                      <span className="hidden sm:inline">
                        {currentMonthLabel} {year}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${
                        isPickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={handleNextMonth}
                    title="Next Month"
                    className="p-1.5 hover:bg-white dark:hover:bg-[#141936] rounded-full text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Month & Year Picker Popover */}
                {isPickerOpen && (
                  <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-xs sm:w-80 bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 z-50 animate-modal-slide">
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

              {/* Mobile-Only Theme Toggle & Logout */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="md:hidden p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] transition-colors"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {user && (
                <>
                  <button
                    type="button"
                    onClick={logout}
                    title="Log out"
                    className="md:hidden p-2 rounded-full text-slate-400 hover:text-[#BE123C] hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>

                  {/* User Profile Pill (Desktop) */}
                  <div className="hidden md:flex items-center space-x-2.5 pl-2 pr-3.5 py-1 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26]">
                    <div className="w-7 h-7 rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
                      {userInitial}
                    </div>
                    <div className="text-left leading-tight">
                      <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 truncate max-w-[120px]">
                        {user.name}
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500">
                        {user.currency}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div ref={moreRef} className="md:hidden">
        {isMoreOpen && (
          <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-50 w-56 bg-white/95 dark:bg-[#0B0F26]/95 backdrop-blur-xl rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl p-2 space-y-1 animate-modal-slide">
            <div className="flex items-center justify-between px-2.5 py-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                More
              </span>
              <button
                type="button"
                onClick={() => setIsMoreOpen(false)}
                className="p-0.5 text-slate-400 hover:text-[#080E49] dark:hover:text-white rounded"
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
                  className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{item.label}</div>
                    <div
                      className={`text-[10px] ${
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

        <nav
          aria-label="Mobile Navigation"
          className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0A0E24]/95 backdrop-blur-xl border-t border-[#E7E9F2] dark:border-[#1C2242] px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] transition-colors"
        >
          <div className="grid grid-cols-6 gap-1 max-w-md mx-auto items-center">
            {MOBILE_PRIMARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all duration-150 ${
                    isActive
                      ? 'text-[#080E49] dark:text-[#8D9AFA] bg-[#F3F4FF] dark:bg-[#141936] font-bold'
                      : 'text-slate-400 dark:text-slate-500 hover:text-[#080E49] dark:hover:text-slate-200 font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] mt-1 tracking-tight truncate max-w-[56px] text-center">
                    {item.label}
                  </span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => setIsMoreOpen((prev) => !prev)}
              aria-expanded={isMoreOpen}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all duration-150 ${
                isMoreActive || isMoreOpen
                  ? 'text-[#080E49] dark:text-[#8D9AFA] bg-[#F3F4FF] dark:bg-[#141936] font-bold'
                  : 'text-slate-400 dark:text-slate-500 hover:text-[#080E49] dark:hover:text-slate-200 font-medium'
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className="text-[10px] mt-1 tracking-tight truncate max-w-[56px] text-center">
                More
              </span>
            </button>
          </div>
        </nav>
      </div>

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
