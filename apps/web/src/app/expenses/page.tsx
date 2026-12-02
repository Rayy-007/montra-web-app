'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Receipt,
  Plus,
  Trash2,
  Search,
  Filter,
  ArrowDownRight,
  Wallet,
  RotateCw,
  Edit2,
  Tag,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  X,
  TrendingDown,
  Flame
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { formatMMK, MONTHS, formatDateTime } from '../../lib/utils';
import { AddExpenseModal } from '../../components/AddExpenseModal';
import { EditExpenseModal } from '../../components/EditExpenseModal';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { CategoryBadge } from '../../components/CategoryIcon';
import { WalletBadge } from '../../components/WalletBadge';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import { useToast } from '../../context/ToastContext';
import api from '../../lib/api';

export default function ExpensesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    month,
    year,
    accounts,
    categories,
    refreshData,
    getCachedExpenses,
    setCachedExpenses
  } = useFinance();

  const [transactions, setTransactions] = useState<any[]>(() => {
    return getCachedExpenses(month, year) || [];
  });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<any | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);
  const [deleteTxError, setDeleteTxError] = useState<string | null>(null);
  const [smashingTxId, setSmashingTxId] = useState<string | null>(null);
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWallet, setSelectedWallet] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const loadTransactions = async (forceRefresh = false) => {
    if (!user) return;

    // Check cache first for instant display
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
    // When month or year changes, check cache or fetch
    const cached = getCachedExpenses(month, year);
    if (cached) {
      setTransactions(cached);
    } else {
      loadTransactions(false);
    }
  }, [user, month, year]);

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

  const filteredTransactions = transactions.filter((tx) => {
    const matchesSearch = !searchTerm.trim() ||
      tx.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.category?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.account?.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesWallet = selectedWallet === 'ALL' || tx.accountId === selectedWallet;
    const matchesCategory = selectedCategory === 'ALL' || tx.categoryId === selectedCategory;
    return matchesSearch && matchesWallet && matchesCategory;
  });

  const sortedTransactions = [...filteredTransactions].sort((a, b) => {
    if (sortBy === 'date') {
      const timeA = new Date(a.date).getTime();
      const timeB = new Date(b.date).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    } else {
      const amountA = Number(a.amount);
      const amountB = Number(b.amount);
      return sortOrder === 'asc' ? amountA - amountB : amountB - amountA;
    }
  });

  const totalFilteredExpense = filteredTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0);

  // Most total expense amount category & top-3 share calculation
  const { topCategory, topCategoryPercentage, topCategories } = useMemo(() => {
    if (!filteredTransactions.length || totalFilteredExpense <= 0) {
      return { topCategory: null, topCategoryPercentage: 0, topCategories: [] };
    }

    const categoryMap: Record<string, { id: string; name: string; color?: string; total: number; count: number }> = {};

    filteredTransactions.forEach((tx) => {
      const catId = tx.categoryId || tx.category?.id || 'uncategorized';
      const catName = tx.category?.name || 'Uncategorized';
      const catColor = tx.category?.color || '#f43f5e';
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
      topCategories: sorted.slice(0, 3).map((cat) => ({
        ...cat,
        pct: Math.round((cat.total / totalFilteredExpense) * 100),
      })),
    };
  }, [filteredTransactions, totalFilteredExpense]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Authenticating session..." theme="rose" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Sky-Mist Spotlight Header (Reference Screen 2 Mood) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-100/95 via-sky-50/80 to-white dark:from-sky-950/70 dark:via-slate-900 dark:to-slate-950 p-4 sm:p-6 border border-sky-200/80 dark:border-sky-800/50 shadow-sm space-y-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-sky-300/25 dark:bg-sky-500/10 blur-3xl"
        />

        {/* Title & Single-Row Mobile Action Dock */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-rose-600 dark:text-rose-400 text-xs font-bold uppercase tracking-wider">
              <Receipt className="w-4 h-4" />
              <span>Expense Ledger</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
              Expenses
            </h1>
            <div className="flex items-center space-x-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium mt-1">
              <span className="font-semibold text-slate-800 dark:text-slate-200">{currentMonthName} {year}</span>
              <InfoTooltip content="Track and categorize every outgoing transaction across your cash and digital accounts with real-time analytics." />
            </div>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {/* Refresh Button */}
            <button
              onClick={() => {
                loadTransactions(true);
                refreshData();
              }}
              disabled={isRefreshing || loading}
              title="Refresh expenses data"
              className="p-2.5 bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold rounded-xl text-sm shadow-sm transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-rose-600 dark:text-rose-400' : ''}`} />
              <span className="hidden sm:inline text-xs font-semibold">
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </span>
            </button>

            {/* Add Expense Button */}
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex-1 sm:flex-initial py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-lg shadow-rose-600/20 transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 flex-shrink-0" />
              <span>Add New Expense</span>
            </button>
          </div>
        </div>

        {/* Featured Expense Spotlight Card (KPIs + Live Top-3 Category Share Strip) */}
        <div className="relative z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-sky-100 dark:border-slate-800 shadow-lg shadow-sky-900/5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:divide-x sm:divide-slate-100 dark:sm:divide-slate-800">
            {/* Total Expense */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-rose-600 dark:text-rose-400 text-xs font-bold uppercase tracking-wider">
                  <TrendingDown className="w-4 h-4" />
                  <span>Total Expense</span>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 tabular-nums">
                  {filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 tracking-tight tabular-nums">
                {formatMMK(totalFilteredExpense)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {searchTerm || selectedWallet !== 'ALL' || selectedCategory !== 'ALL' ? (
                  <span>Filtered expenses for <strong className="text-slate-700 dark:text-slate-300">{currentMonthName} {year}</strong></span>
                ) : (
                  <span>Total spending logged in <strong className="text-slate-700 dark:text-slate-300">{currentMonthName} {year}</strong></span>
                )}
              </p>
            </div>

            {/* Top Spending Category */}
            <div className="sm:pl-4 space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider">
                  <Flame className="w-4 h-4" />
                  <span>Top Spending Category</span>
                </div>
                {topCategory && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60 tabular-nums">
                    {topCategoryPercentage}% of total
                  </span>
                )}
              </div>
              {topCategory ? (
                <>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight tabular-nums">
                    {formatMMK(topCategory.total)}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: topCategory.color || '#f43f5e' }}
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {topCategory.name}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      ({topCategory.count} {topCategory.count === 1 ? 'transaction' : 'transactions'})
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-2xl sm:text-3xl font-black text-slate-400 dark:text-slate-600 tracking-tight tabular-nums">
                    0 MMK
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    No expense transactions logged yet
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Live Top-3 Category Stacked Distribution Strip */}
          {topCategories.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5">
                {topCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500"
                    style={{
                      width: `${Math.max(cat.pct, 4)}%`,
                      backgroundColor: cat.color || '#f43f5e',
                    }}
                    title={`${cat.name}: ${cat.pct}%`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {topCategories.map((cat) => (
                  <span key={cat.id} className="inline-flex items-center space-x-1.5">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: cat.color || '#f43f5e' }}
                    />
                    <span className="truncate max-w-[140px]">{cat.name}</span>
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums">{cat.pct}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter, Search, and Sort Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3 transition-colors">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Input with perfectly centered icon & clear button */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search description, category, or wallet..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/70 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 focus:outline-none transition-all shadow-sm"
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

          {/* Filters & Sorting Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-shrink-0">
            {/* Filter by Wallet */}
            <div className="relative">
              <Wallet className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedWallet}
                onChange={(e) => setSelectedWallet(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/70 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 focus:outline-none transition-all cursor-pointer shadow-sm appearance-none truncate"
              >
                <option value="ALL" className="dark:bg-slate-800">All Wallets</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id} className="dark:bg-slate-800">
                    {acc.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Filter by Category */}
            <div className="relative">
              <Tag className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/70 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 focus:outline-none transition-all cursor-pointer shadow-sm appearance-none truncate"
              >
                <option value="ALL" className="dark:bg-slate-800">All Categories</option>
                {categories.filter((c) => c.type === 'EXPENSE').map((cat) => (
                  <option key={cat.id} value={cat.id} className="dark:bg-slate-800">
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Sort Options */}
            <div className="relative">
              <ArrowUpDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={`${sortBy}-${sortOrder}`}
                onChange={(e) => {
                  const [field, order] = e.target.value.split('-') as ['date' | 'amount', 'asc' | 'desc'];
                  setSortBy(field);
                  setSortOrder(order);
                }}
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/70 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 focus:outline-none transition-all cursor-pointer shadow-sm appearance-none truncate"
              >
                <option value="date-desc" className="dark:bg-slate-800">Date (Newest first)</option>
                <option value="date-asc" className="dark:bg-slate-800">Date (Oldest first)</option>
                <option value="amount-desc" className="dark:bg-slate-800">Amount (Highest first)</option>
                <option value="amount-asc" className="dark:bg-slate-800">Amount (Lowest first)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Active Filter Chips & Reset */}
        {(searchTerm || selectedWallet !== 'ALL' || selectedCategory !== 'ALL') && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400 flex-wrap gap-1">
              <span>Active filters:</span>
              {searchTerm && (
                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 font-medium px-2 py-0.5 rounded-md">
                  Search: "{searchTerm}"
                </span>
              )}
              {selectedWallet !== 'ALL' && (
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded-md">
                  Wallet: {accounts.find((a) => a.id === selectedWallet)?.name}
                </span>
              )}
              {selectedCategory !== 'ALL' && (
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium px-2 py-0.5 rounded-md">
                  Category: {categories.find((c) => c.id === selectedCategory)?.name}
                </span>
              )}
            </div>
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedWallet('ALL');
                setSelectedCategory('ALL');
              }}
              className="font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 flex items-center space-x-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear all</span>
            </button>
          </div>
        )}
      </div>

      {/* Expense Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Recorded Transactions</h2>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {sortedTransactions.length} of {transactions.length} expenses
          </span>
        </div>

        {loading && transactions.length === 0 ? (
          <ProgressLoading message="Fetching expense transactions..." theme="rose" />
        ) : sortedTransactions.length > 0 ? (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    {/* Sortable Date Header */}
                    <th
                      onClick={() => handleToggleSort('date')}
                      className="px-6 py-3.5 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none group"
                      title="Click to sort by Date"
                    >
                      <div className="flex items-center space-x-1.5">
                        <span className={sortBy === 'date' ? 'text-rose-600 dark:text-rose-400' : ''}>Date</span>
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
                    {/* Sortable Amount Header */}
                    <th
                      onClick={() => handleToggleSort('amount')}
                      className="px-6 py-3.5 text-right cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors select-none group"
                      title="Click to sort by Amount"
                    >
                      <div className="flex items-center justify-end space-x-1.5">
                        <span className={sortBy === 'amount' ? 'text-rose-600 dark:text-rose-400' : ''}>Amount</span>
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
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors ${
                        smashingTxId === tx.id ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                      }`}
                    >
                      <td className="px-6 py-4 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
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
                      <td className="px-6 py-4 text-right font-bold text-rose-600 dark:text-rose-400">
                        -{formatMMK(tx.amount)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          {/* Edit Button */}
                          <button
                            onClick={() => setEditingTx(tx)}
                            title="Edit expense details"
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          {/* Delete Button */}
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

            {/* Mobile Card List View */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {sortedTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className={`p-4 flex items-center justify-between gap-3 ${
                    smashingTxId === tx.id ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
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
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{tx.description}</p>
                    )}
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {formatDateTime(tx.date)}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                      -{formatMMK(tx.amount)}
                    </span>
                    <button
                      onClick={() => setEditingTx(tx)}
                      title="Edit expense"
                      className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(tx.id)}
                      title="Delete expense"
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-16 space-y-3">
            <Receipt className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">No expenses found</div>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              You haven't logged any expenses matching this criteria for {currentMonthName}.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl transition-all inline-flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log First Expense</span>
            </button>
          </div>
        )}
      </div>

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
