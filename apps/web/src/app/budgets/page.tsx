'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { 
  PieChart as PieChartIcon, 
  Check, 
  Edit2, 
  AlertTriangle, 
  Sparkles, 
  TrendingDown, 
  Save, 
  Plus, 
  X, 
  Trash2, 
  RotateCw,
  RotateCcw,
  Tag,
  Search,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ShieldAlert,
  PiggyBank
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, formatNumber, MONTHS } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { SetBudgetModal, BudgetCategoryItem } from '../../components/SetBudgetModal';
import { InfoTooltip } from '../../components/InfoTooltip';
import { CategoryBadge, CategoryIcon, CATEGORY_ICON_PRESETS } from '../../components/CategoryIcon';
import { SegmentedBarcodeBar } from '../../components/SegmentedBarcodeBar';
import api from '../../lib/api';

const PRESET_COLORS = [
  '#0EA5E9', // Sky Blue
  '#6366F1', // Indigo
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#8B5CF6', // Purple
  '#06B6D4', // Cyan
  '#F43F5E', // Rose
  '#0284C7', // Ocean Blue
  '#EAB308', // Yellow
  '#3B82F6', // Blue
];

type BudgetSortKey = 'plannedAmount' | 'actualExpense' | 'diff' | 'categoryName';
type SortOrder = 'asc' | 'desc';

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
    setCachedBudgets
  } = useFinance();

  const [budgetData, setBudgetData] = useState<any>(() => {
    return getCachedBudgets(month, year) || {
      summary: { totalPlannedBudget: 0, totalActualExpense: 0, totalRemainingDiff: 0 },
      categories: []
    };
  });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Set Budget Modal State
  const [editingCategory, setEditingCategory] = useState<BudgetCategoryItem | null>(null);

  // Sorting and Filtering State
  const [sortBy, setSortBy] = useState<BudgetSortKey>('plannedAmount');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Add Custom Budget Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [mode, setMode] = useState<'NEW' | 'EXISTING'>('NEW');
  const [selectedExistingCategoryId, setSelectedExistingCategoryId] = useState('');
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [customPlannedAmount, setCustomPlannedAmount] = useState('');
  const [customColor, setCustomColor] = useState('#0EA5E9');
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

  // Filtered and Sorted Categories
  const filteredAndSortedCategories = useMemo(() => {
    const list = (budgetData?.categories || []).filter((cat: any) => {
      if (hiddenCategoryIds.includes(cat.categoryId)) return false;
      if (!searchTerm.trim()) return true;
      return cat.categoryName.toLowerCase().includes(searchTerm.trim().toLowerCase());
    });

    return [...list].sort((a: any, b: any) => {
      const valA = a[sortBy];
      const valB = b[sortBy];

      if (typeof valA === 'string') {
        return sortOrder === 'asc'
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }

      return sortOrder === 'asc'
        ? (valA ?? 0) - (valB ?? 0)
        : (valB ?? 0) - (valA ?? 0);
    });
  }, [budgetData?.categories, hiddenCategoryIds, searchTerm, sortBy, sortOrder]);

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
          plannedAmount: planned
        });
      } else {
        if (!selectedExistingCategoryId) return;
        await api.post('/budgets/items', {
          month,
          year,
          categoryId: selectedExistingCategoryId,
          plannedAmount: planned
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
  const rawOverallPct = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;
  const clampedOverallPct = Math.min(rawOverallPct, 100);
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (clampedOverallPct / 100) * ringCircumference;
  const ringColor =
    rawOverallPct > 100 ? '#fb7185' : rawOverallPct > 80 ? '#fbbf24' : '#ffffff';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Azure-to-Indigo Control Center Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-600 dark:from-sky-950 dark:via-slate-900 dark:to-indigo-950 p-4 sm:p-6 shadow-xl shadow-blue-600/15 dark:shadow-black/40 border border-sky-400/30 dark:border-indigo-800/50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-white/15 dark:bg-indigo-400/10 blur-3xl"
        />

        <div className="relative z-10 space-y-5">
          {/* Header & Single-Row Mobile Dock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5 text-white">
              {/* SVG Budget Health Ring */}
              <div className="relative w-14 h-14 flex-shrink-0 flex items-center justify-center bg-white/15 dark:bg-slate-900/50 rounded-2xl border border-white/25 backdrop-blur-sm">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 56 56">
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute text-[11px] font-black text-white tabular-nums">
                  {rawOverallPct}%
                </span>
              </div>

              <div>
                <div className="flex items-center space-x-2 text-sky-100 text-xs font-bold uppercase tracking-wider">
                  <PieChartIcon className="w-4 h-4" />
                  <span>Budget Planner</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5">
                  Budgets
                </h1>
                <div className="flex items-center space-x-1.5 text-xs sm:text-sm text-sky-100/90 font-medium mt-0.5">
                  <span className="font-semibold text-white">{currentMonthName} {year}</span>
                  <InfoTooltip content="Set a monthly spending limit for each category and see how much budget is left." />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-stretch sm:self-auto">
              <button
                onClick={() => {
                  loadBudgets(true);
                  refreshData();
                }}
                disabled={isRefreshing || loading}
                title="Refresh budget allocations"
                className="p-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-semibold rounded-xl text-sm shadow-sm transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline text-xs font-semibold">
                  {isRefreshing ? 'Refreshing...' : 'Refresh'}
                </span>
              </button>
              <button
                onClick={() => {
                  setMode('NEW');
                  setIsAddModalOpen(true);
                }}
                className="flex-1 sm:flex-initial py-2.5 px-4 bg-white hover:bg-sky-50 text-blue-700 font-bold rounded-xl text-xs sm:text-sm shadow-lg shadow-blue-900/15 transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 flex-shrink-0" />
                <span>Add Custom Budget</span>
              </button>
            </div>
          </div>

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-blue-900/10 transition-colors">
              <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Planned Budget</div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {formatMMK(budgetData.summary.totalPlannedBudget)}
              </div>
            </div>

            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-blue-900/10 transition-colors">
              <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Actual Spent</div>
              <div className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                {formatMMK(budgetData.summary.totalActualExpense)}
              </div>
            </div>

            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/80 dark:border-slate-800 shadow-lg shadow-blue-900/10 transition-colors">
              <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Budget Left</div>
              <div className={`text-xl sm:text-2xl font-black mt-1 tabular-nums ${
                budgetData.summary.totalRemainingDiff >= 0 ? 'text-sky-700 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {formatMMK(budgetData.summary.totalRemainingDiff)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Simple Bank Top-Up & Savings Reminder */}
      {(insights?.coachMetrics?.totalReserveDraws || 0) > 0 || budgetData.summary.totalRemainingDiff < 0 ? (
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Budget &amp; Extra Bank Money Check</div>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                {budgetData.summary.totalRemainingDiff < 0 && (
                  <>You spent <strong>{formatMMK(Math.abs(budgetData.summary.totalRemainingDiff))}</strong> more than your planned budget. </>
                )}
                {(insights?.coachMetrics?.totalReserveDraws || 0) > 0 && (
                  <>You took <strong>{formatMMK(insights?.coachMetrics?.totalReserveDraws || 0)}</strong> extra from your Main Bank into Daily Wallets this month.</>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => router.push('/savings')}
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold flex items-center space-x-1.5 self-start sm:self-center flex-shrink-0 hover:bg-amber-100/60 dark:hover:bg-amber-900/40 transition-colors"
          >
            <PiggyBank className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Savings Goals</span>
          </button>
        </div>
      ) : (
        <div className="bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-800 dark:text-indigo-300">
          <span>
            <strong>Tip:</strong> Use this page only for spending limits. Track Laptop &amp; General Savings on{' '}
            <button onClick={() => router.push('/savings')} className="underline font-bold hover:text-indigo-600">
              Savings Goals
            </button>{' '}
            so saving does not increase your Expenses.
          </span>
        </div>
      )}

      {/* Budget Matrix Table with Filter & Sort Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
        {/* Header Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Spending Limits by Category</h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              Showing {filteredAndSortedCategories.length} of {budgetData.categories.length} categories
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Box */}
            <div className="relative flex-1 sm:w-56 min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all font-medium"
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

            {/* Sort Dropdown */}
            <div className="relative flex-shrink-0">
              <div className="flex items-center space-x-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200">
                <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="text-slate-400 dark:text-slate-500 font-normal">Sort:</span>
                <select
                  value={`${sortBy}-${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split('-') as [BudgetSortKey, SortOrder];
                    setSortBy(field);
                    setSortOrder(order);
                  }}
                  className="bg-transparent focus:outline-none cursor-pointer pr-1 text-slate-800 dark:text-slate-200 font-bold"
                >
                  <option value="plannedAmount-desc" className="dark:bg-slate-800">Budget: Highest first</option>
                  <option value="plannedAmount-asc" className="dark:bg-slate-800">Budget: Lowest first</option>
                  <option value="actualExpense-desc" className="dark:bg-slate-800">Spent: Highest first</option>
                  <option value="actualExpense-asc" className="dark:bg-slate-800">Spent: Lowest first</option>
                  <option value="diff-asc" className="dark:bg-slate-800">Remaining: Lowest / Exceeded</option>
                  <option value="diff-desc" className="dark:bg-slate-800">Remaining: Highest left</option>
                  <option value="categoryName-asc" className="dark:bg-slate-800">Category: A → Z</option>
                  <option value="categoryName-desc" className="dark:bg-slate-800">Category: Z → A</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {loading && budgetData.categories.length === 0 ? (
          <div className="py-12 flex justify-center">
            <ProgressLoading message="Syncing budget allocations & variance..." theme="indigo" />
          </div>
        ) : budgetData.categories.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500">
            <PieChartIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="text-base font-semibold text-slate-600 dark:text-slate-300">No budget allocations found</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Click &apos;Add Custom Budget&apos; to set up your first planned limit.</p>
          </div>
        ) : filteredAndSortedCategories.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500">
            <Search className="w-10 h-10 mx-auto mb-2 opacity-30 text-slate-400" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No matching categories</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Try clearing your search query &quot;{searchTerm}&quot;</p>
            <button
              onClick={() => setSearchTerm('')}
              className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Clear search
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    {/* Category Column Header */}
                    <th
                      onClick={() => handleToggleSort('categoryName')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Category</span>
                        {sortBy === 'categoryName' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    {/* Planned Amount Column Header */}
                    <th
                      onClick={() => handleToggleSort('plannedAmount')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Planned Budget</span>
                        {sortBy === 'plannedAmount' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    {/* Actual Expense Column Header */}
                    <th
                      onClick={() => handleToggleSort('actualExpense')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Actual Expense</span>
                        {sortBy === 'actualExpense' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    {/* Diff Column Header */}
                    <th
                      onClick={() => handleToggleSort('diff')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span>Diff (Remaining)</span>
                        {sortBy === 'diff' ? (
                          sortOrder === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                    </th>

                    <th className="px-6 py-3.5">Usage &amp; Progress</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAndSortedCategories.map((cat: any) => {
                    const isOverBudget = cat.actualExpense > cat.plannedAmount && cat.plannedAmount > 0;
                    return (
                      <tr
                        key={cat.categoryId}
                        className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors ${
                          smashingCategoryId === cat.categoryId ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                        }`}
                      >
                        {/* Category Name */}
                        <td className="px-6 py-4">
                          <CategoryBadge
                            name={cat.categoryName}
                            icon={cat.icon}
                            color={cat.color}
                          />
                        </td>

                        {/* Planned Amount (Click to open modal) */}
                        <td className="px-6 py-4">
                          <button
                            type="button"
                            onClick={() => setEditingCategory(cat)}
                            className="font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors inline-flex items-center space-x-1.5 group text-left"
                            title="Click to set or adjust budget limit"
                          >
                            <span>{formatMMK(cat.plannedAmount)}</span>
                            <span className="p-1 rounded-md text-slate-300 dark:text-slate-600 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/60 transition-colors">
                              <Edit2 className="w-3 h-3" />
                            </span>
                          </button>
                        </td>

                        {/* Total Actual Expense */}
                        <td className="px-6 py-4 font-bold text-rose-600 dark:text-rose-400">
                          {formatMMK(cat.actualExpense)}
                        </td>

                        {/* Diff (Planned - Actual) */}
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold px-2 py-1 rounded-lg ${
                            cat.diff >= 0 ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                          }`}>
                            {formatMMK(cat.diff)}
                          </span>
                        </td>

                        {/* Progress Bar & Percentage */}
                        <td className="px-6 py-4 w-48">
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                              <span>{cat.percentageUsed}%</span>
                              {isOverBudget && (
                                <span className="text-rose-600 dark:text-rose-400 text-[10px] font-bold flex items-center space-x-0.5">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>Over</span>
                                </span>
                              )}
                            </div>
                            <SegmentedBarcodeBar
                              percent={cat.percentageUsed}
                              segments={24}
                              heightClass="h-2"
                              color={
                                isOverBudget
                                  ? '#f43f5e'
                                  : cat.percentageUsed > 80
                                  ? '#f59e0b'
                                  : '#0ea5e9'
                              }
                              ariaLabel={`${cat.categoryName}: ${cat.percentageUsed}%`}
                            />
                          </div>
                        </td>

                        {/* Action Column */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              onClick={() => setEditingCategory(cat)}
                              className="px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-white hover:bg-indigo-600 dark:hover:bg-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg transition-colors inline-flex items-center space-x-1"
                              title="Set or adjust budget limit"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{cat.plannedAmount > 0 ? 'Adjust' : 'Set Limit'}</span>
                            </button>
                            {cat.plannedAmount > 0 && (
                              <button
                                onClick={() => setCategoryToReset({ id: cat.categoryId, name: cat.categoryName })}
                                title="Reset budget amount to 0"
                                className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => setCategoryToRemove({ id: cat.categoryId, name: cat.categoryName })}
                              title="Remove budget category"
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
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

            {/* Mobile Card List View */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAndSortedCategories.map((cat: any) => {
                const isOverBudget = cat.actualExpense > cat.plannedAmount && cat.plannedAmount > 0;
                return (
                  <div
                    key={cat.categoryId}
                    className={`p-4 space-y-3 ${
                      smashingCategoryId === cat.categoryId ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <CategoryBadge
                        name={cat.categoryName}
                        icon={cat.icon}
                        color={cat.color}
                        size="xs"
                      />
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        cat.diff >= 0 ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300' : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                      }`}>
                        {formatMMK(cat.diff)} left
                      </span>
                    </div>

                    {/* Numbers: Planned vs Actual */}
                    <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Planned Budget</div>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(cat)}
                          className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center space-x-1 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors mt-0.5 text-left"
                        >
                          <span>{formatMMK(cat.plannedAmount)}</span>
                          <Edit2 className="w-3 h-3 text-slate-400" />
                        </button>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Actual Spent</div>
                        <div className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5">{formatMMK(cat.actualExpense)}</div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span>{cat.percentageUsed}% spent</span>
                        {isOverBudget && (
                          <span className="text-rose-600 dark:text-rose-400 font-bold flex items-center space-x-0.5">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Exceeded Limit</span>
                          </span>
                        )}
                      </div>
                      <SegmentedBarcodeBar
                        percent={cat.percentageUsed}
                        segments={28}
                        heightClass="h-2"
                        color={
                          isOverBudget
                            ? '#f43f5e'
                            : cat.percentageUsed > 80
                            ? '#f59e0b'
                            : '#0ea5e9'
                        }
                        ariaLabel={`${cat.categoryName}: ${cat.percentageUsed}%`}
                      />
                    </div>

                    {/* Quick Actions */}
                    <div className="flex items-center justify-end space-x-1.5 pt-1">
                      <button
                        onClick={() => setEditingCategory(cat)}
                        className="px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-white hover:bg-indigo-600 dark:hover:bg-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg transition-colors inline-flex items-center space-x-1"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{cat.plannedAmount > 0 ? 'Adjust' : 'Set Limit'}</span>
                      </button>
                      {cat.plannedAmount > 0 && (
                        <button
                          onClick={() => setCategoryToReset({ id: cat.categoryId, name: cat.categoryName })}
                          className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
                          title="Reset budget amount to 0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => setCategoryToRemove({ id: cat.categoryId, name: cat.categoryName })}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                        title="Remove budget category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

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
      {isAddModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-950/30">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <PieChartIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Add Custom Budget</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{currentMonthName} {year} Allocation</p>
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
              {/* Mode Toggle: New Category vs Existing Category */}
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <button
                  type="button"
                  onClick={() => setMode('NEW')}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${
                    mode === 'NEW' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Create New Category
                </button>
                <button
                  type="button"
                  onClick={() => setMode('EXISTING')}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${
                    mode === 'EXISTING' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Choose Existing
                </button>
              </div>

              {mode === 'NEW' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Budget Category Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Car Maintenance, Gym, Vacation, Emergency..."
                      value={customCategoryName}
                      onChange={(e) => setCustomCategoryName(e.target.value)}
                      required
                      className="w-full text-sm font-medium px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  {/* Color Swatch Picker */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                      Category Tag Color
                    </label>
                    <div className="flex items-center flex-wrap gap-2">
                      {PRESET_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setCustomColor(col)}
                          className={`w-6 h-6 rounded-full transition-transform ${
                            customColor === col ? 'scale-125 ring-2 ring-offset-2 ring-indigo-500' : 'hover:scale-110'
                          }`}
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Preset Icon Picker */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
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
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 ring-1 ring-indigo-500/40'
                                : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <CategoryIcon icon={preset.id} color={selected ? customColor : undefined} className="w-4 h-4" />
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
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Select Existing Category
                  </label>
                  <select
                    value={selectedExistingCategoryId}
                    onChange={(e) => setSelectedExistingCategoryId(e.target.value)}
                    required
                    className="w-full text-sm font-medium px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 dark:text-slate-100"
                  >
                    <option value="" className="dark:bg-slate-800">-- Choose Category --</option>
                    {existingCategories.map((c) => (
                      <option key={c.id} value={c.id} className="dark:bg-slate-800">{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Planned Amount */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Monthly Planned Amount (MMK)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 150000"
                  value={customPlannedAmount}
                  onChange={(e) => setCustomPlannedAmount(e.target.value)}
                  required
                  min={1}
                  className="w-full text-xl font-bold text-slate-900 dark:text-slate-100 px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                />
                {customPlannedAmount && Number(customPlannedAmount) > 0 && (
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold mt-1">
                    {formatMMK(Number(customPlannedAmount))}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addLoading}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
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
      {categoryToReset && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isResettingItem) setCategoryToReset(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
            <div className="p-6">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-center justify-center text-amber-500 dark:text-amber-400 mb-4 mx-auto">
                <RotateCcw className="w-6 h-6" />
              </div>

              <div className="text-center mb-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">Reset Budget Amount</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Reset planned budget for <span className="font-semibold text-slate-900 dark:text-slate-100">"{categoryToReset.name}"</span> to <span className="font-bold text-amber-600 dark:text-amber-400">0 MMK</span> for <span className="font-semibold text-indigo-600 dark:text-indigo-400">{currentMonthName} {year}</span>?
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 text-left">
                  💡 This resets only the budget target amount to 0 for {currentMonthName} {year}. The category and past expense history remain safely preserved.
                </p>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  disabled={isResettingItem}
                  onClick={() => setCategoryToReset(null)}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isResettingItem}
                  onClick={handleConfirmReset}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md shadow-amber-600/20 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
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
      {categoryToRemove && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isRemovingCategory) setCategoryToRemove(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
            <div className="p-6">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-center justify-center text-rose-500 dark:text-rose-400 mb-4 mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>

              <div className="text-center mb-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">Remove Budget Category</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Are you sure you want to remove <span className="font-semibold text-slate-900 dark:text-slate-100">"{categoryToRemove.name}"</span> from your budget?
                </p>
                <div className="mt-3 text-xs text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 rounded-xl p-3 text-left space-y-1">
                  <div className="font-bold flex items-center space-x-1.5 text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>Permanent Action</span>
                  </div>
                  <p className="text-rose-600 dark:text-rose-400 leading-relaxed pl-5">
                    This will remove the category and its budget limit. Past expense records linked to this category will remain preserved.
                  </p>
                </div>
                {removeError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-2.5 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg">
                    {removeError}
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  disabled={isRemovingCategory}
                  onClick={() => setCategoryToRemove(null)}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRemovingCategory}
                  onClick={handleConfirmRemoveCategory}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-600/20 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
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
