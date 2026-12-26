'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  TrendingUp,
  ArrowDown,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  X,
  ArrowDownToLine,
  Save,
  RotateCw,
  Search,
  MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS, formatDateTime, toLocalDateTimeInput } from '../../lib/utils';
import { AddIncomeModal } from '../../components/AddIncomeModal';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import api from '../../lib/api';

type IncomeStatusFilter = 'ALL' | 'PENDING' | 'PARTIAL' | 'RECEIVED';

export default function IncomesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const {
    month,
    year,
    accounts,
    refreshData,
    getCachedIncomes,
    setCachedIncomes,
  } = useFinance();

  const [incomesData, setIncomesData] = useState<any>(() => {
    return (
      getCachedIncomes(month, year) || {
        summary: { totalExpected: 0, totalActual: 0, totalDiff: 0 },
        items: [],
      }
    );
  });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Mobile search & status quick-filter (shown only when > 2 streams)
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<IncomeStatusFilter>('ALL');

  // Mobile tap-to-open detail sheet
  const [actionSheetPlan, setActionSheetPlan] = useState<any | null>(null);

  // Edit income state
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [editSource, setEditSource] = useState('');
  const [editExpectedAmount, setEditExpectedAmount] = useState('');
  const [editExpectedDate, setEditExpectedDate] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Receive payout state
  const [receivingPlan, setReceivingPlan] = useState<any | null>(null);
  const [receiveAccountId, setReceiveAccountId] = useState('');
  const [receiveAmount, setReceiveAmount] = useState('');
  const [receiveDate, setReceiveDate] = useState(() => toLocalDateTimeInput());
  const [receiveLoading, setReceiveLoading] = useState(false);
  const [deletingIncomeId, setDeletingIncomeId] = useState<string | null>(null);
  const [isDeletingIncome, setIsDeletingIncome] = useState(false);
  const [deleteIncomeError, setDeleteIncomeError] = useState<string | null>(null);
  const [smashingIncomeId, setSmashingIncomeId] = useState<string | null>(null);
  const [hiddenIncomeIds, setHiddenIncomeIds] = useState<string[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const loadIncomes = async (forceRefresh = false) => {
    if (!user) return;

    const cached = getCachedIncomes(month, year);
    if (cached && !forceRefresh) {
      setIncomesData(cached);
      return;
    }

    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get(`/incomes?month=${month}&year=${year}`);
      setIncomesData(res.data);
      setCachedIncomes(res.data, month, year);
    } catch (err) {
      console.error('Failed to load income streams:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const cached = getCachedIncomes(month, year);
    if (cached) {
      setIncomesData(cached);
    } else {
      loadIncomes(false);
    }
  }, [user, month, year]);

  useEffect(() => {
    const handleGlobalUpdate = () => loadIncomes(true);
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [user, month, year]);

  useEffect(() => {
    if (accounts.length > 0 && !receiveAccountId) setReceiveAccountId(accounts[0].id);
  }, [accounts.length]);

  const handleOpenReceive = (plan: any) => {
    setReceivingPlan(plan);
    const remaining = Number(plan.expectedAmount) - Number(plan.actualAmount);
    setReceiveAmount(String(remaining > 0 ? remaining : plan.expectedAmount));
    setReceiveDate(toLocalDateTimeInput());
  };

  const handleConfirmReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingPlan || !receiveAccountId) return;
    setReceiveLoading(true);
    try {
      await api.post(`/incomes/${receivingPlan.id}/receive`, {
        accountId: receiveAccountId,
        actualAmount: parseFloat(receiveAmount.replace(/,/g, '')),
        actualDate: new Date(receiveDate).toISOString(),
      });
      setReceivingPlan(null);
      showToast('Income received & added to wallet', 'success');
      await loadIncomes(true);
      refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to record payout.');
    } finally {
      setReceiveLoading(false);
    }
  };

  const handleOpenEdit = (plan: any) => {
    setEditingPlan(plan);
    setEditSource(plan.source);
    setEditExpectedAmount(String(plan.expectedAmount));
    setEditExpectedDate(plan.expectedDate ? toLocalDateTimeInput(plan.expectedDate) : '');
    setEditDescription(plan.description || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    setEditLoading(true);
    try {
      await api.put(`/incomes/${editingPlan.id}`, {
        source: editSource.trim(),
        expectedAmount: parseFloat(editExpectedAmount.replace(/,/g, '')),
        expectedDate: editExpectedDate ? new Date(editExpectedDate).toISOString() : null,
        month: editingPlan.month,
        year: editingPlan.year,
        description: editDescription.trim() || null,
      });
      setEditingPlan(null);
      showToast('Income updated successfully', 'success');
      await loadIncomes(true);
      refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update income entry.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = (id: string) => {
    setDeleteIncomeError(null);
    setDeletingIncomeId(id);
  };

  const handleConfirmDelete = async () => {
    if (!deletingIncomeId) return;
    const id = deletingIncomeId;
    setIsDeletingIncome(true);
    setDeleteIncomeError(null);
    try {
      await api.delete(`/incomes/${id}`);
      setDeletingIncomeId(null);
      setIsDeletingIncome(false);
      setSmashingIncomeId(id);
      showToast('Income entry deleted', 'delete');
      setTimeout(() => {
        setHiddenIncomeIds((prev) => [...prev, id]);
        setSmashingIncomeId(null);
        loadIncomes(true);
        refreshData();
      }, 380);
    } catch (err: any) {
      console.error('Failed to delete income:', err);
      setDeleteIncomeError(err.response?.data?.message || 'Failed to delete income entry.');
      setIsDeletingIncome(false);
    }
  };

  const visibleIncomeItems = useMemo(
    () => (incomesData.items || []).filter((plan: any) => !hiddenIncomeIds.includes(plan.id)),
    [incomesData.items, hiddenIncomeIds]
  );

  const mobileFilteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return visibleIncomeItems.filter((plan: any) => {
      const matchesStatus = statusFilter === 'ALL' || plan.status === statusFilter;
      const matchesSearch =
        !q ||
        plan.source?.toLowerCase().includes(q) ||
        plan.description?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [visibleIncomeItems, searchTerm, statusFilter]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Authenticating session..." theme="sky" />
      </div>
    );
  }

  const currentMonthName = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const receivedCount = visibleIncomeItems.filter((p: any) => p.status === 'RECEIVED').length;
  const pendingCount = visibleIncomeItems.filter((p: any) => p.status === 'PENDING').length;
  const totalExpected = Number(incomesData.summary?.totalExpected || 0);
  const totalActual = Number(incomesData.summary?.totalActual || 0);
  const totalDiff = Number(incomesData.summary?.totalDiff || 0);
  const collectionPct =
    totalExpected > 0 ? Math.min(Math.round((totalActual / totalExpected) * 100), 100) : 0;
  const showMobileFilterBar = visibleIncomeItems.length > 2;

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mt-4 sm:-mt-6 md:mt-0 -mx-5 px-5 py-2 bg-white/65 dark:bg-[#050714]/65 backdrop-blur-md border-b border-white/50 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none md:border-b-0 md:dark:border-b-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Income
            </h1>
            <InfoTooltip content="Track planned revenue streams, salary, and side hustles with actual bank deposits." />
          </div>
          <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Planned &amp; received payouts for{' '}
            <strong className="text-[#080E49] dark:text-slate-200">
              {currentMonthName} {year}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              loadIncomes(true);
              refreshData();
            }}
            disabled={isRefreshing || loading}
            title="Refresh income streams"
            aria-label="Refresh income streams"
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
            className="py-2 px-3.5 md:py-2.5 md:px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-xs md:text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap active:scale-[0.98]"
          >
            <ArrowDown className="w-4 h-4 flex-shrink-0" />
            <span>Add Income</span>
          </button>
        </div>
      </div>

      {/* 2. MOBILE Combined Total expected Summary Card */}
      <div className="md:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total expected
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] tabular-nums whitespace-nowrap">
              {receivedCount} of {visibleIncomeItems.length} received • {collectionPct}%
            </span>
          </div>
          <div className="text-3xl font-black text-[#080E49] dark:text-white mt-1.5 tracking-tight tabular-nums">
            {formatMMK(totalExpected)}
          </div>
        </div>

        <div className="pt-3.5 border-t border-[#E7E9F2] dark:border-[#1C2242] grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total received
            </div>
            <div className="text-base font-black text-[#0F766E] dark:text-teal-400 mt-0.5 tabular-nums">
              {formatMMK(totalActual)}
            </div>
          </div>
          <div className="border-l border-[#E7E9F2] dark:border-[#1C2242] pl-3">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Difference
            </div>
            <div
              className={`text-base font-black mt-0.5 tabular-nums ${
                totalDiff >= 0
                  ? 'text-[#0F766E] dark:text-teal-400'
                  : 'text-[#B45309] dark:text-amber-400'
              }`}
            >
              {formatMMK(totalDiff)}
            </div>
          </div>
        </div>

        {/* Collection progress bar running along bottom edge */}
        <div className="space-y-1.5">
          <div className="w-full h-2 bg-[#ECEEF6] dark:bg-[#1C2242] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F766E] dark:bg-teal-400 rounded-full transition-all duration-500"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* DESKTOP 3-KPI Summary Strip + Collection Bar (Unchanged V1) */}
      <div className="hidden md:block space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total expected</div>
            <div className="text-2xl font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
              {formatMMK(incomesData.summary.totalExpected)}
            </div>
          </div>
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total received</div>
            <div className="text-2xl font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums">
              {formatMMK(incomesData.summary.totalActual)}
            </div>
          </div>
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Difference</div>
            <div className={`text-2xl font-black mt-1.5 tabular-nums ${incomesData.summary.totalDiff >= 0 ? 'text-[#0F766E] dark:text-teal-400' : 'text-[#B45309] dark:text-amber-400'}`}>
              {formatMMK(incomesData.summary.totalDiff)}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl px-5 py-3.5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#080E49] dark:text-slate-100">Collection progress</span>
            <span className="font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {receivedCount} of {visibleIncomeItems.length} received • {collectionPct}%
            </span>
          </div>
          <div className="w-full h-2.5 bg-[#ECEEF6] dark:bg-[#1C2242] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F766E] dark:bg-teal-400 rounded-full transition-all duration-500"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3 & 4. Income streams */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden transition-colors">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              Income streams
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
              {visibleIncomeItems.length} {visibleIncomeItems.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          {/* Compact Search + Quick Filter Pills (hidden on mobile when <= 2 streams) */}
          {showMobileFilterBar && (
            <div className="md:hidden space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search source or note..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-8 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl text-xs text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#080E49]/15"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {(['ALL', 'PENDING', 'PARTIAL', 'RECEIVED'] as IncomeStatusFilter[]).map((key) => {
                  const active = statusFilter === key;
                  const label =
                    key === 'ALL'
                      ? 'All'
                      : key === 'PENDING'
                      ? `Pending${pendingCount > 0 ? ` (${pendingCount})` : ''}`
                      : key === 'PARTIAL'
                      ? 'Partial'
                      : 'Received';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
                        active
                          ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                          : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {loading && incomesData.items.length === 0 ? (
          <div className="py-12 flex justify-center">
            <ProgressLoading message="Fetching income streams..." theme="sky" />
          </div>
        ) : visibleIncomeItems.length > 0 ? (
          <>
            {/* Desktop Table View (Unchanged V1) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-[#E7E9F2] dark:border-[#1C2242]">
                  <tr>
                    <th className="px-6 py-3.5">Source</th>
                    <th className="px-6 py-3.5">Expected Date</th>
                    <th className="px-6 py-3.5">Expected</th>
                    <th className="px-6 py-3.5">Received</th>
                    <th className="px-6 py-3.5">Diff</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
                  {visibleIncomeItems.map((plan: any) => {
                    const isReceived = plan.status === 'RECEIVED';
                    const isPartial = plan.status === 'PARTIAL';
                    return (
                      <tr
                        key={plan.id}
                        className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors ${
                          smashingIncomeId === plan.id ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                        }`}
                      >
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100">{plan.source}</div>
                          {plan.description && (
                            <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{plan.description}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {plan.expectedDate ? formatDateTime(plan.expectedDate) : '—'}
                        </td>
                        <td className="px-6 py-4 font-bold text-[#080E49] dark:text-slate-100 tabular-nums">{formatMMK(plan.expectedAmount)}</td>
                        <td className="px-6 py-4 font-bold text-[#0F766E] dark:text-teal-400 tabular-nums">{formatMMK(plan.actualAmount)}</td>
                        <td className="px-6 py-4">
                          <span className={`text-xs font-bold px-2 py-1 rounded-full tabular-nums ${plan.diff >= 0 ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300' : 'bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300'}`}>
                            {plan.diff >= 0 ? '+' : ''}{formatMMK(plan.diff)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {isReceived ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Received
                            </span>
                          ) : isPartial ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300">
                              <Clock className="w-3.5 h-3.5" />
                              Partial
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-600 dark:text-slate-300 border border-[#E7E9F2] dark:border-[#1C2242]">
                              <Clock className="w-3.5 h-3.5" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleOpenEdit(plan)}
                              title="Edit this income entry"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-lg transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            {!isReceived && (
                              <button
                                onClick={() => handleOpenReceive(plan)}
                                title="Record a received payout"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold text-xs rounded-full transition-colors"
                              >
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                                Receive
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(plan.id)}
                              title="Delete income entry"
                              className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 4. Mobile Income Stream Cards (Receive primary; Edit & Delete in tap sheet) */}
            <div className="md:hidden divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
              {mobileFilteredItems.length > 0 ? (
                mobileFilteredItems.map((plan: any) => {
                  const isReceived = plan.status === 'RECEIVED';
                  const isPartial = plan.status === 'PARTIAL';
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setActionSheetPlan(plan)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActionSheetPlan(plan);
                        }
                      }}
                      className={`p-4 space-y-3 active:bg-[#F6F7FB]/80 dark:active:bg-[#141936]/60 transition-colors cursor-pointer ${
                        smashingIncomeId === plan.id
                          ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                          : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[#080E49] dark:text-slate-100 text-sm truncate">
                            {plan.source}
                          </div>
                          {plan.description && (
                            <div className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 break-words">
                              {plan.description}
                            </div>
                          )}
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                            Date: {plan.expectedDate ? formatDateTime(plan.expectedDate) : '—'}
                          </div>
                        </div>
                        <div className="flex-shrink-0">
                          {isReceived ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300">
                              <CheckCircle2 className="w-3 h-3" />
                              Received
                            </span>
                          ) : isPartial ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300">
                              <Clock className="w-3 h-3" />
                              Partial
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-600 dark:text-slate-300 border border-[#E7E9F2] dark:border-[#1C2242]">
                              <Clock className="w-3 h-3" />
                              Pending
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-[#F6F7FB] dark:bg-[#141936] p-2.5 rounded-2xl text-center tabular-nums">
                        <div>
                          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                            Expected
                          </div>
                          <div className="text-xs font-bold text-[#080E49] dark:text-slate-100 mt-0.5">
                            {formatMMK(plan.expectedAmount)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                            Received
                          </div>
                          <div className="text-xs font-bold text-[#0F766E] dark:text-teal-400 mt-0.5">
                            {formatMMK(plan.actualAmount)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                            Diff
                          </div>
                          <div
                            className={`text-xs font-bold mt-0.5 ${
                              plan.diff >= 0
                                ? 'text-[#0F766E] dark:text-teal-300'
                                : 'text-[#B45309] dark:text-amber-400'
                            }`}
                          >
                            {plan.diff >= 0 ? '+' : ''}
                            {formatMMK(plan.diff)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        {!isReceived && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenReceive(plan);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold text-xs rounded-full transition-colors"
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            Receive
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="More income options"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionSheetPlan(plan);
                          }}
                          className="w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-400 flex items-center justify-center"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-10 px-4 text-center text-xs text-slate-400 space-y-2">
                  <p>No income streams match this filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('ALL');
                    }}
                    className="font-semibold text-[#080E49] dark:text-[#8D9AFA] hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-16 space-y-3 px-4">
            <TrendingUp className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No income streams for {currentMonthName}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
              Add salary, freelance income, or any expected revenue to start tracking planned vs.
              actual receipts.
            </p>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="py-2.5 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold text-xs rounded-full transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Income Stream
            </button>
          </div>
        )}
      </div>

      {/* Mobile Income Detail Action Sheet */}
      {actionSheetPlan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetPlan(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />

              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-base text-[#080E49] dark:text-white">
                    {actionSheetPlan.source}
                  </div>
                  <span className="text-xs font-bold text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
                    {formatMMK(actionSheetPlan.expectedAmount)}
                  </span>
                </div>
                {actionSheetPlan.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] p-3 rounded-2xl leading-relaxed break-words">
                    {actionSheetPlan.description}
                  </p>
                )}
                <div className="text-[11px] text-slate-400 tabular-nums">
                  Date:{' '}
                  {actionSheetPlan.expectedDate
                    ? formatDateTime(actionSheetPlan.expectedDate)
                    : '—'}
                </div>
              </div>

              <div className="space-y-2">
                {actionSheetPlan.status !== 'RECEIVED' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = actionSheetPlan;
                      setActionSheetPlan(null);
                      handleOpenReceive(target);
                    }}
                    className="w-full py-3 rounded-2xl bg-[#080E49] dark:bg-[#3B49DF] text-sm font-bold text-white flex items-center justify-center gap-2"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                    <span>Receive payout</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetPlan;
                    setActionSheetPlan(null);
                    handleOpenEdit(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] text-sm font-bold text-[#080E49] dark:text-white flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit income</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = actionSheetPlan.id;
                    setActionSheetPlan(null);
                    handleDelete(targetId);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete income</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionSheetPlan(null)}
                  className="w-full py-2 text-xs font-semibold text-slate-400"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Add Income Modal */}
      <AddIncomeModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => loadIncomes(true)}
      />

      {/* Edit Income Modal */}
      {editingPlan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#050714]/65 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingPlan(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md overflow-hidden animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center">
                    <Edit2 className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                      Edit Income Entry
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Update source, amount, or expected date
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingPlan(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-[#1C2242]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Income Source
                  </label>
                  <input
                    type="text"
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                    required
                    placeholder="e.g. Monthly Salary, Freelance Project..."
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Expected Amount (MMK)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={editExpectedAmount}
                      onChange={(e) => setEditExpectedAmount(e.target.value)}
                      required
                      min={1}
                      className="w-full text-xl font-bold tabular-nums px-4 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {editExpectedAmount && Number(editExpectedAmount) > 0 && (
                    <p className="text-xs font-semibold text-[#0F766E] dark:text-teal-400 mt-1 pl-1 tabular-nums">
                      {formatMMK(Number(editExpectedAmount))}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={editExpectedDate}
                    onChange={(e) => setEditExpectedDate(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Additional notes..."
                    className="w-full text-sm px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:text-xs"
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    {editLoading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Receive Payout Modal */}
      {receivingPlan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#050714]/65 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setReceivingPlan(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md overflow-hidden animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center">
                    <ArrowDownToLine className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                      Record Payout
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Deposit from &quot;{receivingPlan.source}&quot;
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setReceivingPlan(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-[#1C2242]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmReceive} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Deposit Into
                  </label>
                  <select
                    value={receiveAccountId}
                    onChange={(e) => setReceiveAccountId(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                        {acc.name} ({formatMMK(acc.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Amount Received (MMK)
                  </label>
                  <input
                    type="number"
                    value={receiveAmount}
                    onChange={(e) => setReceiveAmount(e.target.value)}
                    required
                    min={1}
                    className="w-full text-2xl font-bold tabular-nums text-[#080E49] dark:text-slate-100 px-4 py-3 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  />
                  {receiveAmount && Number(receiveAmount) > 0 && (
                    <p className="text-xs text-[#0F766E] dark:text-teal-400 font-semibold mt-1 pl-1 tabular-nums">
                      {formatMMK(Number(receiveAmount))}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Date &amp; Time Received
                  </label>
                  <input
                    type="datetime-local"
                    value={receiveDate}
                    onChange={(e) => setReceiveDate(e.target.value)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none text-[#080E49] dark:text-slate-100"
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setReceivingPlan(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={receiveLoading}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                    {receiveLoading ? 'Recording...' : 'Confirm Deposit'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDeleteModal
        isOpen={!!deletingIncomeId}
        title="Delete Income Entry"
        description="Are you sure you want to delete this income entry?"
        warningTitle="Cannot Be Undone"
        warningText="This income record will be permanently removed."
        confirmLabel="Delete Income"
        isDeleting={isDeletingIncome}
        error={deleteIncomeError}
        onClose={() => {
          if (!isDeletingIncome) setDeletingIncomeId(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
