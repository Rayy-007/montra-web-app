'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  PiggyBank,
  RotateCw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { CategoryIcon } from '../../components/CategoryIcon';
import { WalletLogo } from '../../components/WalletLogo';
import { MonthlySummaryModal } from '../../components/MonthlySummaryModal';
import { SegmentedDonutRing } from '../../components/SegmentedDonutCard';
import { normalizeLegacyColor } from '../../lib/colorPalette';
import api from '../../lib/api';

type ViewMode = 'MONTH' | 'YEAR';

interface MonthStatsResponse {
  month: number;
  year: number;
  summary: {
    totalIncome: number;
    totalExpense: number;
    net: number;
    totalPlannedBudget: number;
    totalSaved: number;
    totalReserveDraws: number;
    savingsRate: number;
    avgDailySpend: number;
    activeDaysCount: number;
    highestSpendDay: { day: number; date: string; amount: number } | null;
  };
  dailySeries: Array<{
    day: number;
    label: string;
    date: string;
    income: number;
    expense: number;
    txCount: number;
  }>;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    color: string;
    icon: string | null;
    amount: number;
    plannedAmount: number;
    percentage: number;
    isOverBudget: boolean;
  }>;
  walletUsage: Array<{
    accountId: string;
    name: string;
    type: string;
    color: string | null;
    icon: string | null;
    expenseTotal: number;
    txCount: number;
    percentage: number;
  }>;
}

interface YearStatsResponse {
  year: number;
  summary: {
    year: number;
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    totalSaved: number;
    totalReserveDraws: number;
    savingsRate: number;
    avgMonthlyExpense: number;
    activeMonthsCount: number;
    highestSpendMonth: { month: number; label: string; amount: number } | null;
    highestIncomeMonth: { month: number; label: string; amount: number } | null;
  };
  monthlySeries: Array<{
    month: number;
    label: string;
    income: number;
    expense: number;
    net: number;
    saved: number;
    reserveDraws: number;
    plannedBudget: number;
  }>;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    color: string;
    icon: string | null;
    amount: number;
    percentage: number;
  }>;
  walletUsage: Array<{
    accountId: string;
    name: string;
    type: string;
    color: string | null;
    icon: string | null;
    expenseTotal: number;
    txCount: number;
    percentage: number;
  }>;
}

function formatCompactAxis(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(val);
}

