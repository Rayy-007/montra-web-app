'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  ArrowLeftRight,
  ChevronRight,
  Receipt,
  Target,
  RotateCw,
  Eye,
  EyeOff,
  MoreHorizontal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useFinance, InsightsData } from '../context/FinancialContext';
import { formatMMK, MONTHS, formatDateTime } from '../lib/utils';
import { normalizeLegacyColor } from '../lib/colorPalette';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { AddIncomeModal } from '../components/AddIncomeModal';
import { TransferModal } from '../components/TransferModal';
import { SegmentedDonutCard, SegmentedDonutRing } from '../components/SegmentedDonutCard';
import { WalletLogo } from '../components/WalletLogo';
import { ProgressLoading } from '../components/ProgressLoading';
import { InfoTooltip } from '../components/InfoTooltip';
import api from '../lib/api';

const TRANSFER_TAG_LABELS: Record<string, string> = {
  RESERVE_DRAW: 'Extra Bank Top-Up',
  FAMILY_EXCHANGE: 'Family Swap',
  CASH_WITHDRAWAL: 'Get Cash',
  SAVINGS_CONTRIBUTION: 'Put Into Savings',
  TOP_UP: 'Top Up Wallet',
};

interface DailySpendPoint {
  day: number;
  label: string;
  date: string;
  income: number;
  expense: number;
  txCount: number;
  cumulativeExpense?: number | null;
}

interface GoalPreview {
  id: string;
  name: string;
  targetAmount: number | null;
  totalSaved: number;
  progressPercent: number | null;
  color: string;
}

interface BudgetCategoryPreview {
  categoryId: string;
  categoryName: string;
  color?: string | null;
  plannedAmount: number;
  actualExpense: number;
}

type TimelineMode = 'CUMULATIVE' | 'DAILY';

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatCompactAxis(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(val) >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(val);
}

function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

