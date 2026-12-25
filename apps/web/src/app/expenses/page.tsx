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
import { SegmentedDonutCard } from '../../components/SegmentedDonutCard';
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

  // Most total expense amount category & donut slice calculation
  const { topCategory, topCategoryPercentage, categoryDonutItems } = useMemo(() => {
    if (!filteredTransactions.length || totalFilteredExpense <= 0) {
      return { topCategory: null, topCategoryPercentage: 0, categoryDonutItems: [] };
    }

    const categoryMap: Record<string, { id: string; name: string; color?: string; total: number; count: number }> = {};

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

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Authenticating session..." theme="rose" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
            Expense
          </h1>
          <div className="flex items-center space-x-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            <span>All outgoing transactions for <strong className="text-[#080E49] dark:text-slate-200">{currentMonthName} {year}</strong></span>
            <InfoTooltip content="Track and categorize every outgoing transaction across your cash and digital accounts." />
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            onClick={() => {
              loadTransactions(true);
              refreshData();
            }}
            disabled={isRefreshing || loading}
            title="Refresh expenses data"
            className="p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex-1 sm:flex-initial py-2.5 px-4 bg-[#BE123C] hover:bg-[#9F1239] text-white font-semibold rounded-full text-xs sm:text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* 2-Column Top Summary: KPIs + Segmented Expense Donut Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total expense
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-300 tabular-nums">
                {filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-[#BE123C] dark:text-rose-400 tracking-tight tabular-nums mt-2">
              {formatMMK(totalFilteredExpense)}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              {searchTerm || selectedWallet !== 'ALL' || selectedCategory !== 'ALL'
                ? `Filtered total in ${currentMonthName}`
                : `Total spent in ${currentMonthName} ${year}`}
            </p>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Top category
              </span>
              {topCategory && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
                  {topCategoryPercentage}% share
                </span>
              )}
            </div>
            {topCategory ? (
              <>
                <div className="text-2xl font-black text-[#080E49] dark:text-white tracking-tight tabular-nums mt-2">
                  {formatMMK(topCategory.total)}
                </div>
                <div className="flex items-center space-x-2 mt-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: topCategory.color || '#BE123C' }}
                  />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {topCategory.name}
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    ({topCategory.count})
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-300 dark:text-slate-600 tabular-nums mt-2">
                  0 MMK
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  No expenses logged yet
                </p>
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 flex">
          <SegmentedDonutCard
            title="Expense breakdown"
            subtitle={searchTerm || selectedWallet !== 'ALL' || selectedCategory !== 'ALL' ? 'Filtered spending share' : `Spending by category in ${currentMonthName}`}
            items={categoryDonutItems}
            centerLabel="Total spent"
            totalOverride={totalFilteredExpense}
            emptyText={`No expenses recorded in ${currentMonthName} yet.`}
            className="w-full"
            heightClass="h-44 sm:h-48"
          />
        </div>
      </div>

      {/* Filter, Search, and Sort Toolbar */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242] space-y-3 transition-colors">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Input with perfectly centered icon & clear button */}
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

          {/* Filters & Sorting Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-shrink-0">
            {/* Filter by Wallet */}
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

            {/* Filter by Category */}
            <div className="relative">
              <Tag className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242]/80 focus:bg-white dark:focus:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-xs sm:text-sm font-medium text-[#080E49] dark:text-slate-200 focus:ring-2 focus:ring-[#080E49]/15 dark:focus:ring-[#5B6CF9]/35 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none transition-all cursor-pointer appearance-none truncate"
              >
                <option value="ALL" className="dark:bg-[#0B0F26]">All Categories</option>
                {categories.filter((c) => c.type === 'EXPENSE').map((cat) => (
                  <option key={cat.id} value={cat.id} className="dark:bg-[#0B0F26]">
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
      <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">Recorded transactions</h2>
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
                <thead className="bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E7E9F2] dark:border-[#1C2242]">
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
                <tbody className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
                  {sortedTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors ${
                        smashingTxId === tx.id ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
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
            <div className="md:hidden divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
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
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {formatDateTime(tx.date)}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <span className="text-sm font-bold text-[#BE123C] dark:text-rose-400 tabular-nums whitespace-nowrap">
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
              className="py-2.5 px-4 bg-[#BE123C] hover:bg-[#9F1239] text-white font-semibold text-xs rounded-full transition-colors inline-flex items-center space-x-1.5"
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
