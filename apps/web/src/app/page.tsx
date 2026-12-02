'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  PieChart as PieChartIcon,
  ChevronRight,
  Clock,
  Download,
  ArrowLeftRight,
  ShieldAlert,
  PiggyBank,
  Landmark,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinancialContext';
import { formatMMK, MONTHS, formatDateTime } from '../lib/utils';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { AddIncomeModal } from '../components/AddIncomeModal';
import { TransferModal } from '../components/TransferModal';
import { MonthlySummaryModal } from '../components/MonthlySummaryModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { getWalletVisual } from '../components/WalletBadge';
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
}

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatCompactAxis(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(val);
}

const SpendingSparkTooltip = ({
  active,
  payload,
  monthName,
}: {
  active?: boolean;
  payload?: any[];
  monthName: string;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as DailySpendPoint | undefined;
  if (!point) return null;

  return (
    <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-100 dark:border-slate-700 rounded-xl shadow-xl px-3 py-2 text-xs space-y-0.5">
      <div className="font-bold text-slate-900 dark:text-slate-100">
        {monthName} {point.day}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-slate-500 dark:text-slate-400">Spending:</span>
        <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
          {formatMMK(point.expense)}
        </span>
      </div>
      <div className="text-[10px] text-slate-400 dark:text-slate-500">
        {point.txCount} {point.txCount === 1 ? 'transaction' : 'transactions'}
      </div>
    </div>
  );
};

const BARCODE_SEGMENTS = 28;

export default function HomePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { month, year, insights, accounts, loading, refreshData } = useFinance();

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [dailySeries, setDailySeries] = useState<DailySpendPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const [greeting, setGreeting] = useState(() => getGreetingForHour(new Date().getHours()));

  useEffect(() => {
    const updateGreeting = () => setGreeting(getGreetingForHour(new Date().getHours()));
    updateGreeting();
    const timer = setInterval(updateGreeting, 60_000);
    return () => clearInterval(timer);
  }, []);

  const loadRecent = useCallback(() => {
    if (!user) return;
    api
      .get(`/transactions?month=${month}&year=${year}`)
      .then((res) => setRecentTransactions(res.data.slice(0, 5)))
      .catch((err) => console.error('Failed to load recent transactions:', err));
  }, [user, month, year]);

  const loadSpendingChart = useCallback(() => {
    if (!user) return;
    setChartLoading(true);
    api
      .get(`/insights/stats/month?month=${month}&year=${year}`)
      .then((res) => setDailySeries(res.data?.dailySeries || []))
      .catch((err) => console.error('Failed to load spending chart:', err))
      .finally(() => setChartLoading(false));
  }, [user, month, year]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    loadRecent();
    loadSpendingChart();
  }, [loadRecent, loadSpendingChart]);

  const spendingSummary = useMemo(() => {
    const activeDays = dailySeries.filter((d) => d.expense > 0);
    const peak = activeDays.reduce<DailySpendPoint | null>(
      (max, item) => (!max || item.expense > max.expense ? item : max),
      null
    );
    return {
      activeDaysCount: activeDays.length,
      peakDay: peak,
    };
  }, [dailySeries]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading your home overview..." theme="sky" />
      </div>
    );
  }

  if (loading && !insights) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Preparing financial summary..." theme="sky" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const dailyLeftBalance = insights?.coachMetrics?.dailySpendingBalance ?? 0;
  const totalExpense = insights?.actualInsight.totalExpense ?? 0;
  const totalIncome = insights?.actualInsight.totalIncome ?? 0;
  const budgetLimit = insights?.expectedInsight.totalExpense ?? 0;
  const budgetUsedPct = budgetLimit > 0 ? Math.min(Math.round((totalExpense / budgetLimit) * 100), 100) : 0;
  const totalSavings = insights?.coachMetrics?.totalEarmarkedSavings ?? 0;
  const savedThisMonth = insights?.coachMetrics?.totalSavedThisMonth ?? 0;
  const reserveBalance = insights?.coachMetrics?.reserveBalance ?? 0;
  const reserveDraws = insights?.coachMetrics?.totalReserveDraws ?? 0;
  const budgetOverrun = insights?.coachMetrics?.budgetOverrun ?? 0;
  const netCashflow = insights?.actualInsight.net ?? 0;

  const handleMutationSuccess = () => {
    refreshData();
    loadRecent();
    loadSpendingChart();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Atmospheric Sky-Blue Hero Section (Inspired by Reference Design) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-sky-500 to-blue-600 dark:from-sky-950 dark:via-slate-900 dark:to-blue-950 p-4 sm:p-6 shadow-xl shadow-sky-500/15 dark:shadow-black/40 border border-sky-400/30 dark:border-sky-800/50">
        {/* Subtle atmospheric sky highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/15 dark:bg-sky-400/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-cyan-300/20 dark:bg-blue-500/10 blur-3xl"
        />

        <div className="relative z-10 space-y-5">
          {/* Top Bar: Time-Based Greeting + User Name + Organized Quick Actions Dock */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 dark:bg-sky-500/20 text-white border border-white/25 dark:border-sky-400/30 backdrop-blur-sm">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  <span>{currentMonthName} {year}</span>
                </span>
                <span className="text-xs text-sky-100/90 font-medium">
                  Net Worth across all wallets
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                {greeting}, {user.name}
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/90 mt-0.5">
                Here&apos;s your financial overview and spending rhythm for {currentMonthName}.
              </p>
            </div>

            {/* Organized Quick Actions Dock (Mobile: Add Expense + Add Income only; Desktop: Full Dock) */}
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-white/60 dark:border-slate-800 rounded-2xl p-1.5 shadow-lg shadow-sky-900/10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
              <button
                onClick={() => setIsExpenseModalOpen(true)}
                className="py-2.5 sm:py-2 px-3.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 flex-shrink-0" />
                <span>Add Expense</span>
              </button>

              <button
                onClick={() => setIsIncomeModalOpen(true)}
                className="py-2.5 sm:py-2 px-3.5 bg-sky-50 dark:bg-sky-950/70 hover:bg-sky-100 dark:hover:bg-sky-900/70 text-sky-700 dark:text-sky-300 font-semibold rounded-xl text-xs sm:text-sm transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 flex-shrink-0" />
                <span>Add Income</span>
              </button>

              <button
                onClick={() => setIsTransferModalOpen(true)}
                title="Move money between wallets"
                className="hidden sm:flex py-2 px-3.5 bg-blue-50 dark:bg-blue-950/70 hover:bg-blue-100 dark:hover:bg-blue-900/70 text-blue-700 dark:text-blue-300 font-semibold rounded-xl text-xs sm:text-sm transition-all items-center justify-center space-x-1.5 whitespace-nowrap"
              >
                <ArrowLeftRight className="w-4 h-4 flex-shrink-0" />
                <span>Move Money</span>
              </button>

              <div className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

              <button
                onClick={() => router.push('/stats')}
                title="Open Monthly & Yearly Stats"
                className="hidden sm:flex py-2 px-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold rounded-xl text-xs transition-all items-center space-x-1.5 whitespace-nowrap"
              >
                <BarChart3 className="w-4 h-4 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                <span>Stats</span>
              </button>

              <button
                onClick={() => setIsSummaryModalOpen(true)}
                title="Download Monthly Summary PDF"
                className="hidden sm:flex py-2 px-3 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold rounded-xl text-xs transition-all items-center space-x-1.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4 flex-shrink-0" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          {/* Hero Grid: Left Quick-Look Balance & Spending Graphics Card + Right 3 Core Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Reference-Inspired Balance + Spending Graphics Card */}
            <div className="lg:col-span-7 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 border border-white/80 dark:border-slate-800 shadow-xl shadow-sky-900/10 flex flex-col justify-between space-y-4">
              {/* Total Balance & Trend Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>Total Balance</span>
                    <InfoTooltip content="Includes Daily Spending (Cash/KPay), Main Bank reserve, and Saved Goal money." />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                      {formatMMK(insights?.totalWalletBalance || 0)}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        netCashflow >= 0
                          ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70'
                          : 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/70'
                      }`}
                    >
                      {netCashflow >= 0 ? '+' : ''}
                      {formatMMK(netCashflow)} net
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {budgetLimit > 0 && (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
                        totalExpense > budgetLimit
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                          : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {budgetUsedPct}% budget used
                    </span>
                  )}
                  <button
                    onClick={() => router.push('/stats')}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-950/60 hover:text-sky-700 dark:hover:text-sky-300 transition-colors flex items-center space-x-1"
                  >
                    <span>Full Stats</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Quick-Look Spending Graphics Chart */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Spending
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {spendingSummary.peakDay
                      ? `Peak: ${currentMonthName.slice(0, 3)} ${spendingSummary.peakDay.day} (${formatMMK(spendingSummary.peakDay.expense)})`
                      : `Daily rhythm in ${currentMonthName}`}
                  </span>
                </div>

                <div className="h-36 sm:h-44 w-full rounded-2xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80 px-2 pt-3 pb-1">
                  {chartLoading && dailySeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Loading spending curve...
                    </div>
                  ) : totalExpense > 0 && dailySeries.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={dailySeries}
                        margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="homeSpendGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#e11d48" stopOpacity={0.28} />
                            <stop offset="75%" stopColor="#f43f5e" stopOpacity={0.07} />
                            <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e2e8f0"
                          strokeOpacity={0.55}
                        />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                          interval="preserveStartEnd"
                          minTickGap={18}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={formatCompactAxis}
                          tick={{ fontSize: 10, fill: '#94a3b8' }}
                        />
                        <Tooltip
                          content={<SpendingSparkTooltip monthName={currentMonthName} />}
                          cursor={{ stroke: '#0ea5e9', strokeWidth: 1, strokeDasharray: '3 3' }}
                        />
                        <Area
                          type="monotone"
                          dataKey="expense"
                          stroke="#e11d48"
                          strokeWidth={2.25}
                          fill="url(#homeSpendGrad)"
                          activeDot={{ r: 4, fill: '#e11d48', stroke: '#ffffff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center px-4">
                      <TrendingDown className="w-5 h-5 text-sky-500/70 mb-1" />
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        No spending recorded yet for {currentMonthName}.
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        Your daily spending curve will appear here automatically.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Twin Income / Expense Quick Cards (Inspired by Reference) */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => router.push('/incomes')}
                  className="group text-left p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 hover:bg-sky-50/80 dark:hover:bg-sky-950/40 border border-slate-100 dark:border-slate-800 hover:border-sky-200 dark:hover:border-sky-800/60 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="w-7 h-7 rounded-xl bg-cyan-100/80 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
                        <TrendingUp className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Income
                      </span>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors" />
                  </div>
                  <div className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums truncate">
                    {formatMMK(totalIncome)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => router.push('/expenses')}
                  className="group text-left p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 border border-slate-100 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/50 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="w-7 h-7 rounded-xl bg-rose-100/80 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                        <TrendingDown className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Expense
                      </span>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" />
                  </div>
                  <div className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums truncate">
                    {formatMMK(totalExpense)}
                  </div>
                </button>
              </div>
            </div>

            {/* Right Column: Preserved 3-Metric Strip (Daily Left Balance, Total Expense, Total Savings) */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5">
              {/* 1. Daily Left Balance */}
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-sky-900/10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Daily Left Balance
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <Wallet className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                    {formatMMK(dailyLeftBalance)}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Ready in Daily Wallets • Bank backup: {formatMMK(reserveBalance)}
                  </p>
                </div>
              </div>

              {/* 2. Total Expense */}
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-sky-900/10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Expense ({currentMonthName})
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <TrendingDown className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight tabular-nums">
                      {formatMMK(totalExpense)}
                    </span>
                    {budgetLimit > 0 && (
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {budgetUsedPct}% of {formatMMK(budgetLimit)}
                      </span>
                    )}
                  </div>
                  {budgetLimit > 0 ? (
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          totalExpense > budgetLimit ? 'bg-rose-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${budgetUsedPct}%` }}
                      />
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Income this month:{' '}
                      <span className="font-semibold text-cyan-700 dark:text-cyan-400 tabular-nums">
                        {formatMMK(totalIncome)}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* 3. Total Savings */}
              <div
                onClick={() => router.push('/savings')}
                className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-sky-900/10 hover:border-sky-300 dark:hover:border-sky-600 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Savings
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <PiggyBank className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-2.5">
                  <div className="text-xl sm:text-2xl font-black text-sky-600 dark:text-sky-400 tracking-tight tabular-nums">
                    {formatMMK(totalSavings)}
                  </div>
                  <p className="text-xs text-sky-700/85 dark:text-sky-300/85 mt-1 font-medium">
                    +{formatMMK(savedThisMonth)} added in {currentMonthName} • Tap to manage →
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Money Overview & Bank Top-Ups (Preserved 100%) */}
      {insights?.coachMetrics && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Money Overview &amp; Bank Top-Ups
              </h2>
            </div>
            <div className="flex items-center space-x-3 text-xs font-semibold">
              <button
                onClick={() => router.push('/budgets')}
                className="text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 transition-colors"
              >
                Budgets
              </button>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="text-sky-600 dark:text-sky-400 hover:underline flex items-center space-x-1"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Move Money</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Actual Income
              </div>
              <div className="text-base sm:text-lg font-black text-cyan-700 dark:text-cyan-400 mt-0.5 tabular-nums">
                {formatMMK(totalIncome)}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                Expected: {formatMMK(insights.expectedInsight.totalIncome)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Monthly Leftover
              </div>
              <div
                className={`text-base sm:text-lg font-black mt-0.5 tabular-nums ${
                  insights.actualInsight.net >= 0
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatMMK(insights.actualInsight.net)}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                Income minus Expense
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Main Bank
              </div>
              <div className="text-base sm:text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                {formatMMK(reserveBalance)}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                Bank balance kept aside
              </div>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                reserveDraws > 0 || budgetOverrun > 0
                  ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/50'
                  : 'bg-slate-50/90 dark:bg-slate-800/60 border-slate-100 dark:border-slate-800/80'
              }`}
            >
              <div
                className={`text-[11px] font-semibold uppercase tracking-wider flex items-center space-x-1 ${
                  reserveDraws > 0 || budgetOverrun > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Taken From Bank</span>
              </div>
              <div
                className={`text-base sm:text-lg font-black mt-0.5 tabular-nums ${
                  reserveDraws > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatMMK(reserveDraws)}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {budgetOverrun > 0 ? `Over budget by ${formatMMK(budgetOverrun)}` : 'Extra bank top-ups'}
              </div>
            </div>
          </div>

          {insights.coachMetrics.reserveDrawItems && insights.coachMetrics.reserveDrawItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                Bank Draws ({currentMonthName}):
              </span>
              {insights.coachMetrics.reserveDrawItems.slice(0, 4).map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  <span>{item.fromAccountName} → {item.toAccountName}:</span>
                  <span className="text-amber-700 dark:text-amber-300 font-bold">{formatMMK(item.amount)}</span>
                  <span className="text-slate-400">({formatDateTime(item.date)})</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Two Column Section: Spending Overview (Top Expense Categories) & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Expense Categories (Reference-Inspired Segmented Barcode Progress) */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <PieChartIcon className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Top Expense Categories
              </h3>
            </div>
            <button
              onClick={() => router.push('/budgets')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              View Budgets
            </button>
          </div>

          {insights?.categoryBreakdown && insights.categoryBreakdown.length > 0 ? (
            <div className="space-y-3">
              {insights.categoryBreakdown.slice(0, 5).map((item) => {
                const totalExp = insights.actualInsight.totalExpense || 1;
                const pct = Math.min(Math.round((item.amount / totalExp) * 100), 100);
                const color = item.color || '#0ea5e9';
                const filledSegments = Math.max(
                  pct > 0 ? 1 : 0,
                  Math.round((pct / 100) * BARCODE_SEGMENTS)
                );
                return (
                  <div
                    key={item.categoryId}
                    className="p-3 rounded-xl bg-slate-50/75 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/70 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: `${color}1A` }}
                        >
                          <CategoryIcon icon={item.icon} color={color} className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-slate-800 dark:text-slate-200 truncate font-bold">
                          {item.categoryName}
                        </span>
                      </div>
                      <span className="text-slate-700 dark:text-slate-300 whitespace-nowrap ml-2 tabular-nums">
                        {formatMMK(item.amount)}{' '}
                        <span className="text-slate-400 dark:text-slate-500 font-bold">({pct}%)</span>
                      </span>
                    </div>

                    {/* Reference-inspired Segmented Barcode Progress Track */}
                    <div
                      className="grid gap-[2px] h-2.5 items-stretch"
                      style={{ gridTemplateColumns: `repeat(${BARCODE_SEGMENTS}, minmax(0, 1fr))` }}
                      aria-label={`${item.categoryName}: ${pct}%`}
                    >
                      {Array.from({ length: BARCODE_SEGMENTS }).map((_, idx) => {
                        const isFilled = idx < filledSegments;
                        return (
                          <span
                            key={idx}
                            className={`rounded-[2px] transition-opacity duration-300 ${
                              isFilled ? '' : 'bg-slate-200/80 dark:bg-slate-700/60'
                            }`}
                            style={isFilled ? { backgroundColor: color } : undefined}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-10 space-y-2 text-slate-400 dark:text-slate-500">
              <Receipt className="w-8 h-8 mx-auto stroke-1" />
              <p className="text-xs">No expenses recorded for {currentMonthName} yet.</p>
            </div>
          )}
        </div>

        {/* Recent Transactions (Preserved 100%) */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Recent Transactions
              </h3>
            </div>
            <button
              onClick={() => router.push('/expenses')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              View All
            </button>
          </div>

          {recentTransactions.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => {
                const isIncome = tx.type === 'INCOME';
                const isTransfer = tx.type === 'TRANSFER';
                return (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          isTransfer
                            ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                            : isIncome
                            ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400'
                            : tx.category?.color
                            ? ''
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                        }`}
                        style={
                          !isTransfer && !isIncome && tx.category?.color
                            ? { backgroundColor: `${tx.category.color}1A`, color: tx.category.color }
                            : undefined
                        }
                      >
                        {isTransfer ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : isIncome ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : tx.category?.icon ? (
                          <CategoryIcon icon={tx.category.icon} color={tx.category.color} className="w-4 h-4" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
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

                    <div
                      className={`text-xs sm:text-sm font-bold whitespace-nowrap tabular-nums ${
                        isTransfer
                          ? 'text-sky-600 dark:text-sky-400'
                          : isIncome
                          ? 'text-cyan-700 dark:text-cyan-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isTransfer ? '' : isIncome ? '+' : '-'}
                      {formatMMK(tx.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-10 space-y-2 text-slate-400 dark:text-slate-500">
              <Receipt className="w-8 h-8 mx-auto stroke-1" />
              <p className="text-xs">No transactions found for {currentMonthName}.</p>
            </div>
          )}
        </div>
      </div>

      {/* Your Wallets (Preserved 100%) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Wallet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Your Wallets
            </h2>
          </div>
          <button
            onClick={() => router.push('/wallets')}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center space-x-1"
          >
            <span>Manage Wallets</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {accounts.map((acc) => {
            const { Icon: WalletIcon, color } = getWalletVisual(acc.type, acc.color, acc.icon);
            const roleBadge =
              acc.role === 'RESERVE'
                ? 'Main Bank'
                : acc.role === 'SAVINGS_HOLDING'
                ? 'For Savings'
                : 'Daily Use';

            return (
              <div
                key={acc.id}
                onClick={() => router.push('/wallets')}
                className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-sky-200 dark:hover:border-sky-800/70 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${color}1A`, color }}
                  >
                    <WalletIcon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {roleBadge}
                  </span>
                </div>

                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{acc.name}</div>
                <div className="text-xl font-black mt-0.5 tabular-nums" style={{ color }}>
                  {formatMMK(acc.balance)}
                </div>

                {((acc.earmarkedSavings || 0) > 0 || acc.budgetLimit) && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    {(acc.earmarkedSavings || 0) > 0 && (
                      <div className="flex justify-between">
                        <span>In Savings:</span>
                        <span className="font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {formatMMK(acc.earmarkedSavings || 0)}
                        </span>
                      </div>
                    )}
                    {acc.budgetLimit && (
                      <div className="flex justify-between">
                        <span>Monthly Limit:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {formatMMK(acc.budgetLimit)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modals */}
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

      <MonthlySummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        month={month}
        year={year}
      />
    </div>
  );
}
