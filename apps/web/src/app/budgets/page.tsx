'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  PieChart as PieChartIcon,
  Check,
  Edit2,
  AlertTriangle,
  Plus,
  X,
  Trash2,
  RotateCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ShieldAlert,
  PiggyBank,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { SetBudgetModal, BudgetCategoryItem } from '../../components/SetBudgetModal';
import { InfoTooltip } from '../../components/InfoTooltip';
import { CategoryBadge, CategoryIcon, CATEGORY_ICON_PRESETS } from '../../components/CategoryIcon';
import { SegmentedDonutCard } from '../../components/SegmentedDonutCard';
import { BRAND_PRESET_COLORS, normalizeLegacyColor } from '../../lib/colorPalette';
import api from '../../lib/api';

const PRESET_COLORS = BRAND_PRESET_COLORS;

type BudgetSortKey = 'plannedAmount' | 'actualExpense' | 'diff' | 'categoryName';
type SortOrder = 'asc' | 'desc';
type BudgetSortOption =
  | 'plannedAmount-desc'
  | 'plannedAmount-asc'
  | 'actualExpense-desc'
  | 'actualExpense-asc'
  | 'diff-asc'
  | 'diff-desc'
  | 'categoryName-asc'
  | 'categoryName-desc';
type StatusFilter = 'ALL' | 'EXCEEDED' | 'NEAR' | 'ON_TRACK';

const SORT_LABELS: Record<BudgetSortOption, string> = {
  'plannedAmount-desc': 'Budget - Highest first',
  'plannedAmount-asc': 'Budget - Lowest first',
  'actualExpense-desc': 'Spent - Highest first',
  'actualExpense-asc': 'Spent - Lowest first',
  'diff-asc': 'Remaining - Lowest / Exceeded',
  'diff-desc': 'Remaining - Highest left',
  'categoryName-asc': 'Category - A → Z',
  'categoryName-desc': 'Category - Z → A',
};

const STATUS_LABELS: Record<StatusFilter, string> = {
  ALL: 'All Status',
  EXCEEDED: 'Exceeded Limit',
  NEAR: 'Near Limit',
  ON_TRACK: 'On Track',
};

function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