function formatPlainAmount(val: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

type MetricKind = 'balance' | 'income' | 'expense' | 'savings';

function computeDelta(
  current: number,
  previous: number | null,
  kind: MetricKind
): {
  pct: number | null;
  label: string;
  direction: 'up' | 'down' | 'flat';
  isTextOnly?: boolean;
} {
  if (previous === null) return { pct: null, label: 'Loading...', direction: 'flat', isTextOnly: true };

  if (previous === 0 && current === 0) {
    const emptyText: Record<MetricKind, string> = {
      balance: 'No balance yet',
      income: 'No income recorded yet',
      expense: 'No expenses yet',
      savings: 'No savings yet',
    };
    return { pct: null, label: emptyText[kind], direction: 'flat', isTextOnly: true };
  }

  if (current === 0 && previous > 0 && (kind === 'income' || kind === 'savings')) {
    return {
      pct: null,
      label: kind === 'income' ? 'No income recorded yet' : 'No savings yet',
      direction: 'flat',
      isTextOnly: true,
    };
  }

  if (previous === 0) {
    return { pct: null, label: 'No prior month data', direction: current > 0 ? 'up' : 'down', isTextOnly: true };
  }

  if (current === previous) {
    return { pct: 0, label: 'No change from last month', direction: 'flat', isTextOnly: true };
  }

  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.abs(pct) >= 10 ? Math.round(pct) : Number(pct.toFixed(1));
  if (rounded === 0) {
    return { pct: 0, label: 'No change from last month', direction: 'flat', isTextOnly: true };
  }

  return {
    pct: rounded,
    label: `${Math.abs(rounded)}%`,
    direction: rounded > 0 ? 'up' : 'down',
  };
}

const TimelineTooltip = ({
  active,
  payload,
  monthName,
  mode,
  budgetLimit,
}: {
  active?: boolean;
  payload?: any[];
  monthName: string;
  mode: TimelineMode;
  budgetLimit: number;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload as DailySpendPoint | undefined;
  if (!pt) return null;

  const cumVal = pt.cumulativeExpense ?? 0;
  const isOver = budgetLimit > 0 && cumVal > budgetLimit;

  return (
    <div className="bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <div className="font-bold text-[#080E49] dark:text-slate-100 pb-0.5 border-b border-[#E7E9F2] dark:border-[#1C2242]">
        {monthName} {pt.day}
      </div>
      {mode === 'CUMULATIVE' ? (
        <>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Cumulative:</span>
            <span
              className={`font-bold tabular-nums ${
                isOver ? 'text-[#BE123C] dark:text-rose-400' : 'text-[#080E49] dark:text-white'
              }`}
            >
              {formatMMK(cumVal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">That day:</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              {formatMMK(pt.expense)}
            </span>
          </div>
          {budgetLimit > 0 && (
            <div className="flex items-center justify-between gap-4 pt-0.5 border-t border-[#E7E9F2] dark:border-[#1C2242]">
              <span className="text-slate-500 dark:text-slate-400">
                {isOver ? 'Over limit:' : 'Left:'}
              </span>
              <span
                className={`font-bold tabular-nums ${
                  isOver ? 'text-[#BE123C] dark:text-rose-400' : 'text-[#0F766E] dark:text-teal-400'
                }`}
              >
                {formatMMK(Math.abs(budgetLimit - cumVal))}
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Spent:</span>
            <span className="font-bold text-[#BE123C] dark:text-rose-400 tabular-nums">
              {formatMMK(pt.expense)}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            {pt.txCount} {pt.txCount === 1 ? 'transaction' : 'transactions'}
          </div>
        </>
      )}
    </div>
  );
};

function DeltaPill({
  delta,
  goodWhenUp = true,
}: {
  delta: { pct: number | null; label: string; direction: 'up' | 'down' | 'flat'; isTextOnly?: boolean };
  goodWhenUp?: boolean;
}) {
  if (delta.isTextOnly || delta.pct === null) {
    return (
      <div className="mt-2">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {delta.label}
        </span>
      </div>
    );
  }
  const isPositive =
    delta.direction === 'flat'
      ? null
      : (delta.direction === 'up') === goodWhenUp;

  const badgeClass =
    isPositive === null
      ? 'bg-[#F6F7FB] dark:bg-[#141936] text-slate-500 dark:text-slate-400'
      : isPositive
      ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
      : 'bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-300';

  const suffixText =
    delta.direction === 'up'
      ? 'higher than last month'
      : 'less than last month';

  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-2">
      <span
        className={`inline-flex items-center space-x-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${badgeClass}`}
      >
        {delta.direction === 'up' && <span>↑</span>}
        {delta.direction === 'down' && <span>↓</span>}
        <span>{delta.label}</span>
      </span>
      <span className="text-[11px] text-slate-400 dark:text-slate-500">
        {suffixText}
      </span>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { month, year, insights, loading, refreshData } = useFinance();

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [activeBudgetSliceId, setActiveBudgetSliceId] = useState<string | null>(null);
  const [showAllMobileBudget, setShowAllMobileBudget] = useState(false);

  const [timelineMode, setTimelineMode] = useState<TimelineMode>('CUMULATIVE');
  const [donutMode, setDonutMode] = useState<'BUDGET' | 'EXPENSE'>('BUDGET');
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [dailySeries, setDailySeries] = useState<DailySpendPoint[]>([]);
  const [prevInsights, setPrevInsights] = useState<InsightsData | null>(null);
  const [goals, setGoals] = useState<GoalPreview[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategoryPreview[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [greeting, setGreeting] = useState(() => getGreetingForHour(new Date().getHours()));

  const overflowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem('montra-hide-balance') === 'true') {
        setHideBalance(true);
      }
      const savedDonutMode = localStorage.getItem('montra-dashboard-donut-mode');
      if (savedDonutMode === 'BUDGET' || savedDonutMode === 'EXPENSE') {
        setDonutMode(savedDonutMode);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleDonutModeChange = (mode: 'BUDGET' | 'EXPENSE') => {
    setDonutMode(mode);
    setActiveBudgetSliceId(null);
    setShowAllMobileBudget(false);
    try {
      localStorage.setItem('montra-dashboard-donut-mode', mode);
    } catch {
      // ignore storage errors
    }
  };

  const toggleHideBalance = () => {
    setHideBalance((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('montra-hide-balance', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
        setIsOverflowOpen(false);
      }
    };
    if (isOverflowOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOverflowOpen]);

  useEffect(() => {
    const update = () => setGreeting(getGreetingForHour(new Date().getHours()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboardExtras = useCallback(() => {
    if (!user) return;
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;

    setChartLoading(true);
    Promise.allSettled([
      api.get(`/transactions?month=${month}&year=${year}`),
      api.get(`/insights/stats/month?month=${month}&year=${year}`),
      api.get(`/insights/month?month=${prevMonth}&year=${prevYear}`),
      api.get(`/savings?month=${month}&year=${year}`),
      api.get(`/budgets?month=${month}&year=${year}`),
    ])
      .then(([txRes, statsRes, prevRes, savingsRes, budgetRes]) => {
        if (txRes.status === 'fulfilled') {
          setRecentTransactions((txRes.value.data || []).slice(0, 6));
        }
        if (statsRes.status === 'fulfilled') {
          setDailySeries(statsRes.value.data?.dailySeries || []);
        }
        if (prevRes.status === 'fulfilled') {
          setPrevInsights(prevRes.value.data || null);
        }
        if (savingsRes.status === 'fulfilled') {
          setGoals((savingsRes.value.data?.goals || []).slice(0, 4));
        }
        if (budgetRes.status === 'fulfilled') {
          setBudgetCategories(budgetRes.value.data?.categories || []);
        }
      })
      .finally(() => setChartLoading(false));
  }, [user, month, year]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    loadDashboardExtras();
  }, [loadDashboardExtras]);

  // Listen for global quick-add updates triggered from the mobile bottom bar '+' button
  useEffect(() => {
    const handleGlobalUpdate = () => loadDashboardExtras();
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [loadDashboardExtras]);

  const handleMutationSuccess = () => {
    refreshData();
    loadDashboardExtras();
  };

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const totalBalance = insights?.totalWalletBalance ?? 0;
  const totalIncome = insights?.actualInsight.totalIncome ?? 0;
  const totalExpense = insights?.actualInsight.totalExpense ?? 0;
  const budgetLimit = insights?.expectedInsight.totalExpense ?? 0;
  const totalSavings = insights?.coachMetrics?.totalEarmarkedSavings ?? 0;
  const budgetUsedPct = budgetLimit > 0 ? Math.round((totalExpense / budgetLimit) * 100) : 0;
  const isOverBudget = budgetLimit > 0 && totalExpense > budgetLimit;
  const budgetOverrun = budgetLimit > 0 ? Math.max(0, totalExpense - budgetLimit) : 0;

  // Build cumulative expense series + detect the exact day budget was crossed
  const { timelineData, limitCrossedDay, dailySafeLimit, yMax } = useMemo(() => {
    const now = new Date();
    const isCurrentRealMonth = now.getFullYear() === year && now.getMonth() + 1 === month;
    const isFutureMonth =
      year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1);
    const todayDay = now.getDate();

    let running = 0;
    let crossedDay: number | null = null;
    let lastActiveDay = 0;
    dailySeries.forEach((d) => {
      if (d.expense > 0) lastActiveDay = d.day;
    });

    const cutoffDay = isFutureMonth
      ? 0
      : isCurrentRealMonth
      ? Math.max(todayDay, lastActiveDay)
      : dailySeries.length;

    const mapped = dailySeries.map((pt) => {
      running += pt.expense;
      if (budgetLimit > 0 && crossedDay === null && running > budgetLimit) {
        crossedDay = pt.day;
      }
      const shouldPlot = pt.day <= cutoffDay;
      return {
        ...pt,
        cumulativeExpense: shouldPlot ? running : null,
      };
    });

    const daysCount = Math.max(dailySeries.length, 30);
    const safeLimit = budgetLimit > 0 ? budgetLimit / daysCount : 0;
    const computedYMax =
      timelineMode === 'CUMULATIVE'
        ? Math.ceil(Math.max(running, budgetLimit) * 1.12) || 1000
        : Math.ceil(Math.max(...dailySeries.map((d) => d.expense), safeLimit, 1000) * 1.18);

    return {
      timelineData: mapped,
      limitCrossedDay: crossedDay,
      dailySafeLimit: safeLimit,
      yMax: computedYMax,
    };
  }, [dailySeries, month, year, budgetLimit, timelineMode]);

  // Separate Budget Limits vs Expense Breakdown datasets so user can switch between them
  const plannedBudgetDonutItems = useMemo(
    () =>
      budgetCategories
        .filter((c) => Number(c.plannedAmount) > 0)
        .map((c) => ({
          id: c.categoryId,
          name: c.categoryName,
          value: Number(c.plannedAmount),
          color: c.color,
        })),
    [budgetCategories]
  );

  const expenseBreakdownDonutItems = useMemo(
    () =>
      (insights?.categoryBreakdown || []).map((c) => ({
        id: c.categoryId,
        name: c.categoryName,
        value: Number(c.amount),
        color: c.color,
      })),
    [insights?.categoryBreakdown]
  );

  const budgetDonutItems =
    donutMode === 'BUDGET' ? plannedBudgetDonutItems : expenseBreakdownDonutItems;

  // Normalized positive donut slices for mobile combined Budget & Goals card
  const mobileDonutData = useMemo(() => {
    const items = budgetDonutItems
      .filter((item) => item.value > 0)
      .map((item) => ({
        ...item,
        normalizedColor: normalizeLegacyColor(item.color, '#3B49DF'),
      }))
      .sort((a, b) => b.value - a.value);
    const total = items.reduce((sum, item) => sum + item.value, 0);
    return { items, total };
  }, [budgetDonutItems]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading dashboard..." />
      </div>
    );
  }

  if (loading && !insights) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Preparing financial overview..." />
      </div>
    );
  }

  const balanceDelta = computeDelta(totalBalance, prevInsights ? prevInsights.totalWalletBalance : null, 'balance');
  const incomeDelta = computeDelta(totalIncome, prevInsights ? prevInsights.actualInsight.totalIncome : null, 'income');
  const expenseDelta = computeDelta(totalExpense, prevInsights ? prevInsights.actualInsight.totalExpense : null, 'expense');
  const savingsDelta = computeDelta(
    totalSavings,
    prevInsights?.coachMetrics ? prevInsights.coachMetrics.totalEarmarkedSavings : null,
    'savings'
  );

  const lineStrokeColor = isOverBudget ? '#BE123C' : '#3B49DF';
  const hasPlannedBudget = budgetCategories.some((c) => Number(c.plannedAmount) > 0);
  const activeMobileBudgetItem = activeBudgetSliceId
    ? mobileDonutData.items.find((i) => i.id === activeBudgetSliceId) || null
    : null;
  const visibleMobileBudgetItems = showAllMobileBudget
    ? mobileDonutData.items
    : mobileDonutData.items.slice(0, 4);
  const hiddenMobileBudgetCount = Math.max(0, mobileDonutData.items.length - 4);

  const getTransactionRoute = (type?: string) => {
    if (type === 'INCOME') return '/incomes';
    if (type === 'TRANSFER') return '/wallets';
    return '/expenses';
  };

  return (
    <div className="space-y-4 md:space-y-5 animate-fade-in">
      {/* ================================================================= */}
      {/* MOBILE-ONLY HERO: Soft Cloud Sky Balance + Pill Actions + KPIs   */}
      {/* ================================================================= */}
      <div className="md:hidden space-y-4 pt-1">
        {/* 2. Centered Hero Balance Card with Soft Cloud Horizon */}
        <div className="relative overflow-hidden rounded-3xl border border-[#DCE2F7] dark:border-[#1E264D] bg-gradient-to-b from-[#EBF0FF] via-[#F6F8FF] to-[#FFFFFF] dark:from-[#121942] dark:via-[#0D1230] dark:to-[#0B0F26] px-5 pt-4 pb-5 text-center">
          {/* Soft Atmospheric Cloud Layer (Light & Dark Mode) */}
          <svg
            viewBox="0 0 360 176"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 w-full h-full"
          >
            {/* Soft upper-left cloud puff */}
            <path
              d="M-20 48 C10 20 58 22 86 40 C106 24 142 28 160 48 L160 72 L-20 72 Z"
              className="fill-white/75 dark:fill-[#8D9AFA]/[0.07]"
            />
            {/* Soft upper-right drifting cloud */}
            <path
              d="M210 56 C228 34 266 30 294 44 C314 26 352 28 380 52 L380 80 L210 80 Z"
              className="fill-white/65 dark:fill-[#8D9AFA]/[0.06]"
            />
            {/* Gentle lower cloud horizon */}
            <path
              d="M-10 148 C34 124 84 128 120 142 C164 118 226 120 264 140 C298 122 338 126 372 146 L372 180 L-10 180 Z"
              className="fill-white/90 dark:fill-[#3B49DF]/[0.09]"
            />
          </svg>

          {/* Subtle Top-Right Wallet Shortcut */}
          <button
            type="button"
            onClick={() => router.push('/wallets')}
            aria-label="Open Wallet"
            className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-white/80 dark:bg-[#141936]/80 border border-[#DCE2F7] dark:border-[#242C58] text-[#080E49] dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <div className="relative z-10 space-y-2 pt-1">
            <p className="text-xs font-bold text-[#3B49DF] dark:text-[#8D9AFA] tracking-tight px-9 truncate">
              {greeting}, {user.name}
            </p>

            <div className="inline-flex items-center justify-center space-x-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Total balance</span>
              <button
                type="button"
                onClick={toggleHideBalance}
                aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                className="p-1 rounded-full text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
              >
                {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-baseline justify-center gap-1.5 leading-none pt-0.5">
              <span className="text-[36px] font-black tracking-tight text-[#080E49] dark:text-white tabular-nums">
                {hideBalance ? '••••••' : formatPlainAmount(totalBalance)}
              </span>
              <span className="text-sm font-bold text-slate-400 dark:text-slate-500">
                MMK
              </span>
            </div>

            {/* Single frosted inline comparison pill */}
            <div className="pt-1 flex justify-center">
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-white/85 dark:bg-[#141936]/85 border border-[#E7E9F2]/90 dark:border-[#242C58] text-[11px] font-medium text-slate-500 dark:text-slate-400 backdrop-blur-sm">
                {balanceDelta.isTextOnly || balanceDelta.pct === null ? (
                  <span>{balanceDelta.label}</span>
                ) : (
                  <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                    <span
                      className={`font-bold tabular-nums ${
                        balanceDelta.direction === 'up'
                          ? 'text-[#0F766E] dark:text-teal-400'
                          : 'text-[#BE123C] dark:text-rose-400'
                      }`}
                    >
                      {balanceDelta.direction === 'up' ? '↑' : '↓'} {balanceDelta.label}
                    </span>
                    <span>
                      {balanceDelta.direction === 'up'
                        ? 'higher than last month'
                        : 'less than last month'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Quick Action Row (2 pills + circular ... overflow menu) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsExpenseModalOpen(true)}
            className="flex-1 h-12 px-3 rounded-full bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold text-[13px] flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center flex-shrink-0">
              <ArrowUp className="w-3 h-3 text-[#BE123C] stroke-[2.75]" />
            </span>
            <span>Add Expense</span>
          </button>

          <button
            type="button"
            onClick={() => setIsIncomeModalOpen(true)}
            className="flex-1 h-12 px-3 rounded-full bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-100 border border-[#E7E9F2] dark:border-[#1C2242] font-semibold text-[13px] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <span className="w-5 h-5 rounded-full bg-[#0F766E] flex items-center justify-center flex-shrink-0">
              <ArrowDown className="w-3 h-3 text-white stroke-[2.75]" />
            </span>
            <span>Add Income</span>
          </button>

          <div className="relative flex-shrink-0" ref={overflowRef}>
            <button
              type="button"
              onClick={() => setIsOverflowOpen((prev) => !prev)}
              aria-label="More actions"
              aria-expanded={isOverflowOpen}
              className="w-12 h-12 rounded-full bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[#080E49] dark:text-slate-200 flex items-center justify-center active:scale-95 transition-all"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {isOverflowOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#0B0F26] rounded-3xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-1.5 z-40 animate-modal-slide">
                <button
                  type="button"
                  onClick={() => {
                    setIsOverflowOpen(false);
                    setIsTransferModalOpen(true);
                  }}
                  className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#080E49] dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                >
                  <ArrowLeftRight className="w-4 h-4 text-slate-400" />
                  <span>Move</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOverflowOpen(false);
                    handleMutationSuccess();
                  }}
                  disabled={loading || chartLoading}
                  className="w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#080E49] dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors disabled:opacity-50"
                >
                  <RotateCw
                    className={`w-4 h-4 text-slate-400 ${
                      loading || chartLoading ? 'animate-spin' : ''
                    }`}
                  />
                  <span>Refresh</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 4. Expense / Income Equal Side-by-Side Cards */}
        <div className="grid grid-cols-2 gap-3">
          {/* Expense (Left) */}
          <button
            type="button"
            onClick={() => router.push('/expenses')}
            className="text-left bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 flex flex-col justify-between min-h-[118px] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Expense
              </span>
              <span className="w-6 h-6 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-slate-400">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-baseline gap-1 min-w-0 leading-tight">
                <span className="text-[18px] font-black text-[#BE123C] dark:text-rose-400 tracking-tight tabular-nums truncate">
                  {hideBalance ? '••••' : formatPlainAmount(totalExpense)}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 flex-shrink-0">
                  MMK
                </span>
              </div>

              {isOverBudget ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-300 text-[10px] font-bold tabular-nums leading-tight max-w-full truncate">
                  Over by {formatMMK(budgetOverrun)}
                </span>
              ) : budgetLimit > 0 ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] text-[10px] font-bold tabular-nums">
                  {budgetUsedPct}% of limit
                </span>
              ) : (
                <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-tight">
                  {expenseDelta.isTextOnly || expenseDelta.pct === null
                    ? expenseDelta.label
                    : `${expenseDelta.direction === 'up' ? '↑' : '↓'} ${expenseDelta.label} vs last mo`}
                </span>
              )}
            </div>
          </button>

          {/* Income (Right) */}
          <button
            type="button"
            onClick={() => router.push('/incomes')}
            className="text-left bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 flex flex-col justify-between min-h-[118px] active:scale-[0.98] transition-all"
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Income
              </span>
              <span className="w-6 h-6 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-slate-400">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-baseline gap-1 min-w-0 leading-tight">
                <span className="text-[18px] font-black text-[#0F766E] dark:text-teal-400 tracking-tight tabular-nums truncate">
                  {hideBalance ? '••••' : formatPlainAmount(totalIncome)}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 flex-shrink-0">
                  MMK
                </span>
              </div>

              {totalIncome === 0 ? (
                <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-tight">
                  No income recorded yet
                </span>
              ) : incomeDelta.isTextOnly || incomeDelta.pct === null ? (
                <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-tight">
                  {incomeDelta.label}
                </span>
              ) : (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    incomeDelta.direction === 'up'
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-300'
                  }`}
                >
                  {incomeDelta.direction === 'up' ? '↑' : '↓'} {incomeDelta.label} vs last mo
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* DESKTOP-ONLY: Greeting + Actions + 4 KPI Cards                    */}
      {/* ================================================================= */}
      <div className="hidden md:block space-y-5">
        {/* Greeting & Compact Actions Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              {greeting}, {user.name}!
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Your {currentMonthName} {year} finances at a glance.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMutationSuccess}
              disabled={loading || chartLoading}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
              className="inline-flex py-2 px-3.5 border border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 font-semibold rounded-full text-xs transition-colors items-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading || chartLoading ? 'animate-spin' : ''}`} />
              <span>{loading || chartLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExpenseModalOpen(true)}
              className="py-2 px-3.5 bg-[#BE123C] hover:bg-[#9F1239] text-white font-semibold rounded-full text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <ArrowUp className="w-4 h-4 flex-shrink-0" />
              <span>Add Expense</span>
            </button>

            <button
              type="button"
              onClick={() => setIsIncomeModalOpen(true)}
              className="py-2 px-3.5 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <ArrowDown className="w-4 h-4 flex-shrink-0" />
              <span>Add Income</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTransferModalOpen(true)}
              className="inline-flex py-2 px-3.5 border border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 font-semibold rounded-full text-xs transition-colors items-center space-x-1.5 whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Move</span>
            </button>
          </div>
        </div>

        {/* 4 Crisp Bordered KPI Cards (Matching FinSet Reference) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Total Balance */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex flex-col justify-between transition-colors hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-1 text-sm font-medium text-slate-600 dark:text-slate-400">
                <span>Total balance</span>
                <InfoTooltip content="Includes Daily Wallets, Main Bank reserve, and Saved Goal money." />
                <button
                  type="button"
                  onClick={toggleHideBalance}
                  aria-label={hideBalance ? 'Show balances' : 'Hide balances'}
                  title={hideBalance ? 'Show balances' : 'Hide balances'}
                  className="p-1 rounded-full text-slate-400 hover:text-[#080E49] dark:hover:text-white transition-colors"
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => router.push('/wallets')}
                aria-label="Open Wallet"
                className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-[26px] font-black text-[#080E49] dark:text-white tracking-tight tabular-nums leading-tight">
                {hideBalance ? '•••••• MMK' : formatMMK(totalBalance)}
              </div>
              <DeltaPill delta={balanceDelta} goodWhenUp />
            </div>
          </div>

          {/* Income */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex flex-col justify-between transition-colors hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Income
              </span>
              <button
                type="button"
                onClick={() => router.push('/incomes')}
                aria-label="Open Income"
                className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-[26px] font-black text-[#0F766E] dark:text-teal-400 tracking-tight tabular-nums leading-tight">
                {hideBalance ? '•••••• MMK' : formatMMK(totalIncome)}
              </div>
              <DeltaPill delta={incomeDelta} goodWhenUp />
            </div>
          </div>

          {/* Expense */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex flex-col justify-between transition-colors hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Expense
              </span>
              <button
                type="button"
                onClick={() => router.push('/expenses')}
                aria-label="Open Expense"
                className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-[26px] font-black text-[#BE123C] dark:text-rose-400 tracking-tight tabular-nums leading-tight">
                {hideBalance ? '•••••• MMK' : formatMMK(totalExpense)}
              </div>
              <DeltaPill delta={expenseDelta} goodWhenUp={false} />
            </div>
          </div>

          {/* Total Savings */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex flex-col justify-between transition-colors hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Total savings
              </span>
              <button
                type="button"
                onClick={() => router.push('/savings')}
                aria-label="Open Goals"
                className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-[26px] font-black text-[#080E49] dark:text-white tracking-tight tabular-nums leading-tight">
                {hideBalance ? '•••••• MMK' : formatMMK(totalSavings)}
              </div>
              <DeltaPill delta={savingsDelta} goodWhenUp />
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 5. Expense Pace Card (+ Desktop Budget Donut beside it)           */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-stretch">
        {/* Left: Expense vs Budget Limit Timeline */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 sm:p-5 flex flex-col space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
                  Expense pace
                </h2>
                {budgetLimit > 0 ? (
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isOverBudget
                        ? 'bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-300'
                        : budgetUsedPct > 80
                        ? 'bg-amber-50 dark:bg-amber-950/60 text-[#B45309] dark:text-amber-300'
                        : 'bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA]'
                    }`}
                  >
                    {isOverBudget
                      ? `${limitCrossedDay ? `Limit hit Day ${limitCrossedDay} • ` : ''}Over by ${formatMMK(budgetOverrun)}`
                      : `${budgetUsedPct}% of ${formatMMK(budgetLimit)} limit`}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    No monthly budget limit set yet
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                {timelineMode === 'CUMULATIVE'
                  ? `Running total of ${currentMonthName} expenses against your budget limit`
                  : `Day-by-day spending rhythm in ${currentMonthName}`}
              </p>
            </div>

            {/* Cumulative | Daily Toggle */}
            <div className="inline-flex p-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]">
              <button
                type="button"
                onClick={() => setTimelineMode('CUMULATIVE')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  timelineMode === 'CUMULATIVE'
                    ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white'
                }`}
              >
                Cumulative
              </button>
              <button
                type="button"
                onClick={() => setTimelineMode('DAILY')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                  timelineMode === 'DAILY'
                    ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white'
                }`}
              >
                Daily
              </button>
            </div>
          </div>

          <div className="relative h-52 sm:h-64 min-h-[208px] sm:min-h-[240px] w-full">
            {chartLoading && dailySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Loading expense timeline...
              </div>
            ) : totalExpense === 0 && !chartLoading ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2">
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  No spending recorded in {currentMonthName} yet.
                </p>
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(true)}
                  className="inline-flex items-center space-x-1 px-3.5 py-1.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:border-[#080E49]/40 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log expense</span>
                </button>
              </div>
            ) : timelineMode === 'CUMULATIVE' ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={timelineData}
                  margin={{ top: 14, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="v2CumSpendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={lineStrokeColor} stopOpacity={0.22} />
                      <stop offset="90%" stopColor={lineStrokeColor} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E9F2" strokeOpacity={0.55} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={20}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                  />
                  <YAxis
                    domain={[0, yMax]}
                    tickFormatter={formatCompactAxis}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                  />
                  <Tooltip
                    content={
                      <TimelineTooltip
                        monthName={currentMonthName}
                        mode="CUMULATIVE"
                        budgetLimit={budgetLimit}
                      />
                    }
                    cursor={{ stroke: '#94A3B8', strokeWidth: 1, strokeDasharray: '3 3' }}
                  />
                  {budgetLimit > 0 && (
                    <ReferenceLine
                      y={budgetLimit}
                      stroke="#BE123C"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                      label={{
                        value: `Limit ${formatCompactAxis(budgetLimit)}`,
                        position: 'insideTopRight',
                        fill: '#BE123C',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="cumulativeExpense"
                    stroke={lineStrokeColor}
                    strokeWidth={2.5}
                    fill="url(#v2CumSpendGrad)"
                    connectNulls={false}
                    activeDot={{ r: 4.5, fill: lineStrokeColor, stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailySeries}
                  margin={{ top: 14, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E9F2" strokeOpacity={0.55} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={16}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                  />
                  <YAxis
                    domain={[0, yMax]}
                    tickFormatter={formatCompactAxis}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                  />
                  <Tooltip
                    content={
                      <TimelineTooltip
                        monthName={currentMonthName}
                        mode="DAILY"
                        budgetLimit={budgetLimit}
                      />
                    }
                  />
                  {dailySafeLimit > 0 && (
                    <ReferenceLine
                      y={dailySafeLimit}
                      stroke="#B45309"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                      label={{
                        value: `Safe ${formatCompactAxis(dailySafeLimit)}/d`,
                        position: 'insideTopRight',
                        fill: '#B45309',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                  )}
                  <Bar
                    dataKey="expense"
                    fill="#3B49DF"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Desktop-Only Right: Switchable Budget / Expense Breakdown Segmented Donut Card */}
        <div className="hidden lg:flex lg:col-span-5">
          <SegmentedDonutCard
            title={donutMode === 'BUDGET' ? 'Budget' : 'Expense breakdown'}
            subtitle={
              donutMode === 'BUDGET'
                ? hasPlannedBudget
                  ? `Planned limits for ${currentMonthName}`
                  : `No planned limits for ${currentMonthName}`
                : `Spending share in ${currentMonthName}`
            }
            items={budgetDonutItems}
            centerLabel={donutMode === 'BUDGET' ? 'Total for month' : 'Total spent'}
            totalOverride={donutMode === 'BUDGET' ? budgetLimit : totalExpense}
            onActionClick={() => router.push(donutMode === 'BUDGET' ? '/budgets' : '/expenses')}
            actionLabel={donutMode === 'BUDGET' ? 'Open Budget' : 'Open Expense'}
            emptyText={
              donutMode === 'BUDGET'
                ? `No budget set for ${currentMonthName} yet.`
                : `No expenses recorded in ${currentMonthName} yet.`
            }
            headerExtra={
              <div className="inline-flex p-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]">
                <button
                  type="button"
                  onClick={() => handleDonutModeChange('BUDGET')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    donutMode === 'BUDGET'
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white'
                  }`}
                >
                  Budget
                </button>
                <button
                  type="button"
                  onClick={() => handleDonutModeChange('EXPENSE')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                    donutMode === 'EXPENSE'
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#080E49] dark:hover:text-white'
                  }`}
                >
                  Expense
                </button>
              </div>
            }
            className="w-full"
            heightClass="h-48 sm:h-52"
          />
        </div>
      </div>

      {/* ================================================================= */}
      {/* 6. MOBILE-ONLY: Combined Budget and Saving Goals Card             */}
      {/* ================================================================= */}
      <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 sm:p-5 space-y-4">
        {/* Budget / Expense Section */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
                {donutMode === 'BUDGET' ? 'Budget' : 'Expense breakdown'}
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                {donutMode === 'BUDGET'
                  ? hasPlannedBudget
                    ? `Planned limits for ${currentMonthName}`
                    : `No planned limits for ${currentMonthName}`
                  : `Spending share in ${currentMonthName}`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="inline-flex p-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242]">
                <button
                  type="button"
                  onClick={() => handleDonutModeChange('BUDGET')}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                    donutMode === 'BUDGET'
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Budget
                </button>
                <button
                  type="button"
                  onClick={() => handleDonutModeChange('EXPENSE')}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                    donutMode === 'EXPENSE'
                      ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Expense
                </button>
              </div>
              <button
                type="button"
                onClick={() => router.push(donutMode === 'BUDGET' ? '/budgets' : '/expenses')}
                aria-label={donutMode === 'BUDGET' ? 'Open Budget' : 'Open Expense'}
                className="w-8 h-8 flex-shrink-0 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_128px] gap-3 items-center">
            {/* Compact Interactive Legend */}
            <div className="space-y-1.5 min-w-0">
              {mobileDonutData.items.length > 0 ? (
                <>
                  <div
                    className={`space-y-1.5 ${
                      showAllMobileBudget ? 'max-h-[118px] overflow-y-auto pr-1' : ''
                    }`}
                  >
                    {visibleMobileBudgetItems.map((item) => {
                      const pct =
                        mobileDonutData.total > 0
                          ? Math.round((item.value / mobileDonutData.total) * 100)
                          : 0;
                      const isSelected = activeBudgetSliceId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setActiveBudgetSliceId((prev) => (prev === item.id ? null : item.id))
                          }
                          style={{ WebkitTapHighlightColor: 'transparent' }}
                          className={`w-full flex items-center justify-between gap-2 min-w-0 px-2 py-1 rounded-xl text-left transition-colors touch-manipulation ${
                            isSelected
                              ? 'bg-[#F3F4FF] dark:bg-[#141936]'
                              : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                          }`}
                        >
                          <span className="flex items-center space-x-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: item.normalizedColor }}
                            />
                            <span
                              className={`text-xs truncate ${
                                isSelected
                                  ? 'font-bold text-[#080E49] dark:text-white'
                                  : 'font-medium text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {item.name}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums flex-shrink-0">
                            {pct}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {hiddenMobileBudgetCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllMobileBudget((prev) => !prev)}
                      className="text-[11px] font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-2 pt-0.5 hover:underline touch-manipulation"
                    >
                      {showAllMobileBudget ? 'Show less' : `+${hiddenMobileBudgetCount} more`}
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  {donutMode === 'BUDGET'
                    ? `No budget set for ${currentMonthName} yet.`
                    : `No expenses recorded in ${currentMonthName} yet.`}
                </p>
              )}
            </div>

            {/* Pill-Rounded Interactive Donut Ring */}
            <SegmentedDonutRing
              items={mobileDonutData.items}
              centerLabel={donutMode === 'BUDGET' ? 'Total' : 'Spent'}
              totalOverride={donutMode === 'BUDGET' ? budgetLimit : totalExpense}
              sizeClass="h-32 w-32 ml-auto"
              activeId={activeBudgetSliceId}
              onActiveChange={(nextId) => setActiveBudgetSliceId(nextId)}
              showHoverTooltip={false}
            />
          </div>

          {/* Mobile Tap-to-Reveal Exact MMK Readout */}
          {activeMobileBudgetItem && (
            <button
              type="button"
              onClick={() => setActiveBudgetSliceId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-bold text-[#080E49] dark:text-white tabular-nums max-w-full"
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: activeMobileBudgetItem.normalizedColor }}
              />
              <span className="truncate">{activeMobileBudgetItem.name}</span>
              <span className="text-slate-400">·</span>
              <span className="whitespace-nowrap">{formatMMK(activeMobileBudgetItem.value)}</span>
              {mobileDonutData.total > 0 && (
                <span className="text-slate-400 font-semibold">
                  ({Math.round((activeMobileBudgetItem.value / mobileDonutData.total) * 100)}%)
                </span>
              )}
            </button>
          )}
        </div>

        {/* Hairline Divider */}
        <div className="border-t border-[#E7E9F2] dark:border-[#1C2242]" />

        {/* Saving Goals Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
              Saving goals
            </h2>
            <button
              type="button"
              onClick={() => router.push('/savings')}
              aria-label="Open Goals"
              className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          {goals.length > 0 ? (
            <div className="space-y-3.5">
              {goals.map((goal) => {
                const pct =
                  goal.progressPercent !== null
                    ? Math.min(goal.progressPercent, 100)
                    : 0;
                const barColor = normalizeLegacyColor(goal.color, '#3B49DF');
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => router.push('/savings')}
                    className="w-full text-left space-y-1.5 group active:opacity-80 transition-opacity"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#080E49] dark:text-slate-100 truncate">
                        {goal.name}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                        {goal.targetAmount ? (
                          <>
                            <span className="font-bold text-[#080E49] dark:text-slate-200 mr-1">
                              {pct}%
                            </span>
                            {formatMMK(goal.targetAmount)}
                          </>
                        ) : (
                          formatMMK(goal.totalSaved)
                        )}
                      </span>
                    </div>

                    {goal.targetAmount ? (
                      <div
                        className="grid w-full grid-cols-[repeat(28,minmax(0,1fr))] gap-[3px]"
                        role="progressbar"
                        aria-valuenow={Math.round(pct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${goal.name}: ${pct}%`}
                      >
                        {Array.from({ length: 28 }).map((_, idx) => {
                          const filled = idx < Math.round((pct / 100) * 28);
                          return (
                            <span
                              key={idx}
                              className={`h-2.5 rounded-full transition-colors duration-300 ${
                                filled ? '' : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                              }`}
                              style={filled ? { backgroundColor: barColor } : undefined}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        Saved: {formatMMK(goal.totalSaved)} (Open target)
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-5 text-center text-slate-400 dark:text-slate-500 space-y-1.5">
              <Target className="w-6 h-6 stroke-1" />
              <p className="text-xs">No savings goals yet.</p>
              <button
                type="button"
                onClick={() => router.push('/savings')}
                className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline"
              >
                Create your first goal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 7. Recent Transactions (+ Desktop Saving Goals beside it)         */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-stretch">
        {/* Left: Recent Transactions */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-4 sm:p-5 flex flex-col space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
              Recent transactions
            </h2>
            <button
              type="button"
              onClick={() => router.push('/expenses')}
              className="inline-flex items-center space-x-1 px-3 py-1 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-xs font-semibold text-[#080E49] dark:text-slate-200 transition-colors"
            >
              <span>See all</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length > 0 ? (
            <>
              {/* Desktop Minimal Table (Unchanged V1) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 rounded-l-xl">Date</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Wallet</th>
                      <th className="py-2.5 px-3 rounded-r-xl">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E9F2]/70 dark:divide-[#1C2242]/70 text-xs">
                    {recentTransactions.map((tx) => {
                      const isIncome = tx.type === 'INCOME';
                      const isTransfer = tx.type === 'TRANSFER';
                      const catColor = normalizeLegacyColor(tx.category?.color, '#475569');
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => router.push(getTransactionRoute(tx.type))}
                          className="hover:bg-[#F6F7FB]/80 dark:hover:bg-[#141936]/60 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {formatDateTime(tx.date)}
                          </td>
                          <td
                            className={`py-3 px-3 font-bold whitespace-nowrap tabular-nums ${
                              isTransfer
                                ? 'text-[#27348B] dark:text-[#8D9AFA]'
                                : isIncome
                                ? 'text-[#0F766E] dark:text-teal-400'
                                : 'text-[#080E49] dark:text-slate-100'
                            }`}
                          >
                            {isTransfer ? '' : isIncome ? '+' : '-'}
                            {formatMMK(tx.amount)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center space-x-2 min-w-0">
                              <WalletLogo
                                name={tx.account?.name}
                                type={tx.account?.type}
                                icon={tx.account?.icon}
                                color={tx.account?.color}
                                size="xs"
                              />
                              <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[140px]">
                                {isTransfer
                                  ? `${tx.account?.name} → ${tx.toAccount?.name || 'Wallet'}`
                                  : tx.account?.name || 'Wallet'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {isTransfer ? (
                              <span className="text-slate-500 dark:text-slate-400 font-medium">
                                {TRANSFER_TAG_LABELS[tx.transferTag] || 'Transfer'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1.5 font-medium text-slate-700 dark:text-slate-200">
                                <span
                                  className="w-2 h-2 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: isIncome ? '#0F766E' : catColor }}
                                />
                                <span className="truncate max-w-[120px]">
                                  {tx.category?.name || (isIncome ? 'Income' : 'Expense')}
                                </span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact Tappable List (opens relevant page) */}
              <div className="sm:hidden divide-y divide-[#E7E9F2]/70 dark:divide-[#1C2242]/70">
                {recentTransactions.map((tx) => {
                  const isIncome = tx.type === 'INCOME';
                  const isTransfer = tx.type === 'TRANSFER';
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => router.push(getTransactionRoute(tx.type))}
                      className="w-full text-left py-2.5 px-2 -mx-2 rounded-2xl flex items-center justify-between gap-2.5 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <WalletLogo
                          name={tx.account?.name}
                          type={tx.account?.type}
                          icon={tx.account?.icon}
                          color={tx.account?.color}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 truncate">
                            {isTransfer
                              ? `${tx.account?.name} → ${tx.toAccount?.name || 'Wallet'}`
                              : tx.category?.name || (isIncome ? 'Income' : 'Expense')}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            {isTransfer
                              ? TRANSFER_TAG_LABELS[tx.transferTag] || 'Transfer'
                              : tx.account?.name}{' '}
                            • {formatDateTime(tx.date)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span
                          className={`text-xs font-bold whitespace-nowrap tabular-nums ${
                            isTransfer
                              ? 'text-[#27348B] dark:text-[#8D9AFA]'
                              : isIncome
                              ? 'text-[#0F766E] dark:text-teal-400'
                              : 'text-[#080E49] dark:text-slate-100'
                          }`}
                        >
                          {isTransfer ? '' : isIncome ? '+' : '-'}
                          {formatMMK(tx.amount)}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-slate-400 dark:text-slate-500 space-y-2.5">
              <Receipt className="w-7 h-7 stroke-1" />
              <p className="text-xs">No transactions in {currentMonthName} yet.</p>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(true)}
                className="inline-flex items-center space-x-1 px-3.5 py-1.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:border-[#080E49]/40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add first expense</span>
              </button>
            </div>
          )}
        </div>

        {/* Desktop-Only Right: Saving Goals Compact Card */}
        <div className="hidden lg:flex lg:col-span-5 bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
              Saving goals
            </h2>
            <button
              type="button"
              onClick={() => router.push('/savings')}
              aria-label="Open Goals"
              className="w-8 h-8 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-300 flex items-center justify-center transition-colors"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          {goals.length > 0 ? (
            <div className="space-y-4 flex-1">
              {goals.map((goal) => {
                const pct =
                  goal.progressPercent !== null
                    ? Math.min(goal.progressPercent, 100)
                    : 0;
                const barColor = normalizeLegacyColor(goal.color, '#3B49DF');
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => router.push('/savings')}
                    className="w-full text-left space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#080E49] dark:text-slate-100 group-hover:text-[#3B49DF] dark:group-hover:text-[#8D9AFA] transition-colors truncate">
                        {goal.name}
                      </span>
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                        {goal.targetAmount ? (
                          <>
                            <span className="font-bold text-[#080E49] dark:text-slate-200 mr-1.5">{pct}%</span>
                            {formatMMK(goal.targetAmount)}
                          </>
                        ) : (
                          formatMMK(goal.totalSaved)
                        )}
                      </span>
                    </div>

                    {goal.targetAmount ? (
                      <div
                        className="grid w-full grid-cols-[repeat(40,minmax(0,1fr))] gap-[3px]"
                        role="progressbar"
                        aria-valuenow={Math.round(pct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${goal.name}: ${pct}%`}
                      >
                        {Array.from({ length: 40 }).map((_, idx) => {
                          const filled = idx < Math.round((pct / 100) * 40);
                          return (
                            <span
                              key={idx}
                              className={`h-3 rounded-full transition-colors duration-300 ${
                                filled ? '' : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                              }`}
                              style={filled ? { backgroundColor: barColor } : undefined}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        Saved: {formatMMK(goal.totalSaved)} (Open target)
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-slate-400 dark:text-slate-500 space-y-2">
              <Target className="w-7 h-7 stroke-1" />
              <p className="text-xs">No savings goals yet.</p>
              <button
                type="button"
                onClick={() => router.push('/savings')}
                className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline"
              >
                Create your first goal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Preserved Modals */}
      <AddExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSuccess={handleMutationSuccess}
      />

      <AddIncomeModal
        isOpen={isIncomeModalOpen}
        onClose={() => setIsIncomeModalOpen(false)}
        onSuccess={handleMutationSuccess}
      />

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={handleMutationSuccess}
      />
    </div>
  );
}