const ChartTooltipCard = ({
  active,
  payload,
  label,
  titlePrefix = '',
}: {
  active?: boolean;
  payload?: any[];
  label?: string | number;
  titlePrefix?: string;
}) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      {label !== undefined && (
        <div className="font-bold text-[#080E49] dark:text-slate-100 pb-0.5 border-b border-[#E7E9F2] dark:border-[#1C2242]">
          {titlePrefix}
          {label}
        </div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="flex items-center space-x-1.5 text-slate-600 dark:text-slate-300">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color || entry.fill || '#080E49' }}
            />
            <span>{entry.name}:</span>
          </span>
          <span className="font-bold text-[#080E49] dark:text-slate-100 tabular-nums">
            {formatMMK(Number(entry.value || 0))}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function StatsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { month, year, setMonth, setYear, accounts, monthlyAccounts } = useFinance();
  const { showToast } = useToast();

  const accountsForTotals = monthlyAccounts.length > 0 ? monthlyAccounts : accounts;
  const totalWalletBalance = accountsForTotals.reduce(
    (sum, acc) => sum + (Number(acc.balance) || 0),
    0
  );
  const totalStartingBalance = accountsForTotals.reduce(
    (sum, acc) =>
      sum + (acc.startingBalance !== undefined ? Number(acc.startingBalance) : Number(acc.balance) || 0),
    0
  );

  const [viewMode, setViewMode] = useState<ViewMode>('MONTH');
  const [statsYear, setStatsYear] = useState<number>(year);
  const [monthStats, setMonthStats] = useState<MonthStatsResponse | null>(null);
  const [yearStats, setYearStats] = useState<YearStatsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState<boolean>(false);

  useEffect(() => {
    setStatsYear(year);
  }, [year]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const loadStats = useCallback(
    async (forceRefresh = false) => {
      if (!user) return;
      if (forceRefresh) setIsRefreshing(true);
      else setLoading(true);

      try {
        if (viewMode === 'MONTH') {
          const res = await api.get(`/insights/stats/month?month=${month}&year=${year}`);
          setMonthStats(res.data);
        } else {
          const res = await api.get(`/insights/stats/year?year=${statsYear}`);
          setYearStats(res.data);
        }
      } catch (err) {
        console.error('Failed to load stats:', err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [user, viewMode, month, year, statsYear]
  );

  useEffect(() => {
    loadStats(false);
  }, [loadStats]);

  useEffect(() => {
    const handleGlobalUpdate = () => loadStats(true);
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [loadStats]);

  const handleStepMonth = (delta: -1 | 1) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setMonth(nextM);
    setYear(nextY);
    const label = MONTHS.find((m) => m.value === nextM)?.label || `Month ${nextM}`;
    showToast(`Switched to ${label} ${nextY}`, 'info');
  };

  const handleJumpToMonth = (targetMonth: number) => {
    setMonth(targetMonth);
    setYear(statsYear);
    setViewMode('MONTH');
    const label = MONTHS.find((m) => m.value === targetMonth)?.label || `Month ${targetMonth}`;
    showToast(`Viewing ${label} ${statsYear} stats`, 'info');
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading session..." theme="indigo" />
      </div>
    );
  }

  const currentMonthLabel = MONTHS.find((m) => m.value === month)?.label || 'Month';

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mt-4 sm:-mt-6 md:mt-0 -mx-5 px-5 py-2 bg-white/65 dark:bg-[#050714]/65 backdrop-blur-md border-b border-white/50 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none md:border-b-0 md:dark:border-b-0 space-y-2 md:space-y-0 md:flex md:items-center md:justify-between md:gap-4">
        {/* Top Row: Title + Mobile Actions */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Analytics
            </h1>
            <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {viewMode === 'MONTH'
                ? `Monthly breakdown & money flow for ${currentMonthLabel} ${year}`
                : `Full-year money flow & overview for ${statsYear}`}
            </p>
          </div>

          {/* Mobile Refresh + Export PDF */}
          <div className="flex md:hidden items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => loadStats(true)}
              disabled={isRefreshing || loading}
              aria-label="Refresh stats"
              className="w-9 h-9 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] text-[#080E49] dark:text-slate-200 rounded-full flex items-center justify-center disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            {viewMode === 'MONTH' && (
              <button
                type="button"
                onClick={() => setIsSummaryModalOpen(true)}
                className="py-2 px-3 bg-[#080E49] dark:bg-[#3B49DF] text-white rounded-full text-xs font-semibold flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile By Month / By Year toggle directly underneath (NO duplicate month stepper!) */}
        <div className="flex md:hidden items-center justify-between gap-2">
          <div className="inline-flex bg-white dark:bg-[#0B0F26] p-0.5 rounded-full border border-[#E7E9F2] dark:border-[#1C2242]">
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'MONTH'
                  ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              By Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('YEAR')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'YEAR'
                  ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              By Year
            </button>
          </div>

          {viewMode === 'YEAR' && (
            <div className="inline-flex items-center bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-full p-0.5">
              <button
                type="button"
                onClick={() => setStatsYear((y) => y - 1)}
                className="p-1.5 rounded-full text-slate-500"
                aria-label="Previous year"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-xs font-bold text-[#080E49] dark:text-slate-100 tabular-nums">
                {statsYear}
              </span>
              <button
                type="button"
                onClick={() => setStatsYear((y) => y + 1)}
                className="p-1.5 rounded-full text-slate-500"
                aria-label="Next year"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Desktop Control Bar (Unchanged V1) */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#F6F7FB] dark:bg-[#141936] p-1 rounded-full border border-[#E7E9F2] dark:border-[#1C2242]">
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'MONTH'
                  ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#080E49] dark:hover:text-white'
              }`}
            >
              By Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('YEAR')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'YEAR'
                  ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#080E49] dark:hover:text-white'
              }`}
            >
              By Year
            </button>
          </div>

          {viewMode === 'MONTH' ? (
            <div className="inline-flex items-center bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-full p-1">
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                className="p-1.5 rounded-full text-slate-500 hover:text-[#080E49] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-bold text-[#080E49] dark:text-slate-100 flex items-center space-x-1.5 whitespace-nowrap">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {currentMonthLabel.slice(0, 3)} {year}
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                className="p-1.5 rounded-full text-slate-500 hover:text-[#080E49] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-full p-1">
              <button
                type="button"
                onClick={() => setStatsYear((y) => y - 1)}
                className="p-1.5 rounded-full text-slate-500 hover:text-[#080E49] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                title="Previous year"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-bold text-[#080E49] dark:text-slate-100 flex items-center space-x-1.5 whitespace-nowrap tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{statsYear}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatsYear((y) => y + 1)}
                className="p-1.5 rounded-full text-slate-500 hover:text-[#080E49] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                title="Next year"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => loadStats(true)}
            disabled={isRefreshing || loading}
            className="p-2.5 bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[#080E49] dark:text-slate-200 rounded-full transition-colors disabled:opacity-50"
            title="Refresh stats"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {viewMode === 'MONTH' && (
            <button
              type="button"
              onClick={() => setIsSummaryModalOpen(true)}
              className="py-2.5 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          )}
        </div>
      </div>

      {loading && !(viewMode === 'MONTH' ? monthStats : yearStats) ? (
        <div className="py-16 flex justify-center">
          <ProgressLoading message="Analyzing your financial data..." theme="indigo" />
        </div>
      ) : viewMode === 'MONTH' && monthStats ? (
        <MonthlyStatsView
          stats={monthStats}
          monthLabel={currentMonthLabel}
          totalWalletBalance={totalWalletBalance}
          totalStartingBalance={totalStartingBalance}
        />
      ) : viewMode === 'YEAR' && yearStats ? (
        <YearlyStatsView stats={yearStats} onSelectMonth={handleJumpToMonth} />
      ) : null}

      <MonthlySummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        month={month}
        year={year}
      />
    </div>
  );
}

/* ============================================================================
 * MONTHLY VIEW COMPONENT
 * ========================================================================== */
function MonthlyStatsView({
  stats,
  monthLabel,
  totalWalletBalance,
  totalStartingBalance,
}: {
  stats: MonthStatsResponse;
  monthLabel: string;
  totalWalletBalance: number;
  totalStartingBalance: number;
}) {
  const [dailyMode, setDailyMode] = useState<'SPEND' | 'FLOW'>('SPEND');
  const [showAllCats, setShowAllCats] = useState(false);
  const [showAllDesktopCats, setShowAllDesktopCats] = useState(false);
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<{
    day: number;
    expense: number;
    income: number;
  } | null>(null);

  const { summary, dailySeries, categoryBreakdown, walletUsage } = stats;
  const spentCategories = categoryBreakdown.filter((c) => c.amount > 0);
  const monthDonutItems = spentCategories.map((c) => ({
    id: c.categoryId,
    name: c.categoryName,
    value: c.amount,
    color: c.color,
  }));
  const activeMonthCat = activeCatId
    ? spentCategories.find((c) => c.categoryId === activeCatId) || null
    : null;
  const visibleMobileCategories = showAllCats ? spentCategories : spentCategories.slice(0, 6);
  const hiddenMobileCatCount = Math.max(0, spentCategories.length - 6);
  const visibleDesktopCategories = showAllDesktopCats
    ? spentCategories
    : spentCategories.slice(0, 5);
  const hiddenDesktopCatCount = Math.max(0, spentCategories.length - 5);

  const budgetComparisonData = categoryBreakdown
    .filter((c) => c.plannedAmount > 0 || c.amount > 0)
    .slice(0, 10)
    .map((c) => ({
      name: c.categoryName,
      shortName: c.categoryName.length > 9 ? `${c.categoryName.slice(0, 8)}…` : c.categoryName,
      Planned: c.plannedAmount,
      Actual: c.amount,
    }));

  const mobileBarChartMinWidth = Math.max(budgetComparisonData.length * 76, 320);
  const budgetDiff = summary.totalPlannedBudget - summary.totalExpense;
  const isOverBudget = summary.totalPlannedBudget > 0 && budgetDiff < 0;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* 2. MOBILE Single Total spent Summary Card (keeps every MMK figure on one line) */}
      <div className="md:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total spent</span>
            {summary.totalPlannedBudget > 0 && (
              <span className="tabular-nums text-[11px] font-semibold">
                Budget: {formatMMK(summary.totalPlannedBudget)}
              </span>
            )}
          </div>
          <div className="text-3xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tracking-tight tabular-nums">
            {formatMMK(summary.totalExpense)}
          </div>
          {summary.totalPlannedBudget > 0 ? (
            <div
              className={`text-[11px] font-bold mt-1 tabular-nums ${
                isOverBudget
                  ? 'text-[#BE123C] dark:text-rose-400'
                  : 'text-[#0F766E] dark:text-teal-400'
              }`}
            >
              {isOverBudget
                ? `Over budget by ${formatMMK(Math.abs(budgetDiff))}`
                : `Saved ${formatMMK(budgetDiff)}`}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              No monthly budget set
            </div>
          )}
        </div>

        <div className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242] border-t border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">Income</div>
              <div className="text-[11px] text-slate-400">Savings rate: {summary.savingsRate}%</div>
            </div>
            <div className="text-sm font-black text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
              {formatMMK(summary.totalIncome)}
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">Net leftover</div>
              <div className="text-[11px] text-slate-400">
                {summary.net >= 0 ? 'Left after expenses' : 'Spent more than income'}
              </div>
            </div>
            <div
              className={`text-sm font-black whitespace-nowrap ${
                summary.net >= 0
                  ? 'text-[#080E49] dark:text-white'
                  : 'text-[#BE123C] dark:text-rose-400'
              }`}
            >
              {formatMMK(summary.net)}
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">
                Saved this month
              </div>
              <div className="text-[11px] text-slate-400 flex items-center space-x-1">
                <Flame className="w-3 h-3 text-[#B45309] dark:text-amber-400" />
                <span>
                  {summary.highestSpendDay
                    ? `Peak Day ${summary.highestSpendDay.day}: ${formatMMK(summary.highestSpendDay.amount)}`
                    : 'No spending spikes yet'}
                </span>
              </div>
            </div>
            <div className="text-sm font-black text-[#27348B] dark:text-[#8D9AFA] whitespace-nowrap">
              {formatMMK(summary.totalSaved)}
            </div>
          </div>

          <div className="pt-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">
                Wallet balance
              </div>
              <div className="text-[11px] text-slate-400">
                Start of {monthLabel.slice(0, 3)}: {formatMMK(totalStartingBalance)}
              </div>
            </div>
            <div className="text-sm font-black text-[#080E49] dark:text-white whitespace-nowrap">
              {formatMMK(totalWalletBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP KPI Summary Strip (5 balanced cards) */}
      <div className="hidden md:grid grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 xl:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Income</span>
            <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-teal-400 flex-shrink-0" />
          </div>
          <div className="text-xl xl:text-[22px] font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums whitespace-nowrap">
            {formatMMK(summary.totalIncome)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Savings rate: <strong className="text-[#080E49] dark:text-slate-200">{summary.savingsRate}%</strong>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 xl:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total spent</span>
            <TrendingDown className="w-4 h-4 text-[#BE123C] dark:text-rose-400 flex-shrink-0" />
          </div>
          <div className="text-xl xl:text-[22px] font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tabular-nums whitespace-nowrap">
            {formatMMK(summary.totalExpense)}
          </div>
          {summary.totalPlannedBudget > 0 ? (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums space-y-0.5">
              <div>
                Budget: <strong className="text-[#080E49] dark:text-slate-200">{formatMMK(summary.totalPlannedBudget)}</strong>
              </div>
              <div
                className={`font-bold ${
                  isOverBudget
                    ? 'text-[#BE123C] dark:text-rose-400'
                    : 'text-[#0F766E] dark:text-teal-400'
                }`}
              >
                {isOverBudget
                  ? `Over budget by ${formatMMK(Math.abs(budgetDiff))}`
                  : `Saved ${formatMMK(budgetDiff)}`}
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              No monthly budget set
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 xl:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Net leftover</span>
            <BarChart3 className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0" />
          </div>
          <div
            className={`text-xl xl:text-[22px] font-black mt-1.5 tabular-nums whitespace-nowrap ${
              summary.net >= 0 ? 'text-[#080E49] dark:text-white' : 'text-[#BE123C] dark:text-rose-400'
            }`}
          >
            {formatMMK(summary.net)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.net >= 0 ? 'Left after expenses' : 'Spent more than income'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 xl:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Saved this month</span>
            <PiggyBank className="w-4 h-4 text-[#27348B] dark:text-[#8D9AFA] flex-shrink-0" />
          </div>
          <div className="text-xl xl:text-[22px] font-black text-[#27348B] dark:text-[#8D9AFA] mt-1.5 tabular-nums whitespace-nowrap">
            {formatMMK(summary.totalSaved)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center space-x-1 tabular-nums">
            <Flame className="w-3 h-3 text-[#B45309] dark:text-amber-400 flex-shrink-0" />
            <span className="truncate">
              {summary.highestSpendDay
                ? `Peak Day ${summary.highestSpendDay.day}: ${formatMMK(summary.highestSpendDay.amount)}`
                : 'No spending spikes yet'}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 xl:p-5 border border-[#E7E9F2] dark:border-[#1C2242] md:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Wallet balance</span>
            <WalletIcon className="w-4 h-4 text-[#080E49] dark:text-slate-300 flex-shrink-0" />
          </div>
          <div className="text-xl xl:text-[22px] font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums whitespace-nowrap">
            {formatMMK(totalWalletBalance)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Start of {monthLabel.slice(0, 3)}: <strong className="text-[#080E49] dark:text-slate-200">{formatMMK(totalStartingBalance)}</strong>
          </div>
        </div>
      </div>

      {/* Row 1: Category Donut + Daily Spending / Money Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        {/* 3. Where your money went Card */}
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                Where your money went
              </h2>
              <p className="hidden md:block text-xs text-slate-400 dark:text-slate-500">
                Spending share by category
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {spentCategories.length} categories
            </span>
          </div>

          {spentCategories.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col items-center gap-2">
                <SegmentedDonutRing
                  items={monthDonutItems}
                  centerLabel="Total"
                  totalOverride={summary.totalExpense}
                  sizeClass="h-48 w-48 sm:h-52 sm:w-52"
                  activeId={activeCatId}
                  onActiveChange={setActiveCatId}
                />
                {/* Mobile Tap-to-Reveal Exact MMK Readout */}
                {activeMonthCat && (
                  <button
                    type="button"
                    onClick={() => setActiveCatId(null)}
                    className="md:hidden inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-bold text-[#080E49] dark:text-white tabular-nums max-w-full"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{
                        backgroundColor: normalizeLegacyColor(activeMonthCat.color, '#080E49'),
                      }}
                    />
                    <span className="truncate">{activeMonthCat.categoryName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="whitespace-nowrap">{formatMMK(activeMonthCat.amount)}</span>
                    <span className="text-slate-400 font-semibold">
                      ({activeMonthCat.percentage}%)
                    </span>
                  </button>
                )}
              </div>

              {/* Mobile expandable legend (fixed height + internal scroll when expanded) */}
              <div className="md:hidden space-y-1.5">
                <div
                  className={`space-y-1.5 ${
                    showAllCats ? 'max-h-[216px] overflow-y-auto pr-1' : ''
                  }`}
                >
                  {visibleMobileCategories.map((cat) => {
                    const catColor = normalizeLegacyColor(cat.color, '#080E49');
                    const isActive = activeCatId === cat.categoryId;
                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() =>
                          setActiveCatId((prev) => (prev === cat.categoryId ? null : cat.categoryId))
                        }
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                        className={`w-full flex items-center justify-between text-xs px-2 py-1 rounded-xl transition-colors touch-manipulation ${
                          isActive ? 'bg-[#F3F4FF] dark:bg-[#141936]' : ''
                        }`}
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: `${catColor}1A` }}
                          >
                            <CategoryIcon icon={cat.icon} color={catColor} className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {cat.categoryName}
                          </span>
                        </div>
                        <div className="text-right ml-2 whitespace-nowrap tabular-nums">
                          <span className="font-bold text-[#080E49] dark:text-slate-100 mr-1.5">
                            {formatMMK(cat.amount)}
                          </span>
                          <span className="text-[10px] text-slate-400">{cat.percentage}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {hiddenMobileCatCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCats((prev) => !prev)}
                    className="text-xs font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-1 pt-0.5 hover:underline touch-manipulation"
                  >
                    {showAllCats ? 'Show less' : `+${hiddenMobileCatCount} more`}
                  </button>
                )}
              </div>

              {/* Desktop expandable legend (fixed height matching 5 rows + internal scroll when expanded) */}
              <div className="hidden md:block space-y-2 pb-1">
                <div
                  className={`space-y-2 max-h-[234px] pr-1.5 ${
                    showAllDesktopCats ? 'overflow-y-auto' : 'overflow-y-hidden'
                  }`}
                >
                  {visibleDesktopCategories.map((cat) => {
                    const catColor = normalizeLegacyColor(cat.color, '#080E49');
                    const isActive = activeCatId === cat.categoryId;
                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() =>
                          setActiveCatId((prev) => (prev === cat.categoryId ? null : cat.categoryId))
                        }
                        onMouseEnter={() => setActiveCatId(cat.categoryId)}
                        onMouseLeave={() => setActiveCatId(null)}
                        className={`w-full flex items-center justify-between text-xs px-2 py-1 rounded-xl transition-colors ${
                          isActive ? 'bg-[#F3F4FF] dark:bg-[#141936]' : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                        }`}
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: `${catColor}1A` }}
                          >
                            <CategoryIcon icon={cat.icon} color={catColor} className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {cat.categoryName}
                          </span>
                        </div>
                        <div className="text-right ml-2 whitespace-nowrap tabular-nums">
                          <div className="font-bold text-[#080E49] dark:text-slate-100">
                            {formatMMK(cat.amount)}
                          </div>
                          <div className="text-[10px] text-slate-400">{cat.percentage}%</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {hiddenDesktopCatCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDesktopCats((prev) => !prev)}
                    className="text-xs font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-1 pt-0.5 hover:underline"
                  >
                    {showAllDesktopCats ? 'Show less' : `+${hiddenDesktopCatCount} more`}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <EmptyChartState message={`No category expenses recorded in ${monthLabel}.`} />
          )}
        </div>

        {/* 4. Daily spending Card */}
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                {dailyMode === 'FLOW' ? 'Money flow' : 'Daily spending'}
              </h2>
              <p className="hidden md:block text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                {dailyMode === 'FLOW'
                  ? `Daily income vs expense in ${monthLabel}`
                  : `Avg / day: ${formatMMK(summary.avgDailySpend)}`}
              </p>
            </div>
            <div className="inline-flex bg-[#F6F7FB] dark:bg-[#141936] p-0.5 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setDailyMode('SPEND')}
                className={`px-2.5 py-1 rounded-full transition-colors ${
                  dailyMode === 'SPEND'
                    ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Spend
              </button>
              <button
                type="button"
                onClick={() => setDailyMode('FLOW')}
                className={`px-2.5 py-1 rounded-full transition-colors ${
                  dailyMode === 'FLOW'
                    ? 'bg-[#080E49] dark:bg-[#3B49DF] text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Money flow
              </button>
            </div>
          </div>

          {/* Mobile Avg / day + Tap Readout Pills */}
          <div className="md:hidden flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[11px] font-bold text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
              Avg / day: {formatMMK(summary.avgDailySpend)}
            </span>
            {(selectedDay || summary.highestSpendDay) && (
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-[11px] font-bold text-[#080E49] dark:text-slate-200 tabular-nums">
                {selectedDay ? (
                  <>
                    <span>Day {selectedDay.day}:</span>
                    <span className="text-[#BE123C] dark:text-rose-400">
                      {formatMMK(selectedDay.expense)}
                    </span>
                    {dailyMode === 'FLOW' && selectedDay.income > 0 && (
                      <span className="text-[#0F766E] dark:text-teal-400">
                        • +{formatMMK(selectedDay.income)}
                      </span>
                    )}
                  </>
                ) : summary.highestSpendDay ? (
                  <>
                    <Flame className="w-3 h-3 text-[#B45309]" />
                    <span>
                      Peak Day {summary.highestSpendDay.day}:{' '}
                      {formatMMK(summary.highestSpendDay.amount)}
                    </span>
                  </>
                ) : null}
              </div>
            )}
          </div>

          {summary.totalExpense > 0 || summary.totalIncome > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailySeries}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  onClick={(state: any) => {
                    const pt = state?.activePayload?.[0]?.payload;
                    if (pt) {
                      setSelectedDay({
                        day: pt.day,
                        expense: Number(pt.expense || 0),
                        income: Number(pt.income || 0),
                      });
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#94a3b8"
                    opacity={0.18}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    interval={2}
                  />
                  <YAxis
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltipCard titlePrefix={`${monthLabel} Day `} />} />
                  {dailyMode === 'SPEND' && summary.avgDailySpend > 0 && (
                    <ReferenceLine
                      y={summary.avgDailySpend}
                      stroke="#3B49DF"
                      strokeDasharray="4 4"
                      opacity={0.75}
                    />
                  )}
                  {dailyMode === 'FLOW' && (
                    <Bar
                      dataKey="income"
                      name="Income"
                      fill="#0F766E"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={12}
                    />
                  )}
                  <Bar
                    dataKey="expense"
                    name="Spent"
                    fill="#BE123C"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={dailyMode === 'FLOW' ? 12 : 14}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChartState message={`No daily activity logged in ${monthLabel}.`} />
          )}
        </div>
      </div>

      {/* Row 2: Planned Budget vs Actual + Spending by Wallet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        {/* 5. Planned budget vs. actual Card (horizontally swipeable on mobile) */}
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                Planned budget vs. actual
              </h2>
              <p className="hidden md:block text-xs text-slate-400 dark:text-slate-500">
                Top categories compared against monthly limits
              </p>
            </div>
            <div className="flex items-center space-x-3 text-[11px] font-semibold flex-shrink-0">
              <span className="flex items-center space-x-1 text-slate-500">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C3CAFD]" />
                <span>Planned</span>
              </span>
              <span className="flex items-center space-x-1 text-[#3B49DF] dark:text-[#8D9AFA]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#3B49DF]" />
                <span>Actual</span>
              </span>
            </div>
          </div>

          {budgetComparisonData.length > 0 ? (
            <>
              {/* Mobile horizontally swipeable full-label chart */}
              <div className="md:hidden overflow-x-auto no-scrollbar -mx-2 px-2">
                <div className="h-60" style={{ minWidth: `${mobileBarChartMinWidth}px` }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={budgetComparisonData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#94a3b8"
                        opacity={0.18}
                      />
                      <XAxis
                        dataKey="name"
                        interval={0}
                        height={38}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={formatCompactAxis}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<ChartTooltipCard />} />
                      <Bar dataKey="Planned" fill="#C3CAFD" radius={[5, 5, 0, 0]} maxBarSize={20} />
                      <Bar dataKey="Actual" fill="#3B49DF" radius={[5, 5, 0, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Desktop Chart (Unchanged V1) */}
              <div className="hidden md:block h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={budgetComparisonData.slice(0, 8)}
                    margin={{ top: 8, right: 8, left: -12, bottom: 18 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#94a3b8"
                      opacity={0.18}
                    />
                    <XAxis
                      dataKey="shortName"
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={44}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={formatCompactAxis}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltipCard />} />
                    <Bar dataKey="Planned" fill="#C3CAFD" radius={[5, 5, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="Actual" fill="#3B49DF" radius={[5, 5, 0, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <EmptyChartState message="No budgets or category expenses set for this month yet." />
          )}
        </div>

        {/* 6. Spending by wallet Card */}
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                Spending by wallet
              </h2>
              <p className="hidden md:block text-xs text-slate-400 dark:text-slate-500">
                Which accounts paid for this month
              </p>
            </div>
            <WalletIcon className="w-4 h-4 text-slate-400" />
          </div>

          {walletUsage.length > 0 ? (
            <div className="space-y-3.5">
              {walletUsage.map((w) => {
                const barColor = normalizeLegacyColor(w.color, '#080E49');
                return (
                  <div key={w.accountId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2.5">
                        <WalletLogo
                          name={w.name}
                          type={w.type}
                          icon={w.icon}
                          color={w.color}
                          size="sm"
                        />
                        <div>
                          <div className="font-bold text-[#080E49] dark:text-slate-100">
                            {w.name}
                          </div>
                          <div className="text-[10px] text-slate-400 tabular-nums">
                            {w.txCount} {w.txCount === 1 ? 'expense' : 'expenses'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-bold text-[#080E49] dark:text-slate-100">
                          {formatMMK(w.expenseTotal)}
                        </div>
                        <div className="text-[10px] text-slate-400">{w.percentage}%</div>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-[#ECEEF6] dark:bg-[#1C2242] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${w.percentage}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}

              {summary.totalReserveDraws > 0 && (
                <div className="mt-3 p-3 rounded-2xl md:rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 flex items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="flex items-center space-x-2 text-amber-800 dark:text-amber-300 font-semibold min-w-0">
                    <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">Extra Money Taken From Main Bank</span>
                  </span>
                  <span className="font-black text-[#B45309] dark:text-amber-300 whitespace-nowrap">
                    {formatMMK(summary.totalReserveDraws)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <EmptyChartState message={`No wallet expenses logged in ${monthLabel}.`} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * YEARLY VIEW COMPONENT
 * ========================================================================== */
function YearlyStatsView({
  stats,
  onSelectMonth,
}: {
  stats: YearStatsResponse;
  onSelectMonth: (month: number) => void;
}) {
  const [activeYearCatId, setActiveYearCatId] = useState<string | null>(null);
  const [showAllYearCats, setShowAllYearCats] = useState(false);
  const [selectedMonthPt, setSelectedMonthPt] = useState<{
    month: number;
    label: string;
    income: number;
    expense: number;
  } | null>(null);
  const { summary, monthlySeries, categoryBreakdown } = stats;
  const topCategories = categoryBreakdown.filter((c) => c.amount > 0);
  const yearDonutItems = topCategories.map((c) => ({
    id: c.categoryId,
    name: c.categoryName,
    value: c.amount,
    color: c.color,
  }));
  const activeYearCat = activeYearCatId
    ? topCategories.find((c) => c.categoryId === activeYearCatId) || null
    : null;
  const visibleYearCategories = showAllYearCats ? topCategories : topCategories.slice(0, 5);
  const hiddenYearCatCount = Math.max(0, topCategories.length - 5);

  return (
    <div className="space-y-4 md:space-y-6">
      {/* MOBILE Single Summary Card (matching By Month view!) */}
      <div className="md:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{summary.year} expense</span>
            <span className="tabular-nums">
              Avg / mo:{' '}
              <strong className="text-[#080E49] dark:text-slate-200">
                {formatMMK(summary.avgMonthlyExpense)}
              </strong>
            </span>
          </div>
          <div className="text-3xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tracking-tight tabular-nums">
            {formatMMK(summary.totalExpense)}
          </div>
        </div>

        <div className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242] border-t border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">
                {summary.year} income
              </div>
              <div className="text-[11px] text-slate-400">
                {summary.highestIncomeMonth
                  ? `Best: ${summary.highestIncomeMonth.label} (${formatCompactAxis(summary.highestIncomeMonth.amount)})`
                  : 'No income recorded'}
              </div>
            </div>
            <div className="text-sm font-black text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
              {formatMMK(summary.totalIncome)}
            </div>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">Yearly leftover</div>
              <div className="text-[11px] text-slate-400">
                Yearly savings rate: {summary.savingsRate}%
              </div>
            </div>
            <div
              className={`text-sm font-black whitespace-nowrap ${
                summary.netCashflow >= 0
                  ? 'text-[#080E49] dark:text-white'
                  : 'text-[#BE123C] dark:text-rose-400'
              }`}
            >
              {formatMMK(summary.netCashflow)}
            </div>
          </div>

          <div className="pt-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300">Total saved</div>
              <div className="text-[11px] text-slate-400">
                {summary.highestSpendMonth
                  ? `Highest: ${summary.highestSpendMonth.label} (${formatCompactAxis(summary.highestSpendMonth.amount)})`
                  : 'No expenses recorded'}
              </div>
            </div>
            <div className="text-sm font-black text-[#27348B] dark:text-[#8D9AFA] whitespace-nowrap">
              {formatMMK(summary.totalSaved)}
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP Annual KPI Summary Strip (Unchanged V1) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{summary.year} income</span>
            <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
          </div>
          <div className="text-2xl font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums">
            {formatMMK(summary.totalIncome)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {summary.highestIncomeMonth
              ? `Best: ${summary.highestIncomeMonth.label} (${formatCompactAxis(summary.highestIncomeMonth.amount)})`
              : 'No income recorded'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{summary.year} expense</span>
            <TrendingDown className="w-4 h-4 text-[#BE123C] dark:text-rose-400" />
          </div>
          <div className="text-2xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tabular-nums">
            {formatMMK(summary.totalExpense)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Avg / month: <strong className="text-[#080E49] dark:text-slate-200">{formatMMK(summary.avgMonthlyExpense)}</strong>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Yearly leftover</span>
            <BarChart3 className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
          </div>
          <div
            className={`text-2xl font-black mt-1.5 tabular-nums ${
              summary.netCashflow >= 0 ? 'text-[#080E49] dark:text-white' : 'text-[#BE123C] dark:text-rose-400'
            }`}
          >
            {formatMMK(summary.netCashflow)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Yearly savings rate: <strong className="text-[#080E49] dark:text-slate-200">{summary.savingsRate}%</strong>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total saved</span>
            <PiggyBank className="w-4 h-4 text-[#27348B] dark:text-[#8D9AFA]" />
          </div>
          <div className="text-2xl font-black text-[#27348B] dark:text-[#8D9AFA] mt-1.5 tabular-nums">
            {formatMMK(summary.totalSaved)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {summary.highestSpendMonth
              ? `Highest spend: ${summary.highestSpendMonth.label} (${formatCompactAxis(summary.highestSpendMonth.amount)})`
              : 'No expenses recorded'}
          </div>
        </div>
      </div>

      {/* Hero Chart: Money Flow (Jan..Dec) — click/tap selects month with explicit Open button */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              Money flow ({summary.year})
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Income vs. Expense each month • Tap a bar to inspect or open
            </p>
          </div>
          <div className="flex items-center space-x-3 text-[11px] font-semibold">
            <span className="flex items-center space-x-1.5 text-[#0F766E] dark:text-teal-400">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" />
              <span>Income</span>
            </span>
            <span className="flex items-center space-x-1.5 text-[#BE123C] dark:text-rose-400">
              <span className="w-2.5 h-2.5 rounded-full bg-[#BE123C]" />
              <span>Expense</span>
            </span>
          </div>
        </div>

        {/* Selected Month Action Strip (prevents accidental tap navigation) */}
        {selectedMonthPt && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold text-[#080E49] dark:text-white">
                {selectedMonthPt.label} {summary.year}
              </span>
              <span className="font-semibold text-[#0F766E] dark:text-teal-400">
                +{formatMMK(selectedMonthPt.income)}
              </span>
              <span className="font-semibold text-[#BE123C] dark:text-rose-400">
                -{formatMMK(selectedMonthPt.expense)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectMonth(selectedMonthPt.month)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white text-[11px] font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <span>Open {selectedMonthPt.label}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlySeries}
              margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              onClick={(state: any) => {
                const payload = state?.activePayload?.[0]?.payload;
                if (payload?.month) {
                  setSelectedMonthPt({
                    month: payload.month,
                    label: payload.label,
                    income: Number(payload.income || 0),
                    expense: Number(payload.expense || 0),
                  });
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.18} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={formatCompactAxis} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltipCard titlePrefix={`${summary.year} • `} />} />
              <Bar dataKey="income" name="Income" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={18} className="cursor-pointer" />
              <Bar dataKey="expense" name="Expense" fill="#BE123C" radius={[6, 6, 0, 0]} maxBarSize={18} className="cursor-pointer" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Row 2: Net Cashflow & Savings Trend + Annual Category Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              Monthly leftover &amp; savings trend
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Net cashflow alongside money saved into goals
            </p>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B49DF" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#3B49DF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="savedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.18} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactAxis} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltipCard titlePrefix={`${summary.year} • `} />} />
                <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" opacity={0.5} />
                <Area type="monotone" dataKey="net" name="Net Leftover" stroke="#3B49DF" strokeWidth={2} fill="url(#netGrad)" />
                <Area type="monotone" dataKey="saved" name="Saved to Goals" stroke="#0F766E" strokeWidth={2} fill="url(#savedGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                {summary.year} category breakdown
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-500">Top spending categories for the entire year</p>
            </div>
          </div>

          {topCategories.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col items-center gap-2">
                <SegmentedDonutRing
                  items={yearDonutItems}
                  centerLabel={String(summary.year)}
                  totalOverride={summary.totalExpense}
                  sizeClass="h-48 w-48 sm:h-52 sm:w-52"
                  activeId={activeYearCatId}
                  onActiveChange={setActiveYearCatId}
                />
                {activeYearCat && (
                  <button
                    type="button"
                    onClick={() => setActiveYearCatId(null)}
                    className="md:hidden inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-bold text-[#080E49] dark:text-white tabular-nums max-w-full"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{
                        backgroundColor: normalizeLegacyColor(activeYearCat.color, '#080E49'),
                      }}
                    />
                    <span className="truncate">{activeYearCat.categoryName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="whitespace-nowrap">{formatMMK(activeYearCat.amount)}</span>
                    <span className="text-slate-400 font-semibold">
                      ({activeYearCat.percentage}%)
                    </span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5 pb-1">
                <div
                  className={`space-y-1.5 max-h-[226px] pr-1.5 ${
                    showAllYearCats ? 'overflow-y-auto' : 'overflow-y-hidden'
                  }`}
                >
                  {visibleYearCategories.map((cat) => {
                    const catColor = normalizeLegacyColor(cat.color, '#080E49');
                    const isActive = activeYearCatId === cat.categoryId;
                    return (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() =>
                          setActiveYearCatId((prev) =>
                            prev === cat.categoryId ? null : cat.categoryId
                          )
                        }
                        onMouseEnter={() => setActiveYearCatId(cat.categoryId)}
                        onMouseLeave={() => setActiveYearCatId(null)}
                        style={{ WebkitTapHighlightColor: 'transparent' }}
                        className={`w-full flex items-center justify-between text-xs px-2 py-1 rounded-xl transition-colors touch-manipulation ${
                          isActive ? 'bg-[#F3F4FF] dark:bg-[#141936]' : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                        }`}
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: `${catColor}1A` }}
                          >
                            <CategoryIcon icon={cat.icon} color={catColor} className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {cat.categoryName}
                          </span>
                        </div>
                        <div className="text-right ml-2 whitespace-nowrap tabular-nums">
                          <div className="font-bold text-[#080E49] dark:text-slate-100">
                            {formatMMK(cat.amount)}
                          </div>
                          <div className="text-[10px] text-slate-400">{cat.percentage}%</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {hiddenYearCatCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllYearCats((prev) => !prev)}
                    className="text-xs font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-1 pt-0.5 hover:underline touch-manipulation"
                  >
                    {showAllYearCats ? 'Show less' : `+${hiddenYearCatCount} more`}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <EmptyChartState message={`No expenses logged in ${summary.year} yet.`} />
          )}
        </div>
      </div>

      {/* Month-by-Month Ledger Summary Table */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              Month-by-month summary ({summary.year})
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">Tap any month row to view its monthly charts</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F6F7FB] dark:bg-[#141936] border-b border-[#E7E9F2] dark:border-[#1C2242] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Income</th>
                <th className="py-3 px-4 text-right">Expense</th>
                <th className="py-3 px-4 text-right">Leftover</th>
                <th className="py-3 px-4 text-right">Saved</th>
                <th className="py-3 px-4 text-right">Bank Top-Ups</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242] tabular-nums">
              {monthlySeries.map((row) => (
                <tr
                  key={row.month}
                  onClick={() => onSelectMonth(row.month)}
                  className="hover:bg-[#F6F7FB]/80 dark:hover:bg-[#141936]/50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-bold text-[#080E49] dark:text-slate-100">{row.label}</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#0F766E] dark:text-teal-400">
                    {formatMMK(row.income)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#BE123C] dark:text-rose-400">
                    {formatMMK(row.expense)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-bold ${
                      row.net >= 0 ? 'text-[#080E49] dark:text-slate-100' : 'text-[#BE123C] dark:text-rose-400'
                    }`}
                  >
                    {formatMMK(row.net)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#27348B] dark:text-[#8D9AFA]">
                    {formatMMK(row.saved)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[#B45309] dark:text-amber-400">
                    {row.reserveDraws > 0 ? formatMMK(row.reserveDraws) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-48 flex flex-col items-center justify-center text-center text-slate-400 dark:text-slate-500 space-y-2">
      <BarChart3 className="w-8 h-8 stroke-1" />
      <p className="text-xs">{message}</p>
    </div>
  );
}