export default function BudgetsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    month,
    year,
    insights,
    refreshData,
    categories: allCategories,
    getCachedBudgets,
    setCachedBudgets,
  } = useFinance();

  const [budgetData, setBudgetData] = useState<any>(() => {
    return (
      getCachedBudgets(month, year) || {
        summary: { totalPlannedBudget: 0, totalActualExpense: 0, totalRemainingDiff: 0 },
        categories: [],
      }
    );
  });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Set Budget Modal State
  const [editingCategory, setEditingCategory] = useState<BudgetCategoryItem | null>(null);

  // Sorting and Filtering State
  const [sortBy, setSortBy] = useState<BudgetSortKey>('plannedAmount');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [showAllLegend, setShowAllLegend] = useState(false);

  // Collapsible Banner State (mobile)
  const [isBannerCollapsed, setIsBannerCollapsed] = useState(false);

  // Mobile Filter Bottom Sheet State
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [draftSort, setDraftSort] = useState<BudgetSortOption>('plannedAmount-desc');
  const [draftStatus, setDraftStatus] = useState<StatusFilter>('ALL');

  // Mobile Category Action Sheet State
  const [actionSheetCat, setActionSheetCat] = useState<any | null>(null);

  // Add Custom Budget Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [mode, setMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [selectedExistingCategoryId, setSelectedExistingCategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [customPlannedAmount, setCustomPlannedAmount] = useState('');
  const [customColor, setCustomColor] = useState<string>('#080E49');
  const [customIcon, setCustomIcon] = useState('Tag');
  const [addLoading, setAddLoading] = useState(false);

  // Reset & Remove Budget confirmation states
  const [categoryToReset, setCategoryToReset] = useState<{ id: string; name: string } | null>(null);
  const [isResettingItem, setIsResettingItem] = useState(false);
  const [categoryToRemove, setCategoryToRemove] = useState<{ id: string; name: string } | null>(null);
  const [isRemovingCategory, setIsRemovingCategory] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [smashingCategoryId, setSmashingCategoryId] = useState<string | null>(null);
  const [hiddenCategoryIds, setHiddenCategoryIds] = useState<string[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    try {
      if (localStorage.getItem('montra-budget-banner-collapsed') === 'true') {
        setIsBannerCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleBannerCollapsed = () => {
    setIsBannerCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('montra-budget-banner-collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const loadBudgets = async (forceRefresh = false) => {
    if (!user) return;

    const cached = getCachedBudgets(month, year);
    if (cached && !forceRefresh) {
      setBudgetData(cached);
      return;
    }

    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get(`/budgets?month=${month}&year=${year}`);
      setBudgetData(res.data);
      setCachedBudgets(res.data, month, year);
    } catch (err) {
      console.error('Failed to load budgets:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const cached = getCachedBudgets(month, year);
    if (cached) {
      setBudgetData(cached);
    } else {
      loadBudgets(false);
    }
  }, [user, month, year]);

  // Refresh when a transaction is logged from the mobile bottom bar '+' button
  useEffect(() => {
    const handleGlobalUpdate = () => loadBudgets(true);
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [user, month, year]);

  const openFilterSheet = () => {
    setDraftSort(`${sortBy}-${sortOrder}` as BudgetSortOption);
    setDraftStatus(statusFilter);
    setIsFilterSheetOpen(true);
  };

  const handleApplyFilters = () => {
    const [field, order] = draftSort.split('-') as [BudgetSortKey, SortOrder];
    setSortBy(field);
    setSortOrder(order);
    setStatusFilter(draftStatus);
    setIsFilterSheetOpen(false);
  };

  const handleResetDraftFilters = () => {
    setDraftSort('plannedAmount-desc');
    setDraftStatus('ALL');
  };

  const toggleLegendCategory = (catId: string) => {
    setSelectedCategoryFilter((prev) => (prev === catId ? null : catId));
  };

  const handleConfirmReset = async () => {
    if (!categoryToReset) return;
    setIsResettingItem(true);
    try {
      await api.delete(`/budgets/items/${categoryToReset.id}?month=${month}&year=${year}`);
      const resetName = categoryToReset.name;
      setCategoryToReset(null);
      showToast(`Budget reset to 0 for ${resetName}`, 'delete');
      await loadBudgets(true);
      refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset budget amount.');
    } finally {
      setIsResettingItem(false);
    }
  };

  const handleConfirmRemoveCategory = async () => {
    if (!categoryToRemove) return;
    const { id, name } = categoryToRemove;
    setIsRemovingCategory(true);
    setRemoveError(null);
    try {
      await api.delete(`/categories/${id}`);
      setCategoryToRemove(null);
      setIsRemovingCategory(false);
      setSmashingCategoryId(id);
      showToast(`Removed "${name}" budget category`, 'delete');
      setTimeout(() => {
        setHiddenCategoryIds((prev) => [...prev, id]);
        setSmashingCategoryId(null);
        loadBudgets(true);
        refreshData();
      }, 380);
    } catch (err: any) {
      setRemoveError(err.response?.data?.message || 'Failed to remove budget category.');
      setIsRemovingCategory(false);
    }
  };

  const handleToggleSort = (key: BudgetSortKey) => {
    if (sortBy === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortOrder(key === 'categoryName' ? 'asc' : 'desc');
    }
  };

  const exceededCount = useMemo(() => {
    return (budgetData?.categories || []).filter(
      (cat: any) =>
        !hiddenCategoryIds.includes(cat.categoryId) &&
        cat.actualExpense > cat.plannedAmount &&
        cat.plannedAmount > 0
    ).length;
  }, [budgetData?.categories, hiddenCategoryIds]);

  // Filtered and Sorted Categories
  const filteredAndSortedCategories = useMemo(() => {
    const list = (budgetData?.categories || []).filter((cat: any) => {
      if (hiddenCategoryIds.includes(cat.categoryId)) return false;
      if (selectedCategoryFilter && cat.categoryId !== selectedCategoryFilter) return false;
      if (statusFilter === 'EXCEEDED') {
        if (!(cat.actualExpense > cat.plannedAmount && cat.plannedAmount > 0)) return false;
      } else if (statusFilter === 'NEAR') {
        if (!(cat.plannedAmount > 0 && cat.percentageUsed > 80 && cat.actualExpense <= cat.plannedAmount)) {
          return false;
        }
      } else if (statusFilter === 'ON_TRACK') {
        if (!(cat.plannedAmount > 0 && cat.percentageUsed <= 80)) return false;
      }
      if (!searchTerm.trim()) return true;
      return cat.categoryName.toLowerCase().includes(searchTerm.trim().toLowerCase());
    });

    return [...list].sort((a: any, b: any) => {
      const valA = a[sortBy];
      const valB = b[sortBy];

      if (typeof valA === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      return sortOrder === 'asc' ? (valA ?? 0) - (valB ?? 0) : (valB ?? 0) - (valA ?? 0);
    });
  }, [
    budgetData?.categories,
    hiddenCategoryIds,
    selectedCategoryFilter,
    statusFilter,
    searchTerm,
    sortBy,
    sortOrder,
  ]);

  const handleCreateCustomBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const planned = parseFloat(customPlannedAmount.replace(/,/g, ''));
    if (isNaN(planned) || planned < 0) return;

    setAddLoading(true);
    try {
      if (mode === 'NEW') {
        if (!customCategoryName.trim()) return;
        await api.post('/budgets/custom', {
          month,
          year,
          categoryName: customCategoryName.trim(),
          color: customColor,
          icon: customIcon,
          plannedAmount: planned,
        });
      } else {
        if (!selectedExistingCategoryId) return;
        await api.post('/budgets/items', {
          month,
          year,
          categoryId: selectedExistingCategoryId,
          plannedAmount: planned,
        });
      }

      setIsAddModalOpen(false);
      setCustomCategoryName('');
      setCustomPlannedAmount('');
      setSelectedExistingCategoryId('');
      showToast('Budget limit added', 'success');
      await loadBudgets(true);
      refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add custom budget.');
    } finally {
      setAddLoading(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Authenticating session..." theme="indigo" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const existingCategories = allCategories.filter((c) => c.type === 'EXPENSE');
  const totalPlanned = Number(budgetData.summary?.totalPlannedBudget || 0);
  const totalActual = Number(budgetData.summary?.totalActualExpense || 0);
  const totalRemaining = Number(budgetData.summary?.totalRemainingDiff || 0);
  const rawOverallPct = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;

  const budgetDonutItems = (budgetData.categories || [])
    .filter((cat: any) => !hiddenCategoryIds.includes(cat.categoryId) && Number(cat.plannedAmount) > 0)
    .map((cat: any) => ({
      id: cat.categoryId,
      name: cat.categoryName,
      value: Number(cat.plannedAmount),
      color: normalizeLegacyColor(cat.color, '#080E49'),
      countLabel: `${cat.percentageUsed}% used`,
    }))
    .sort((a: any, b: any) => b.value - a.value);

  const mobileChartData =
    budgetDonutItems.length > 0
      ? budgetDonutItems
      : [{ id: '__empty__', name: 'Empty', value: 1, color: '#ECEEF6' }];

  const visibleLegendItems = showAllLegend ? budgetDonutItems : budgetDonutItems.slice(0, 6);
  const hiddenLegendCount = Math.max(0, budgetDonutItems.length - 6);

  const currentSortKey = `${sortBy}-${sortOrder}` as BudgetSortOption;
  const isNonDefaultSort = currentSortKey !== 'plannedAmount-desc';
  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (selectedCategoryFilter ? 1 : 0) +
    (isNonDefaultSort ? 1 : 0);

  const selectedCategoryName = selectedCategoryFilter
    ? (budgetData.categories || []).find((c: any) => c.categoryId === selectedCategoryFilter)
        ?.categoryName || 'Category'
    : null;

  const hasWarningBanner =
    (insights?.coachMetrics?.totalReserveDraws || 0) > 0 || budgetData.summary.totalRemainingDiff < 0;

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mx-5 px-5 py-2.5 bg-[#F6F7FB]/95 dark:bg-[#050714]/95 backdrop-blur-md border-b border-[#E7E9F2]/60 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none md:border-b-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Budget
            </h1>
            <InfoTooltip content="Set a monthly spending limit for each category and see how much budget is left." />
          </div>
          {/* Subtitle dropped on mobile since top month switcher already sets active month */}
          <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Spending limits for{' '}
            <strong className="text-[#080E49] dark:text-slate-200">
              {currentMonthName} {year}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              loadBudgets(true);
              refreshData();
            }}
            disabled={isRefreshing || loading}
            title="Refresh budget allocations"
            aria-label="Refresh budget allocations"
            className="w-9 h-9 md:w-auto md:h-auto md:p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('NEW');
              setIsAddModalOpen(true);
            }}
            className="py-2 px-3.5 md:py-2.5 md:px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-xs md:text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            <span>Add Budget</span>
          </button>
        </div>
      </div>

      {/* 2 & 3. Top Summary: Planned Summary Card + Budget Allocation Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* 2. MOBILE Combined Planned Summary Card (absorbing Spent and Left) */}
        <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Planned
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
                {rawOverallPct}% used
              </span>
            </div>
            <div className="text-3xl font-black text-[#080E49] dark:text-white mt-1.5 tracking-tight tabular-nums">
              {formatMMK(totalPlanned)}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#E7E9F2] dark:border-[#1C2242] grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Spent
              </div>
              <div className="text-base font-black text-[#BE123C] dark:text-rose-400 mt-0.5 tabular-nums">
                {formatMMK(totalActual)}
              </div>
            </div>
            <div className="border-l border-[#E7E9F2] dark:border-[#1C2242] pl-3">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Left
              </div>
              <div
                className={`text-base font-black mt-0.5 tabular-nums ${
                  totalRemaining >= 0
                    ? 'text-[#0F766E] dark:text-teal-400'
                    : 'text-[#BE123C] dark:text-rose-400'
                }`}
              >
                {totalRemaining < 0
                  ? `- ${formatMMK(Math.abs(totalRemaining))}`
                  : formatMMK(totalRemaining)}
              </div>
            </div>
          </div>
        </div>

        {/* DESKTOP 3 Separate KPI Cards (Unchanged V1) */}
        <div className="hidden lg:grid lg:col-span-5 grid-cols-1 gap-3.5">
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Planned</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
                {rawOverallPct}% used
              </span>
            </div>
            <div className="text-2xl font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
              {formatMMK(totalPlanned)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Spent</div>
            <div className="text-2xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tabular-nums">
              {formatMMK(totalActual)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Left</div>
            <div
              className={`text-2xl font-black mt-1.5 tabular-nums ${
                totalRemaining >= 0
                  ? 'text-[#0F766E] dark:text-teal-400'
                  : 'text-[#BE123C] dark:text-rose-400'
              }`}
            >
              {formatMMK(totalRemaining)}
            </div>
          </div>
        </div>

        {/* DESKTOP Budget allocation Donut (Unchanged V1) */}
        <div className="hidden lg:flex lg:col-span-7">
          <SegmentedDonutCard
            title="Budget allocation"
            subtitle={`Planned limits across ${budgetDonutItems.length} ${budgetDonutItems.length === 1 ? 'category' : 'categories'}`}
            items={budgetDonutItems}
            centerLabel="Planned total"
            totalOverride={totalPlanned}
            emptyText={`No budget limits set for ${currentMonthName} yet.`}
            className="w-full"
            heightClass="h-44 sm:h-52"
          />
        </div>

        {/* 3. MOBILE Budget allocation Card (helper line dropped, legend synced with filter) */}
        <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
              Budget allocation
            </h2>
            {selectedCategoryFilter && (
              <button
                type="button"
                onClick={() => setSelectedCategoryFilter(null)}
                className="text-[11px] font-semibold text-[#3B49DF] dark:text-[#8D9AFA] hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          <div className="relative isolate h-44 w-44 mx-auto">
            <div className="absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                Planned total
              </span>
              <span className="text-lg font-black text-[#080E49] dark:text-white tracking-tight tabular-nums leading-tight mt-0.5">
                {formatCompactMMK(totalPlanned)}
              </span>
              <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                MMK
              </span>
            </div>
            <ResponsiveContainer width="100%" height="100%" className="relative z-10">
              <PieChart>
                <Pie
                  data={mobileChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="69%"
                  outerRadius="92%"
                  paddingAngle={budgetDonutItems.length > 1 ? 4 : 0}
                  cornerRadius={budgetDonutItems.length > 0 ? 8 : 0}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                  onClick={(_, idx) => {
                    const target = mobileChartData[idx];
                    if (target && target.id !== '__empty__') {
                      toggleLegendCategory(target.id);
                    }
                  }}
                >
                  {mobileChartData.map((entry: any) => {
                    const isEmpty = entry.id === '__empty__';
                    const isDimmed =
                      !isEmpty &&
                      selectedCategoryFilter !== null &&
                      selectedCategoryFilter !== entry.id;
                    return (
                      <Cell
                        key={entry.id}
                        fill={isEmpty ? 'currentColor' : entry.color}
                        fillOpacity={isDimmed ? 0.28 : 1}
                        className={
                          isEmpty
                            ? 'text-[#ECEEF6] dark:text-[#1C2242]'
                            : 'cursor-pointer transition-opacity duration-150'
                        }
                      />
                    );
                  })}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          {budgetDonutItems.length > 0 ? (
            <div className="space-y-1.5">
              {visibleLegendItems.map((item: any) => {
                const pct =
                  totalPlanned > 0 ? Math.round((item.value / totalPlanned) * 100) : 0;
                const isSelected = selectedCategoryFilter === item.id;
                const isDimmed = selectedCategoryFilter !== null && !isSelected;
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
              No budget limits set for {currentMonthName} yet.
            </p>
          )}
        </div>
      </div>

      {/* 4. Budget & Extra Bank Money Check Banner (collapsible on mobile) */}
      {hasWarningBanner ? (
        <div className="bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 rounded-3xl md:rounded-2xl p-4 transition-all">
          {/* Mobile Collapsible View */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={toggleBannerCollapsed}
              aria-expanded={!isBannerCollapsed}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center space-x-2.5 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[#B45309] dark:text-amber-400 flex-shrink-0" />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200 truncate">
                  Budget &amp; Extra Bank Money Check
                </span>
              </span>
              <span className="w-6 h-6 rounded-full bg-amber-100/80 dark:bg-amber-900/40 flex items-center justify-center text-[#B45309] dark:text-amber-300 flex-shrink-0">
                {isBannerCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </span>
            </button>

            {!isBannerCollapsed && (
              <div className="mt-2.5 pl-6 space-y-3">
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                  {budgetData.summary.totalRemainingDiff < 0 && (
                    <>
                      You spent{' '}
                      <strong>
                        {formatMMK(Math.abs(budgetData.summary.totalRemainingDiff))}
                      </strong>{' '}
                      more than your planned budget.{' '}
                    </>
                  )}
                  {(insights?.coachMetrics?.totalReserveDraws || 0) > 0 && (
                    <>
                      You took{' '}
                      <strong>
                        {formatMMK(insights?.coachMetrics?.totalReserveDraws || 0)}
                      </strong>{' '}
                      extra from your Main Bank into Daily Wallets this month.
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => router.push('/savings')}
                    className="px-3.5 py-1.5 bg-white dark:bg-[#0B0F26] border border-amber-200 dark:border-amber-800 text-[#B45309] dark:text-amber-300 rounded-full text-xs font-bold inline-flex items-center space-x-1.5"
                  >
                    <PiggyBank className="w-3.5 h-3.5" />
                    <span>Goals</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleBannerCollapsed}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-800/80 dark:text-amber-300/80"
                  >
                    Hide
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Always-Expanded View (Unchanged V1) */}
          <div className="hidden md:flex items-center justify-between gap-3">
            <div className="flex items-start space-x-3 text-sm text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-5 h-5 text-[#B45309] dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Budget &amp; Extra Bank Money Check</div>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                  {budgetData.summary.totalRemainingDiff < 0 && (
                    <>
                      You spent{' '}
                      <strong>
                        {formatMMK(Math.abs(budgetData.summary.totalRemainingDiff))}
                      </strong>{' '}
                      more than your planned budget.{' '}
                    </>
                  )}
                  {(insights?.coachMetrics?.totalReserveDraws || 0) > 0 && (
                    <>
                      You took{' '}
                      <strong>
                        {formatMMK(insights?.coachMetrics?.totalReserveDraws || 0)}
                      </strong>{' '}
                      extra from your Main Bank into Daily Wallets this month.
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => router.push('/savings')}
              className="px-3.5 py-2 bg-white dark:bg-[#0B0F26] border border-amber-200 dark:border-amber-800 text-[#B45309] dark:text-amber-300 rounded-full text-xs font-bold flex items-center space-x-1.5 flex-shrink-0 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 transition-colors"
            >
              <PiggyBank className="w-3.5 h-3.5" />
              <span>Goals</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-3xl md:rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            <strong className="text-[#080E49] dark:text-slate-100">Tip:</strong> Use this page only for spending limits. Track Laptop &amp; General Savings on{' '}
            <button
              onClick={() => router.push('/savings')}
              className="underline font-bold text-[#080E49] dark:text-[#8D9AFA] hover:opacity-80"
            >
              Goals
            </button>{' '}
            so saving does not increase your Expenses.
          </span>
        </div>
      )}

      {/* 5 & 6. Spending limits by category */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden transition-colors">
        {/* Header Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#E7E9F2] dark:border-[#1C2242] space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                Spending limits by category
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                Showing {filteredAndSortedCategories.length} of {budgetData.categories.length}{' '}
                categories
              </p>
            </div>

            {/* Desktop Search & Sort (Unchanged V1) */}
            <div className="hidden md:flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search category..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-xs bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] text-[#080E49] dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all font-medium placeholder:text-xs"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative flex-shrink-0">
                <div className="flex items-center space-x-1.5 px-3 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                  <span className="text-slate-400 dark:text-slate-500 font-normal">Sort:</span>
                  <select
                    value={currentSortKey}
                    onChange={(e) => {
                      const [field, order] = e.target.value.split('-') as [
                        BudgetSortKey,
                        SortOrder,
                      ];
                      setSortBy(field);
                      setSortOrder(order);
                    }}
                    className="bg-transparent focus:outline-none cursor-pointer pr-1 text-[#080E49] dark:text-slate-200 font-bold"
                  >
                    <option value="plannedAmount-desc" className="dark:bg-[#0B0F26]">
                      Budget: Highest first
                    </option>
                    <option value="plannedAmount-asc" className="dark:bg-[#0B0F26]">
                      Budget: Lowest first
                    </option>
                    <option value="actualExpense-desc" className="dark:bg-[#0B0F26]">
                      Spent: Highest first
                    </option>
                    <option value="actualExpense-asc" className="dark:bg-[#0B0F26]">
                      Spent: Lowest first
                    </option>
                    <option value="diff-asc" className="dark:bg-[#0B0F26]">
                      Remaining: Lowest / Exceeded
                    </option>
                    <option value="diff-desc" className="dark:bg-[#0B0F26]">
                      Remaining: Highest left
                    </option>
                    <option value="categoryName-asc" className="dark:bg-[#0B0F26]">
                      Category: A → Z
                    </option>
                    <option value="categoryName-desc" className="dark:bg-[#0B0F26]">
                      Category: Z → A
                    </option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Single-Row Search + Filter Button + Scrollable Quick Pills */}
          <div className="md:hidden space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search category..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-8 py-2.5 text-xs bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 text-[#080E49] dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-medium"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={openFilterSheet}
                aria-label="Open filter and sort"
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

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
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
                <span>Sort: {SORT_LABELS[currentSortKey]}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setStatusFilter((prev) => (prev === 'EXCEEDED' ? 'ALL' : 'EXCEEDED'))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
                  statusFilter === 'EXCEEDED'
                    ? 'bg-[#BE123C] border-[#BE123C] text-white'
                    : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>
                  Exceeded Limit{exceededCount > 0 ? ` (${exceededCount})` : ''}
                </span>
              </button>

              {selectedCategoryName && (
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[#080E49] dark:bg-[#3B49DF] text-white whitespace-nowrap flex-shrink-0"
                >
                  <span>{selectedCategoryName}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {loading && budgetData.categories.length === 0 ? (
          <div className="py-12 flex justify-center">
            <ProgressLoading message="Syncing budget allocations & variance..." theme="indigo" />
          </div>
        ) : budgetData.categories.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500 px-4">
            <PieChartIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="text-base font-semibold text-slate-600 dark:text-slate-300">
              No budget allocations found
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Click &apos;Add Budget&apos; to set up your first planned limit.
            </p>
          </div>
        ) : filteredAndSortedCategories.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500 px-4">
            <Search className="w-10 h-10 mx-auto mb-2 opacity-30 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              No matching categories
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              Try clearing your active search or filters.
            </p>
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
                setSelectedCategoryFilter(null);
              }}
              className="mt-3 text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View (Unchanged V1) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E7E9F2] dark:border-[#1C2242]">
                  <tr>
                    <th
                      onClick={() => handleToggleSort('categoryName')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Category</span>
                        {sortBy === 'categoryName' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    <th
                      onClick={() => handleToggleSort('plannedAmount')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Planned Budget</span>
                        {sortBy === 'plannedAmount' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    <th
                      onClick={() => handleToggleSort('actualExpense')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Actual Expense</span>
                        {sortBy === 'actualExpense' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    <th
                      onClick={() => handleToggleSort('diff')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Diff (Remaining)</span>
                        {sortBy === 'diff' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#080E49] dark:text-[#8D9AFA]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    <th className="px-6 py-3.5">Usage &amp; Progress</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
                  {filteredAndSortedCategories.map((cat: any) => {
                    const isOverBudget =
                      cat.actualExpense > cat.plannedAmount && cat.plannedAmount > 0;
                    const barWidth = Math.min(Math.max(Number(cat.percentageUsed) || 0, 0), 100);
                    return (
                      <tr
                        key={cat.categoryId}
                        className={`hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors ${
                          smashingCategoryId === cat.categoryId
                            ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                            : ''
                        }`}
                      >
                        <td className="px-6 py-4">
                          <CategoryBadge
                            name={cat.categoryName}
                            icon={cat.icon}
                            color={cat.color}
                          />
                        </td>

                        <td className="px-6 py-4 tabular-nums">
                          <button
                            type="button"
                            onClick={() => setEditingCategory(cat)}
                            className="font-bold text-[#080E49] dark:text-slate-100 hover:text-[#3B49DF] dark:hover:text-[#8D9AFA] transition-colors inline-flex items-center space-x-1.5 group text-left"
                            title="Click to set or adjust budget limit"
                          >
                            <span>{formatMMK(cat.plannedAmount)}</span>
                            <span className="p-1 rounded-md text-slate-300 dark:text-slate-600 group-hover:text-[#080E49] dark:group-hover:text-[#8D9AFA] group-hover:bg-[#F3F4FF] dark:group-hover:bg-[#141936] transition-colors">
                              <Edit2 className="w-3 h-3" />
                            </span>
                          </button>
                        </td>

                        <td className="px-6 py-4 font-bold text-[#BE123C] dark:text-rose-400 tabular-nums">
                          {formatMMK(cat.actualExpense)}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`text-xs font-bold px-2 py-1 rounded-full tabular-nums ${
                              cat.diff >= 0
                                ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-400'
                            }`}
                          >
                            {formatMMK(cat.diff)}
                          </span>
                        </td>

                        <td className="px-6 py-4 w-48">
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                              <span>{cat.percentageUsed}%</span>
                              {isOverBudget && (
                                <span className="text-[#BE123C] dark:text-rose-400 text-[10px] font-bold flex items-center space-x-0.5">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>Over</span>
                                </span>
                              )}
                            </div>
                            <div
                              className="grid w-full grid-cols-[repeat(18,minmax(0,1fr))] gap-[3px]"
                              role="progressbar"
                              aria-valuenow={Math.round(barWidth)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`${cat.categoryName}: ${cat.percentageUsed}%`}
                            >
                              {Array.from({ length: 18 }).map((_, idx) => {
                                const filled = idx < Math.round((barWidth / 100) * 18);
                                const fillColor = isOverBudget
                                  ? 'bg-[#BE123C]'
                                  : cat.percentageUsed > 80
                                  ? 'bg-[#B45309]'
                                  : 'bg-[#080E49] dark:bg-[#3B49DF]';
                                return (
                                  <span
                                    key={idx}
                                    className={`h-3 rounded-full transition-colors duration-300 ${
                                      filled ? fillColor : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => setEditingCategory(cat)}
                              className="px-2.5 py-1 text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:text-white hover:bg-[#080E49] dark:hover:bg-[#3B49DF] bg-[#F3F4FF] dark:bg-[#141936] rounded-full transition-colors inline-flex items-center space-x-1"
                              title="Set or adjust budget limit"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{cat.plannedAmount > 0 ? 'Adjust' : 'Set Limit'}</span>
                            </button>
                            {cat.plannedAmount > 0 && (
                              <button
                                onClick={() =>
                                  setCategoryToReset({ id: cat.categoryId, name: cat.categoryName })
                                }
                                title="Reset budget amount to 0"
                                className="p-1.5 text-slate-400 hover:text-[#B45309] dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() =>
                                setCategoryToRemove({ id: cat.categoryId, name: cat.categoryName })
                              }
                              title="Remove budget category"
                              className="p-1.5 text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 6. Mobile Clean Category Limit Rows (Adjust visible, Reset/Remove in tap sheet) */}
            <div className="md:hidden divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
              {filteredAndSortedCategories.map((cat: any) => {
                const isOverBudget =
                  cat.actualExpense > cat.plannedAmount && cat.plannedAmount > 0;
                const barWidth = Math.min(Math.max(Number(cat.percentageUsed) || 0, 0), 100);
                return (
                  <div
                    key={cat.categoryId}
                    onClick={() => setActionSheetCat(cat)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActionSheetCat(cat);
                      }
                    }}
                    className={`p-4 space-y-2.5 active:bg-[#F6F7FB]/80 dark:active:bg-[#141936]/60 transition-colors cursor-pointer ${
                      smashingCategoryId === cat.categoryId
                        ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                        : ''
                    }`}
                  >
                    {/* Top Row: Category Name + Remaining Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <CategoryBadge
                        name={cat.categoryName}
                        icon={cat.icon}
                        color={cat.color}
                        size="xs"
                      />
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums whitespace-nowrap flex-shrink-0 ${
                          cat.diff >= 0
                            ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                            : 'bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-400'
                        }`}
                      >
                        {formatMMK(cat.diff)} left
                      </span>
                    </div>

                    {/* Middle Row: Planned vs Actual */}
                    <div className="grid grid-cols-2 gap-2 bg-[#F6F7FB] dark:bg-[#141936] p-2.5 rounded-2xl tabular-nums">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                          Planned Budget
                        </div>
                        <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 mt-0.5">
                          {formatMMK(cat.plannedAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                          Actual Spend
                        </div>
                        <div className="text-xs font-bold text-[#BE123C] dark:text-rose-400 mt-0.5">
                          {formatMMK(cat.actualExpense)}
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div
                        className="grid w-full grid-cols-[repeat(30,minmax(0,1fr))] gap-[3px]"
                        role="progressbar"
                        aria-valuenow={Math.round(barWidth)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${cat.categoryName}: ${cat.percentageUsed}%`}
                      >
                        {Array.from({ length: 30 }).map((_, idx) => {
                          const filled = idx < Math.round((barWidth / 100) * 30);
                          const fillColor = isOverBudget
                            ? 'bg-[#BE123C]'
                            : cat.percentageUsed > 80
                            ? 'bg-[#B45309]'
                            : 'bg-[#080E49] dark:bg-[#3B49DF]';
                          return (
                            <span
                              key={idx}
                              className={`h-2.5 rounded-full transition-colors duration-300 ${
                                filled ? fillColor : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{cat.percentageUsed}% spent</span>
                          {isOverBudget && (
                            <span className="text-[#BE123C] dark:text-rose-400 font-bold inline-flex items-center space-x-0.5">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Exceeded Limit</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCategory(cat);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold text-[#080E49] dark:text-[#8D9AFA] bg-[#F3F4FF] dark:bg-[#141936] hover:bg-[#080E49] hover:text-white rounded-full transition-colors inline-flex items-center space-x-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>{cat.plannedAmount > 0 ? 'Adjust' : 'Set Limit'}</span>
                          </button>
                          <button
                            type="button"
                            aria-label="More category options"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActionSheetCat(cat);
                            }}
                            className="w-7 h-7 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-400 flex items-center justify-center"
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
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

              <div className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
                {/* Status Filter */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Status
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(STATUS_LABELS) as StatusFilter[]).map((key) => {
                      const active = draftStatus === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setDraftStatus(key)}
                          className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                            active
                              ? key === 'EXCEEDED'
                                ? 'bg-[#BE123C] border-[#BE123C] text-white'
                                : 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                              : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {STATUS_LABELS[key]}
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
                    {(Object.keys(SORT_LABELS) as BudgetSortOption[]).map((key) => {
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

      {/* Mobile Category Tap-to-Open Action Sheet (tucks Reset & Remove cleanly) */}
      {actionSheetCat &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetCat(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />

              <div className="flex items-center justify-between gap-2">
                <CategoryBadge
                  name={actionSheetCat.categoryName}
                  icon={actionSheetCat.icon}
                  color={actionSheetCat.color}
                />
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                    actionSheetCat.diff >= 0
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                      : 'bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-400'
                  }`}
                >
                  {formatMMK(actionSheetCat.diff)} left
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 bg-[#F6F7FB] dark:bg-[#141936] p-3 rounded-2xl tabular-nums">
                <div>
                  <div className="text-[10px] uppercase font-semibold text-slate-400">
                    Planned Budget
                  </div>
                  <div className="text-sm font-bold text-[#080E49] dark:text-white mt-0.5">
                    {formatMMK(actionSheetCat.plannedAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase font-semibold text-slate-400">
                    Actual Spend
                  </div>
                  <div className="text-sm font-bold text-[#BE123C] dark:text-rose-400 mt-0.5">
                    {formatMMK(actionSheetCat.actualExpense)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetCat;
                    setActionSheetCat(null);
                    setEditingCategory(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#080E49] dark:bg-[#3B49DF] text-sm font-bold text-white flex items-center justify-center space-x-2"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>{actionSheetCat.plannedAmount > 0 ? 'Adjust limit' : 'Set limit'}</span>
                </button>

                {actionSheetCat.plannedAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = {
                        id: actionSheetCat.categoryId,
                        name: actionSheetCat.categoryName,
                      };
                      setActionSheetCat(null);
                      setCategoryToReset(target);
                    }}
                    className="w-full py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-sm font-bold text-[#B45309] dark:text-amber-300 flex items-center justify-center space-x-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset budget to 0</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const target = {
                      id: actionSheetCat.categoryId,
                      name: actionSheetCat.categoryName,
                    };
                    setActionSheetCat(null);
                    setCategoryToRemove(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center space-x-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove category</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActionSheetCat(null)}
                  className="w-full py-2 text-xs font-semibold text-slate-400 dark:text-slate-500"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Set Category Budget Modal */}
      <SetBudgetModal
        category={editingCategory}
        isOpen={!!editingCategory}
        month={month}
        year={year}
        onClose={() => setEditingCategory(null)}
        onSuccess={() => {
          loadBudgets(true);
          refreshData();
        }}
      />

      {/* Add Custom Budget Modal */}
      {isAddModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#050714]/65 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsAddModalOpen(false);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
                    <PieChartIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                      Add Custom Budget
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {currentMonthName} {year} Allocation
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateCustomBudget} className="p-6 space-y-4">
                <div className="flex rounded-xl bg-[#F6F7FB] dark:bg-[#141936] p-1 text-xs font-semibold text-slate-600 dark:text-slate-300 border border-[#E7E9F2] dark:border-[#1C2242]">
                  <button
                    type="button"
                    onClick={() => setMode('NEW')}
                    className={`flex-1 py-1.5 rounded-lg transition-all ${
                      mode === 'NEW'
                        ? 'bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-white shadow-sm'
                        : 'hover:text-[#080E49] dark:hover:text-white'
                    }`}
                  >
                    Create New Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('EXISTING')}
                    className={`flex-1 py-1.5 rounded-lg transition-all ${
                      mode === 'EXISTING'
                        ? 'bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-white shadow-sm'
                        : 'hover:text-[#080E49] dark:hover:text-white'
                    }`}
                  >
                    Choose Existing
                  </button>
                </div>

                {mode === 'NEW' ? (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Budget Category Name
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Car Maintenance, Gym, Vacation, Emergency..."
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        required
                        className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Category Tag Color
                      </label>
                      <div className="flex items-center flex-wrap gap-2">
                        {PRESET_COLORS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setCustomColor(col)}
                            className={`w-6 h-6 rounded-full transition-transform ${
                              customColor === col
                                ? 'scale-125 ring-2 ring-offset-2 ring-[#080E49] dark:ring-white'
                                : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Category Icon
                      </label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {CATEGORY_ICON_PRESETS.map((preset) => {
                          const selected = customIcon === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setCustomIcon(preset.id)}
                              title={preset.label}
                              className={`p-2 rounded-xl border flex flex-col items-center justify-center space-y-1 transition-all ${
                                selected
                                  ? 'bg-[#F3F4FF] dark:bg-[#141936] border-[#080E49] dark:border-[#5B6CF9]'
                                  : 'bg-[#F6F7FB] dark:bg-[#141936]/50 border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#ECEEF6] dark:hover:bg-[#141936]'
                              }`}
                            >
                              <CategoryIcon
                                icon={preset.id}
                                color={selected ? customColor : undefined}
                                className="w-4 h-4"
                              />
                              <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-full">
                                {preset.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Select Existing Category
                    </label>
                    <select
                      value={selectedExistingCategoryId}
                      onChange={(e) => setSelectedExistingCategoryId(e.target.value)}
                      required
                      className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
                    >
                      <option value="" className="dark:bg-[#0B0F26]">
                        -- Choose Category --
                      </option>
                      {existingCategories.map((c) => (
                        <option key={c.id} value={c.id} className="dark:bg-[#0B0F26]">
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Monthly Planned Amount (MMK)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 150000"
                    value={customPlannedAmount}
                    onChange={(e) => setCustomPlannedAmount(e.target.value)}
                    required
                    min={1}
                    className="w-full text-xl font-bold tabular-nums text-[#080E49] dark:text-slate-100 px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                  />
                  {customPlannedAmount && Number(customPlannedAmount) > 0 && (
                    <p className="text-xs text-[#080E49] dark:text-[#8D9AFA] font-semibold mt-1 tabular-nums">
                      {formatMMK(Number(customPlannedAmount))}
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addLoading}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors disabled:opacity-50"
                  >
                    {addLoading ? 'Adding...' : 'Add Budget'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Reset Budget Amount Confirmation Modal */}
      {categoryToReset &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#050714]/65 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isResettingItem) setCategoryToReset(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-center justify-center text-[#B45309] dark:text-amber-400 mb-4 mx-auto">
                  <RotateCcw className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">
                    Reset Budget Amount
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Reset planned budget for{' '}
                    <span className="font-semibold text-[#080E49] dark:text-slate-100">
                      &quot;{categoryToReset.name}&quot;
                    </span>{' '}
                    to <span className="font-bold text-[#B45309] dark:text-amber-400">0 MMK</span>{' '}
                    for{' '}
                    <span className="font-semibold text-[#080E49] dark:text-[#8D9AFA]">
                      {currentMonthName} {year}
                    </span>
                    ?
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl p-2.5 text-left">
                    This resets only the budget target amount to 0 for {currentMonthName} {year}.
                    The category and past expense history remain safely preserved.
                  </p>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    disabled={isResettingItem}
                    onClick={() => setCategoryToReset(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isResettingItem}
                    onClick={handleConfirmReset}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#B45309] hover:bg-[#92400E] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isResettingItem ? (
                      <span>Resetting...</span>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        <span>Reset to 0</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Remove Budget Category Confirmation Modal */}
      {categoryToRemove &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#050714]/65 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isRemovingCategory) setCategoryToRemove(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-center justify-center text-[#BE123C] dark:text-rose-400 mb-4 mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">
                    Remove Budget Category
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Are you sure you want to remove{' '}
                    <span className="font-semibold text-[#080E49] dark:text-slate-100">
                      &quot;{categoryToRemove.name}&quot;
                    </span>{' '}
                    from your budget?
                  </p>
                  <div className="mt-3 text-xs text-[#BE123C] dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 rounded-xl p-3 text-left space-y-1">
                    <div className="font-bold flex items-center space-x-1.5 text-[#BE123C] dark:text-rose-300">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>Permanent Action</span>
                    </div>
                    <p className="text-[#BE123C] dark:text-rose-400 leading-relaxed pl-5">
                      This will remove the category and its budget limit. Past expense records
                      linked to this category will remain preserved.
                    </p>
                  </div>
                  {removeError && (
                    <p className="text-xs text-[#BE123C] dark:text-rose-400 font-semibold mt-2.5 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg">
                      {removeError}
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    disabled={isRemovingCategory}
                    onClick={() => setCategoryToRemove(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isRemovingCategory}
                    onClick={handleConfirmRemoveCategory}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#BE123C] hover:bg-[#9F1239] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isRemovingCategory ? (
                      <span>Removing...</span>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4" />
                        <span>Remove Budget</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
