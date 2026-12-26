'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Receipt,
  Plus,
  Trash2,
  Search,
  SlidersHorizontal,
  Wallet,
  RotateCw,
  Edit2,
  Tag,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  X,
  Check,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { formatMMK, MONTHS, formatDateTime } from '../../lib/utils';
import { normalizeLegacyColor } from '../../lib/colorPalette';
import { AddExpenseModal } from '../../components/AddExpenseModal';
import { EditExpenseModal } from '../../components/EditExpenseModal';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { CategoryBadge } from '../../components/CategoryIcon';
import { WalletBadge } from '../../components/WalletBadge';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import { SegmentedDonutCard, SegmentedDonutRing } from '../../components/SegmentedDonutCard';
import { useToast } from '../../context/ToastContext';
import { buildSmartTips, SmartTipGoal } from '../../lib/smartTip';
import api from '../../lib/api';

type SortOption = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

const SORT_LABELS: Record<SortOption, string> = {
  'date-desc': 'Date (Newest first)',
  'date-asc': 'Date (Oldest first)',
  'amount-desc': 'Amount (Highest first)',
  'amount-asc': 'Amount (Lowest first)',
};

function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

export default function ExpensesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    month,
    year,
    accounts,
    categories,
    insights,
    refreshData,
    getCachedExpenses,
    setCachedExpenses,
  } = useFinance();

  const [transactions, setTransactions] = useState<any[]>(() => {
    return getCachedExpenses(month, year) || [];
  });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<any | null>(null);
  const [actionSheetTx, setActionSheetTx] = useState<any | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);
  const [deleteTxError, setDeleteTxError] = useState<string | null>(null);
  const [smashingTxId, setSmashingTxId] = useState<string | null>(null);
  const { showToast } = useToast();

  // Smart rotating tip state (rotates on every page visit/refresh + Refresh button / ↻ tap)
  const [primaryGoal, setPrimaryGoal] = useState<SmartTipGoal | null>(null);
  const [tipOffset, setTipOffset] = useState(0);

  useEffect(() => {
    try {
      const storageKey = 'montra-smart-tip-idx';
      const last = Number(localStorage.getItem(storageKey) ?? -1);
      const next = Number.isFinite(last) ? (last + 1) % 1000 : 0;
      localStorage.setItem(storageKey, String(next));
      setTipOffset(next);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Filter & Sort State (multi-category array; empty = ALL)
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWallet, setSelectedWallet] = useState<string>('ALL');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showAllLegend, setShowAllLegend] = useState(false);

  // Mobile Filter Bottom Sheet State
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [draftWallet, setDraftWallet] = useState<string>('ALL');
  const [draftCategories, setDraftCategories] = useState<string[]>([]);
  const [draftSort, setDraftSort] = useState<SortOption>('date-desc');

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'EXPENSE'),
    [categories]
  );

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const loadTransactions = async (forceRefresh = false) => {
    if (!user) return;

    const cached = getCachedExpenses(month, year);
    if (cached && !forceRefresh) {
      setTransactions(cached);
      return;
    }

    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get(`/transactions?month=${month}&year=${year}&type=EXPENSE`);
      setTransactions(res.data);
      setCachedExpenses(res.data, month, year);
    } catch (err) {
      console.error('Failed to load expense transactions:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const cached = getCachedExpenses(month, year);
    if (cached) {
      setTransactions(cached);
    } else {
      loadTransactions(false);
    }
  }, [user, month, year]);

  // Listen for global quick-add updates from the mobile bottom bar '+' button
  useEffect(() => {
    const handleGlobalUpdate = () => loadTransactions(true);
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [user, month, year]);

  // Lightweight fetch for the primary savings goal used in the Wallet-to-Goal smart tip
  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get(`/savings?month=${month}&year=${year}`)
      .then((res) => {
        if (!active) return;
        const goals: SmartTipGoal[] = res.data?.goals || [];
        const uncompleted = goals.find(
          (g) => !g.targetAmount || Number(g.totalSaved) < Number(g.targetAmount)
        );
        setPrimaryGoal(uncompleted || goals[0] || null);
      })
      .catch(() => {
        // non-blocking hint data
      });
    return () => {
      active = false;
    };
  }, [user, month, year]);

  const advanceTip = () => {
    setTipOffset((prev) => {
      const next = (prev + 1) % 1000;
      try {
        localStorage.setItem('montra-smart-tip-idx', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const openFilterSheet = () => {
    setDraftWallet(selectedWallet);
    setDraftCategories([...selectedCategories]);
    setDraftSort(`${sortBy}-${sortOrder}` as SortOption);
    setIsFilterSheetOpen(true);
  };

  const handleApplyFilters = () => {
    setSelectedWallet(draftWallet);
    setSelectedCategories(draftCategories);
    const [field, order] = draftSort.split('-') as ['date' | 'amount', 'asc' | 'desc'];
    setSortBy(field);
    setSortOrder(order);
    setIsFilterSheetOpen(false);
  };

  const handleResetDraftFilters = () => {
    setDraftWallet('ALL');
    setDraftCategories([]);
    setDraftSort('date-desc');
  };

  const toggleDraftCategory = (catId: string) => {
    setDraftCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const toggleLegendCategory = (catId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [catId]
    );
  };

  const handleDelete = (id: string) => {
    setDeleteTxError(null);
    setDeletingTxId(id);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTxId) return;
    const id = deletingTxId;
    setIsDeletingTx(true);
    setDeleteTxError(null);

    try {
      await api.delete(`/transactions/${id}`);
      setDeletingTxId(null);
      setIsDeletingTx(false);
      setSmashingTxId(id);
      showToast('Expense deleted & refunded to wallet', 'delete');

      setTimeout(() => {
        setTransactions((prev) => {
          const updated = prev.filter((tx) => tx.id !== id);
          setCachedExpenses(updated, month, year);
          return updated;
        });
        setSmashingTxId(null);
        refreshData();
      }, 380);
    } catch (err: any) {
      console.error('Failed to delete transaction:', err);
      setDeleteTxError(err.response?.data?.message || 'Failed to delete expense.');
      setIsDeletingTx(false);
    }
  };

  const handleToggleSort = (field: 'date' | 'amount') => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  // Base list filtered by search + wallet (used for mobile interactive breakdown so legend stays clickable)
  const searchAndWalletFiltered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchesSearch =
        !q ||
        tx.description?.toLowerCase().includes(q) ||
        tx.category?.name?.toLowerCase().includes(q) ||
        tx.account?.name?.toLowerCase().includes(q);
      const matchesWallet = selectedWallet === 'ALL' || tx.accountId === selectedWallet;
      return matchesSearch && matchesWallet;
    });
  }, [transactions, searchTerm, selectedWallet]);

  // Final filtered list including selected categories
  const filteredTransactions = useMemo(() => {
    return searchAndWalletFiltered.filter((tx) => {
      const catId = tx.categoryId || tx.category?.id || 'uncategorized';
      return selectedCategories.length === 0 || selectedCategories.includes(catId);
    });
  }, [searchAndWalletFiltered, selectedCategories]);

  const sortedTransactions = useMemo(() => {
    return [...filteredTransactions].sort((a, b) => {
      if (sortBy === 'date') {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
      }
      const amountA = Number(a.amount);
      const amountB = Number(b.amount);
      return sortOrder === 'asc' ? amountA - amountB : amountB - amountA;
    });
  }, [filteredTransactions, sortBy, sortOrder]);

  const totalFilteredExpense = useMemo(
    () => filteredTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    [filteredTransactions]
  );

  // Compute breakdown from searchAndWalletFiltered so tapping a legend item never collapses the chart
  const { breakdownItems, breakdownTotal, breakdownTopCategory, breakdownTopPct } = useMemo(() => {
    const total = searchAndWalletFiltered.reduce((sum, tx) => sum + Number(tx.amount), 0);
    if (!searchAndWalletFiltered.length || total <= 0) {
      return {
        breakdownItems: [],
        breakdownTotal: 0,
        breakdownTopCategory: null,
        breakdownTopPct: 0,
      };
    }

    const categoryMap: Record<
      string,
      { id: string; name: string; color: string; total: number; count: number }
    > = {};

    searchAndWalletFiltered.forEach((tx) => {
      const catId = tx.categoryId || tx.category?.id || 'uncategorized';
      const catName = tx.category?.name || 'Uncategorized';
      const catColor = normalizeLegacyColor(tx.category?.color, '#BE123C');
      const amount = Number(tx.amount) || 0;

      if (!categoryMap[catId]) {
        categoryMap[catId] = {
          id: catId,
          name: catName,
          color: catColor,
          total: 0,
          count: 0,
        };
      }
      categoryMap[catId].total += amount;
      categoryMap[catId].count += 1;
    });

    const sorted = Object.values(categoryMap).sort((a, b) => b.total - a.total);
    const top = sorted[0] || null;
    const pct = top ? Math.round((top.total / total) * 100) : 0;

    return {
      breakdownItems: sorted,
      breakdownTotal: total,
      breakdownTopCategory: top,
      breakdownTopPct: pct,
    };
  }, [searchAndWalletFiltered]);

  // Desktop Top Category + Donut (uses filteredTransactions to match V1 desktop behavior)
  const { topCategory, topCategoryPercentage, categoryDonutItems } = useMemo(() => {
    if (!filteredTransactions.length || totalFilteredExpense <= 0) {
      return { topCategory: null, topCategoryPercentage: 0, categoryDonutItems: [] };
    }

    const categoryMap: Record<
      string,
      { id: string; name: string; color?: string; total: number; count: number }
    > = {};

    filteredTransactions.forEach((tx) => {
      const catId = tx.categoryId || tx.category?.id || 'uncategorized';
      const catName = tx.category?.name || 'Uncategorized';
      const catColor = tx.category?.color || '#BE123C';
      const amount = Number(tx.amount) || 0;

      if (!categoryMap[catId]) {
        categoryMap[catId] = {
          id: catId,
          name: catName,
          color: catColor,
          total: 0,
          count: 0,
        };
      }
      categoryMap[catId].total += amount;
      categoryMap[catId].count += 1;
    });

    const sorted = Object.values(categoryMap).sort((a, b) => b.total - a.total);
    const top = sorted[0] || null;
    const percentage = top ? Math.round((top.total / totalFilteredExpense) * 100) : 0;

    return {
      topCategory: top,
      topCategoryPercentage: percentage,
      categoryDonutItems: sorted.map((cat) => ({
        id: cat.id,
        name: cat.name,
        value: cat.total,
        color: cat.color,
      })),
    };
  }, [filteredTransactions, totalFilteredExpense]);

  const mobileDonutItems = useMemo(
    () =>
      breakdownItems.map((b) => ({
        id: b.id,
        name: b.name,
        value: b.total,
        color: b.color,
      })),
    [breakdownItems]
  );

  // Derived totals & smart priority tips MUST live above any early return (Rules of Hooks)
  const totalBudgetLimit = Number(insights?.expectedInsight?.totalExpense || 0);
  const totalMonthIncome = Number(insights?.actualInsight?.totalIncome || 0);
  const totalMonthExpense = Number(
    insights?.actualInsight?.totalExpense ?? totalFilteredExpense
  );
  const totalWalletBalance = Number(insights?.totalWalletBalance || 0);
  const budgetLeftAmount = totalBudgetLimit - totalMonthExpense;
  const isOverBudgetLimit = totalBudgetLimit > 0 && budgetLeftAmount < 0;

  const smartTips = useMemo(
    () =>
      buildSmartTips({
        month,
        year,
        totalIncome: totalMonthIncome,
        totalExpense: totalMonthExpense,
        totalBudgetLimit,
        totalWalletBalance,
        topCategory: breakdownTopCategory
          ? {
              id: breakdownTopCategory.id,
              name: breakdownTopCategory.name,
              total: breakdownTopCategory.total,
              count: breakdownTopCategory.count,
            }
          : null,
        primaryGoal,
      }),
    [
      month,
      year,
      totalMonthIncome,
      totalMonthExpense,
      totalBudgetLimit,
      totalWalletBalance,
      breakdownTopCategory,
      primaryGoal,
    ]
  );
  const activeSmartTip = smartTips[tipOffset % smartTips.length];

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Authenticating session..." theme="rose" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const currentSortKey = `${sortBy}-${sortOrder}` as SortOption;
  const isNonDefaultSort = currentSortKey !== 'date-desc';
  const activeFilterCount =
    (selectedWallet !== 'ALL' ? 1 : 0) +
    selectedCategories.length +
    (isNonDefaultSort ? 1 : 0);

  const selectedWalletLabel =
    selectedWallet === 'ALL'
      ? 'All Wallets'
      : accounts.find((a) => a.id === selectedWallet)?.name || 'Wallet';

  const selectedCategoryLabel =
    selectedCategories.length === 0
      ? 'All Categories'
      : selectedCategories.length === 1
      ? expenseCategories.find((c) => c.id === selectedCategories[0])?.name ||
        breakdownItems.find((b) => b.id === selectedCategories[0])?.name ||
        '1 Category'
      : `${selectedCategories.length} Categories`;

  const hasAnyActiveFilter =
    !!searchTerm || selectedWallet !== 'ALL' || selectedCategories.length > 0;

  const activeMobileBreakdownItem =
    selectedCategories.length === 1
      ? breakdownItems.find((b) => b.id === selectedCategories[0]) || null
      : null;

  const visibleLegendItems = showAllLegend ? breakdownItems : breakdownItems.slice(0, 6);
  const hiddenLegendCount = Math.max(0, breakdownItems.length - 6);

  return (
    <div className="space-y-4 md:space-y-5 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mt-4 sm:-mt-6 md:mt-0 -mx-5 px-5 py-2 bg-white/65 dark:bg-[#050714]/65 backdrop-blur-md border-b border-white/50 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none md:border-b-0 md:dark:border-b-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Expense
            </h1>
            <InfoTooltip content="Track and categorize every outgoing transaction across your cash and digital accounts." />
          </div>
          {/* Subtitle dropped on mobile since top month switcher already sets active month */}
          <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            All outgoing transactions for{' '}
            <strong className="text-[#080E49] dark:text-slate-200">
              {currentMonthName} {year}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              loadTransactions(true);
              refreshData();
              advanceTip();
            }}
            disabled={isRefreshing || loading}
            title="Refresh expenses data"
            aria-label="Refresh expenses data"
            className="w-9 h-9 md:w-auto md:h-auto md:p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="py-2 px-3.5 md:py-2.5 md:px-4 bg-[#BE123C] hover:bg-[#9F1239] text-white font-semibold rounded-full text-xs md:text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap active:scale-[0.98]"
          >
            <ArrowUp className="w-4 h-4 flex-shrink-0" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* 2 & 3. Top Summary: 3 Boxes (Total expense, Left to spend / Over Limit, Smart Tip) + Expense breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* MOBILE Combined 3-Box Summary Card (matching Budget, Income, Goals) */}
        <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total expense
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-300 tabular-nums">
                {filteredTransactions.length}{' '}
                {filteredTransactions.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
            <div className="text-3xl font-black text-[#BE123C] dark:text-rose-400 tracking-tight tabular-nums mt-1.5">
              {formatMMK(totalFilteredExpense)}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#E7E9F2] dark:border-[#1C2242] grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {totalBudgetLimit > 0
                  ? isOverBudgetLimit
                    ? 'Over Limit'
                    : 'Left to spend'
                  : 'Budget limit'}
              </div>
              {totalBudgetLimit > 0 ? (
                <>
                  <div
                    className={`text-base font-black mt-0.5 tabular-nums whitespace-nowrap ${
                      isOverBudgetLimit
                        ? 'text-[#BE123C] dark:text-rose-400'
                        : 'text-[#0F766E] dark:text-teal-400'
                    }`}
                  >
                    {formatMMK(Math.abs(budgetLeftAmount))}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                    Limit: {formatMMK(totalBudgetLimit)}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push('/budgets')}
                  className="text-xs font-semibold text-[#3B49DF] dark:text-[#8D9AFA] mt-1 hover:underline"
                >
                  Set limit →
                </button>
              )}
            </div>

            <div className="border-l border-[#E7E9F2] dark:border-[#1C2242] pl-3 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center space-x-1 min-w-0">
                  <Sparkles className="w-3 h-3 text-[#3B49DF] dark:text-[#8D9AFA] flex-shrink-0" />
                  <span className="truncate">{activeSmartTip.title}</span>
                </div>
                {smartTips.length > 1 && (
                  <button
                    type="button"
                    onClick={advanceTip}
                    aria-label="Next smart tip"
                    className="p-0.5 rounded-full text-slate-400 hover:text-[#080E49] dark:hover:text-white flex-shrink-0 touch-manipulation"
                  >
                    <RotateCw className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => router.push(activeSmartTip.href)}
                className="text-left mt-1 group"
              >
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-3">
                  {activeSmartTip.message}
                </p>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#3B49DF] dark:text-[#8D9AFA] mt-1">
                  <span>{activeSmartTip.actionLabel}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* DESKTOP 3 Stacked Summary Cards (matching Budget & Goals) */}
        <div className="hidden lg:grid lg:col-span-5 grid-cols-1 gap-3.5">
          {/* Box 1: Total expense */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total expense
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-300 tabular-nums">
                {searchAndWalletFiltered.length}{' '}
                {searchAndWalletFiltered.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
            <div className="text-2xl font-black text-[#BE123C] dark:text-rose-400 tracking-tight tabular-nums mt-1.5">
              {formatMMK(breakdownTotal)}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              {searchTerm || selectedWallet !== 'ALL'
                ? `Filtered total in ${currentMonthName}`
                : `Total spent in ${currentMonthName} ${year}`}
            </p>
          </div>

          {/* Box 2: Left to spend / Over Limit */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {totalBudgetLimit > 0
                  ? isOverBudgetLimit
                    ? 'Over Limit'
                    : 'Left to spend'
                  : 'Budget limit'}
              </span>
              {totalBudgetLimit > 0 && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                    isOverBudgetLimit
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-300'
                      : 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                  }`}
                >
                  {isOverBudgetLimit ? 'Exceeded' : 'On track'}
                </span>
              )}
            </div>
            {totalBudgetLimit > 0 ? (
              <>
                <div
                  className={`text-2xl font-black tracking-tight tabular-nums mt-1.5 ${
                    isOverBudgetLimit
                      ? 'text-[#BE123C] dark:text-rose-400'
                      : 'text-[#0F766E] dark:text-teal-400'
                  }`}
                >
                  {formatMMK(Math.abs(budgetLeftAmount))}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                  Planned limit: {formatMMK(totalBudgetLimit)}
                </p>
              </>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-300 dark:text-slate-600 mt-1.5">
                  Not set
                </div>
                <button
                  type="button"
                  onClick={() => router.push('/budgets')}
                  className="text-xs font-semibold text-[#3B49DF] dark:text-[#8D9AFA] mt-1 hover:underline self-start"
                >
                  Set monthly budget →
                </button>
              </>
            )}
          </div>

          {/* Box 3: Smart Rotating Saving Nudge */}
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Sparkles className="w-3.5 h-3.5 text-[#3B49DF] dark:text-[#8D9AFA]" />
                <span>{activeSmartTip.title}</span>
              </div>
              {smartTips.length > 1 && (
                <button
                  type="button"
                  onClick={advanceTip}
                  title="Show next tip"
                  aria-label="Show next tip"
                  className="p-1 rounded-full text-slate-400 hover:text-[#080E49] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-xs font-medium text-[#080E49] dark:text-slate-200 mt-2 leading-relaxed">
              {activeSmartTip.message}
            </p>
            <button
              type="button"
              onClick={() => router.push(activeSmartTip.href)}
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#3B49DF] dark:text-[#8D9AFA] hover:underline self-start"
            >
              <span>{activeSmartTip.actionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Desktop Expense breakdown Donut */}
        <div className="hidden lg:flex lg:col-span-7">
          <SegmentedDonutCard
            title="Expense breakdown"
            subtitle={
              searchTerm || selectedWallet !== 'ALL'
                ? 'Filtered spending share'
                : `Spending by category in ${currentMonthName}`
            }
            items={mobileDonutItems}
            centerLabel="Total spent"
            totalOverride={breakdownTotal}
            emptyText={`No expenses recorded in ${currentMonthName} yet.`}
            selectedId={selectedCategories.length === 1 ? selectedCategories[0] : null}
            onSelectItem={(id) => setSelectedCategories(id ? [id] : [])}
            topStrip={
              breakdownTopCategory ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-semibold text-[#080E49] dark:text-slate-100 tabular-nums max-w-full">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: breakdownTopCategory.color || '#BE123C' }}
                  />
                  <span className="truncate">
                    Top: {breakdownTopCategory.name} ({breakdownTopCategory.count}) ·{' '}
                    {formatMMK(breakdownTopCategory.total)} · {breakdownTopPct}% share
                  </span>
                </div>
              ) : undefined
            }
            className="w-full"
            heightClass="h-44 sm:h-48"
          />
        </div>

        {/* 3. Mobile Expense breakdown Card (with absorbed Top category strip + clickable legend synced with filter) */}
        <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
                Expense breakdown
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                {searchTerm || selectedWallet !== 'ALL'
                  ? 'Filtered spending share'
                  : `Spending by category in ${currentMonthName}`}
              </p>
            </div>
            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="text-[11px] font-semibold text-[#BE123C] dark:text-rose-400 hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>

          {/* Pill-Rounded Interactive Donut Ring */}
          <div className="flex flex-col items-center gap-2">
            <SegmentedDonutRing
              items={mobileDonutItems}
              centerLabel="Total spent"
              totalOverride={breakdownTotal}
              sizeClass="h-44 w-44"
              activeId={selectedCategories.length === 1 ? selectedCategories[0] : null}
              onSliceClick={(item) => toggleLegendCategory(item.id)}
              showHoverTooltip={false}
            />

            {/* Mobile Tap-to-Reveal Exact MMK Readout */}
            {activeMobileBreakdownItem && (
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-bold text-[#080E49] dark:text-white tabular-nums max-w-full"
              >
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: activeMobileBreakdownItem.color }}
                />
                <span className="truncate">{activeMobileBreakdownItem.name}</span>
                <span className="text-slate-400">·</span>
                <span className="whitespace-nowrap">{formatMMK(activeMobileBreakdownItem.total)}</span>
                {breakdownTotal > 0 && (
                  <span className="text-slate-400 font-semibold">
                    ({Math.round((activeMobileBreakdownItem.total / breakdownTotal) * 100)}%)
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Absorbed Top category compact strip right above the legend */}
          {breakdownTopCategory && (
            <button
              type="button"
              onClick={() => toggleLegendCategory(breakdownTopCategory.id)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-2xl border text-left transition-colors ${
                selectedCategories.includes(breakdownTopCategory.id)
                  ? 'bg-[#F3F4FF] dark:bg-[#141936] border-[#3B49DF]/40'
                  : 'bg-[#F6F7FB] dark:bg-[#141936]/70 border-[#E7E9F2] dark:border-[#1C2242]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: breakdownTopCategory.color }}
              />
              <span className="text-[11px] font-semibold text-[#080E49] dark:text-slate-100 truncate tabular-nums">
                {breakdownTopCategory.name} ({breakdownTopCategory.count}) ·{' '}
                {formatMMK(breakdownTopCategory.total)} · {breakdownTopPct}% share
              </span>
            </button>
          )}

          {/* Interactive Synced Legend */}
          {breakdownItems.length > 0 ? (
            <div className="space-y-1.5">
              <div
                className={`space-y-1.5 ${
                  showAllLegend ? 'max-h-[192px] overflow-y-auto pr-1' : ''
                }`}
              >
                {visibleLegendItems.map((item) => {
                  const pct =
                    breakdownTotal > 0 ? Math.round((item.total / breakdownTotal) * 100) : 0;
                  const isSelected = selectedCategories.includes(item.id);
                  const isDimmed = selectedCategories.length > 0 && !isSelected;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleLegendCategory(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-all ${
                        isSelected
                          ? 'bg-[#F3F4FF] dark:bg-[#141936] ring-1 ring-[#3B49DF]/40'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                      } ${isDimmed ? 'opacity-50' : 'opacity-100'}`}
                    >
                      <span className="flex items-center space-x-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.color }}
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

              {hiddenLegendCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllLegend((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#3B49DF] dark:text-[#8D9AFA] pl-2.5 pt-0.5 hover:underline"
                >
                  {showAllLegend ? 'Show less' : `+${hiddenLegendCount} more`}
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-2">
              No expenses recorded in {currentMonthName} yet.
            </p>
          )}
        </div>
      </div>

      {/* 4. Mobile Search + Upgraded Quick-Filter Pills Bar */}
      <div className="md:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-3.5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-2.5">
        {/* Search Input + Filter Button */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search description, category, or wallet..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-8 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl text-xs text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:outline-none transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 rounded-full"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={openFilterSheet}
            aria-label="Open filters"
            className={`relative w-10 h-10 rounded-2xl border flex items-center justify-center flex-shrink-0 transition-colors ${
              activeFilterCount > 0
                ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-[#080E49] dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#BE123C] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0B0F26] tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Horizontal Scrollable Quick-Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={openFilterSheet}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
              selectedWallet !== 'ALL'
                ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Wallet className="w-3 h-3" />
            <span>{selectedWalletLabel}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          <button
            type="button"
            onClick={openFilterSheet}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
              selectedCategories.length > 0
                ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Tag className="w-3 h-3" />
            <span>{selectedCategoryLabel}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          <button
            type="button"
            onClick={openFilterSheet}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
              isNonDefaultSort
                ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
            }`}
          >
            <ArrowUpDown className="w-3 h-3" />
            <span>{SORT_LABELS[currentSortKey]}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
        </div>
      </div>

      {/* Desktop Filter, Search, and Sort Toolbar (Unchanged V1) */}
      <div className="hidden md:block bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242] space-y-3 transition-colors">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search description, category, or wallet..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242]/80 focus:bg-white dark:focus:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs sm:text-sm text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                title="Clear search query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-shrink-0">
            <div className="relative">
              <Wallet className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedWallet}
                onChange={(e) => setSelectedWallet(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242]/80 focus:bg-white dark:focus:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs sm:text-sm font-medium text-[#080E49] dark:text-slate-200 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none transition-all cursor-pointer appearance-none truncate"
              >
                <option value="ALL" className="dark:bg-[#0B0F26]">All Wallets</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                    {acc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <Tag className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCategories.length === 1 ? selectedCategories[0] : 'ALL'}
                onChange={(e) =>
                  setSelectedCategories(e.target.value === 'ALL' ? [] : [e.target.value])
                }
                className="w-full pl-9 pr-8 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242]/80 focus:bg-white dark:focus:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs sm:text-sm font-medium text-[#080E49] dark:text-slate-200 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none transition-all cursor-pointer appearance-none truncate"
              >
                <option value="ALL" className="dark:bg-[#0B0F26]">All Categories</option>
                {expenseCategories.map((cat) => (
                  <option key={cat.id} value={cat.id} className="dark:bg-[#0B0F26]">
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <ArrowUpDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={currentSortKey}
                onChange={(e) => {
                  const [field, order] = e.target.value.split('-') as [
                    'date' | 'amount',
                    'asc' | 'desc',
                  ];
                  setSortBy(field);
                  setSortOrder(order);
                }}
                className="w-full pl-9 pr-8 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242]/80 focus:bg-white dark:focus:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs sm:text-sm font-medium text-[#080E49] dark:text-slate-200 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none transition-all cursor-pointer appearance-none truncate"
              >
                <option value="date-desc" className="dark:bg-[#0B0F26]">Date (Newest first)</option>
                <option value="date-asc" className="dark:bg-[#0B0F26]">Date (Oldest first)</option>
                <option value="amount-desc" className="dark:bg-[#0B0F26]">Amount (Highest first)</option>
                <option value="amount-asc" className="dark:bg-[#0B0F26]">Amount (Lowest first)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {hasAnyActiveFilter && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400 flex-wrap gap-1">
              <span>Active filters:</span>
              {searchTerm && (
                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 font-medium px-2 py-0.5 rounded-md">
                  Search: &quot;{searchTerm}&quot;
                </span>
              )}
              {selectedWallet !== 'ALL' && (
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded-md">
                  Wallet: {accounts.find((a) => a.id === selectedWallet)?.name}
                </span>
              )}
              {selectedCategories.length > 0 && (
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded-md">
                  Category: {selectedCategoryLabel}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedWallet('ALL');
                setSelectedCategories([]);
              }}
              className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 flex items-center space-x-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear all</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Recorded transactions List */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
            Recorded transactions
          </h2>
          <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
            {sortedTransactions.length} of {transactions.length} expenses
          </span>
        </div>

        {loading && transactions.length === 0 ? (
          <ProgressLoading message="Fetching expense transactions..." theme="rose" />
        ) : sortedTransactions.length > 0 ? (
          <>
            {/* Desktop Table View (Unchanged V1) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E7E9F2] dark:border-[#1C2242]">
                  <tr>
                    <th
                      onClick={() => handleToggleSort('date')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none group"
                      title="Click to sort by Date"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span className={sortBy === 'date' ? 'text-rose-600 dark:text-rose-400' : ''}>
                          Date
                        </span>
                        {sortBy === 'date' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                        )}
                      </div>
                    </th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Account / Wallet</th>
                    <th className="px-6 py-3.5">Description</th>
                    <th
                      onClick={() => handleToggleSort('amount')}
                      className="px-6 py-3.5 text-right cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none group"
                      title="Click to sort by Amount"
                    >
                      <div className="flex items-center justify-end space-x-1.5">
                        <span className={sortBy === 'amount' ? 'text-rose-600 dark:text-rose-400' : ''}>
                          Amount
                        </span>
                        {sortBy === 'amount' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                        )}
                      </div>
                    </th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
                  {sortedTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors ${
                        smashingTxId === tx.id
                          ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                          : ''
                      }`}
                    >
                      <td className="px-6 py-4 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTime(tx.date)}
                      </td>
                      <td className="px-6 py-4">
                        <CategoryBadge
                          name={tx.category?.name || 'General Expense'}
                          icon={tx.category?.icon}
                          color={tx.category?.color}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <WalletBadge
                          name={tx.account?.name}
                          type={tx.account?.type}
                          color={tx.account?.color}
                          icon={tx.account?.icon}
                        />
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                        {tx.description || '-'}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-[#BE123C] dark:text-rose-400 tabular-nums whitespace-nowrap">
                        -{formatMMK(tx.amount)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => setEditingTx(tx)}
                            title="Edit expense details"
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            title="Delete expense"
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Clean Tap-to-Open Row List (room for long Burmese & English notes) */}
            <div className="md:hidden divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
              {sortedTransactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setActionSheetTx(tx)}
                  className={`w-full text-left px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-[#F6F7FB]/80 dark:hover:bg-[#141936]/60 active:bg-[#ECEEF6]/70 dark:active:bg-[#1C2242]/60 transition-colors ${
                    smashingTxId === tx.id
                      ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                      : ''
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <CategoryBadge
                        name={tx.category?.name || 'General Expense'}
                        icon={tx.category?.icon}
                        color={tx.category?.color}
                        size="xs"
                      />
                      <WalletBadge
                        name={tx.account?.name}
                        type={tx.account?.type}
                        color={tx.account?.color}
                        icon={tx.account?.icon}
                        size="xs"
                      />
                    </div>
                    {tx.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 break-words">
                        {tx.description}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {formatDateTime(tx.date)}
                    </p>
                  </div>

                  <span className="text-sm font-bold text-[#BE123C] dark:text-rose-400 tabular-nums whitespace-nowrap pt-0.5 flex-shrink-0">
                    - {formatMMK(tx.amount)}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-16 space-y-3 px-4">
            <Receipt className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No expenses found
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              You haven&apos;t logged any expenses matching this criteria for {currentMonthName}.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="py-2.5 px-4 bg-[#BE123C] hover:bg-[#9F1239] text-white font-semibold text-xs rounded-full transition-colors inline-flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Expense</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Filter & Sort Bottom Sheet */}
      {isFilterSheetOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setIsFilterSheetOpen(false)}
          >
            <div
              className="w-full max-h-[82vh] bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl flex flex-col animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag Handle & Header */}
              <div className="px-5 pt-3 pb-3 border-b border-[#E7E9F2] dark:border-[#1C2242] flex-shrink-0">
                <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mb-3" />
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#080E49] dark:text-white">
                    Filter &amp; Sort
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsFilterSheetOpen(false)}
                    aria-label="Close filters"
                    className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] flex items-center justify-center text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Filter Sections */}
              <div className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
                {/* Wallet */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Wallet
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftWallet('ALL')}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                        draftWallet === 'ALL'
                          ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                          : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      All Wallets
                    </button>
                    {accounts.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setDraftWallet(acc.id)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                          draftWallet === acc.id
                            ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                            : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {acc.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Categories (Multi-select) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Categories
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {draftCategories.length === 0
                        ? 'All selected'
                        : `${draftCategories.length} selected`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftCategories([])}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                        draftCategories.length === 0
                          ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                          : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      All Categories
                    </button>
                    {expenseCategories.map((cat) => {
                      const active = draftCategories.includes(cat.id);
                      const catHex = normalizeLegacyColor(cat.color, '#BE123C');
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleDraftCategory(cat.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                              : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full flex-shrink-0"
                            style={{ backgroundColor: active ? '#FFFFFF' : catHex }}
                          />
                          <span>{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sort Order */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Sort order
                  </div>
                  <div className="space-y-1.5">
                    {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => {
                      const active = draftSort === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDraftSort(key)}
                          className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#F3F4FF] dark:bg-[#141936] border-[#3B49DF]/40 text-[#080E49] dark:text-white'
                              : 'bg-white dark:bg-[#0B0F26] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span>{SORT_LABELS[key]}</span>
                          {active && (
                            <Check className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sticky Reset / Apply Footer */}
              <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E7E9F2] dark:border-[#1C2242] flex items-center gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleResetDraftFilters}
                  className="flex-1 py-3 rounded-full border border-[#E7E9F2] dark:border-[#1C2242] text-xs font-bold text-[#080E49] dark:text-slate-200 hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleApplyFilters}
                  className="flex-1 py-3 rounded-full bg-[#080E49] dark:bg-[#3B49DF] hover:bg-[#10185F] dark:hover:bg-[#2F3CC7] text-xs font-bold text-white transition-colors"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Transaction Tap-to-Open Action Sheet */}
      {actionSheetTx &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetTx(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />

              {/* Full Transaction Details */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <CategoryBadge
                      name={actionSheetTx.category?.name || 'General Expense'}
                      icon={actionSheetTx.category?.icon}
                      color={actionSheetTx.category?.color}
                    />
                    <div className="flex items-center space-x-2 flex-wrap">
                      <WalletBadge
                        name={actionSheetTx.account?.name}
                        type={actionSheetTx.account?.type}
                        color={actionSheetTx.account?.color}
                        icon={actionSheetTx.account?.icon}
                        size="xs"
                      />
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {formatDateTime(actionSheetTx.date)}
                      </span>
                    </div>
                  </div>
                  <div className="text-lg font-black text-[#BE123C] dark:text-rose-400 tabular-nums whitespace-nowrap">
                    - {formatMMK(actionSheetTx.amount)}
                  </div>
                </div>

                {actionSheetTx.description && (
                  <div className="p-3.5 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {actionSheetTx.description}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetTx;
                    setActionSheetTx(null);
                    setEditingTx(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] text-sm font-bold text-[#080E49] dark:text-white flex items-center justify-center space-x-2 transition-colors"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = actionSheetTx.id;
                    setActionSheetTx(null);
                    handleDelete(targetId);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center space-x-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionSheetTx(null)}
                  className="w-full py-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Add Expense Modal */}
      <AddExpenseModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => {
          loadTransactions(true);
        }}
      />

      {/* Edit Expense Modal */}
      <EditExpenseModal
        transaction={editingTx}
        isOpen={!!editingTx}
        onClose={() => setEditingTx(null)}
        onSuccess={() => {
          loadTransactions(true);
        }}
      />

      {/* Delete Expense Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!deletingTxId}
        title="Delete Expense"
        description="Are you sure you want to delete this expense?"
        warningTitle="Wallet Refund"
        warningText="The expense amount will be added back to your wallet balance."
        confirmLabel="Delete Expense"
        isDeleting={isDeletingTx}
        error={deleteTxError}
        onClose={() => {
          if (!isDeletingTx) setDeletingTxId(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
