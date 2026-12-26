'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  PiggyBank,
  Plus,
  Laptop,
  ShieldCheck,
  Sparkles,
  Wallet,
  ArrowRight,
  Trash2,
  Edit2,
  X,
  Check,
  RotateCw,
  MinusCircle,
  PlusCircle,
  Info,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS, formatDateTime, toLocalDateTimeInput } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { SegmentedDonutCard } from '../../components/SegmentedDonutCard';
import { WalletLogo } from '../../components/WalletLogo';
import { BRAND_PRESET_COLORS, normalizeLegacyColor } from '../../lib/colorPalette';
import api from '../../lib/api';

const GOAL_ICONS = [
  { id: 'Laptop', label: 'Laptop / Tech', icon: Laptop },
  { id: 'PiggyBank', label: 'General Savings', icon: PiggyBank },
  { id: 'ShieldCheck', label: 'Emergency Fund', icon: ShieldCheck },
  { id: 'Sparkles', label: 'Life Goal', icon: Sparkles },
];

const GOAL_COLORS = BRAND_PRESET_COLORS;

export default function SavingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { accounts, month, year, refreshData } = useFinance();

  const [savingsData, setSavingsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Mobile Goal Action Sheet & Collapsible Bottom Note
  const [actionSheetGoal, setActionSheetGoal] = useState<any | null>(null);
  const [isNoteCollapsed, setIsNoteCollapsed] = useState(false);

  // Create / Edit Goal Modal
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalIcon, setGoalIcon] = useState('PiggyBank');
  const [goalColor, setGoalColor] = useState<string>('#080E49');
  const [savingGoal, setSavingGoal] = useState(false);

  // Allocate / Save Money Modal
  const [allocModalGoal, setAllocModalGoal] = useState<any | null>(null);
  const [allocDirection, setAllocDirection] = useState<'ADD' | 'WITHDRAW'>('ADD');
  const [allocMode, setAllocMode] = useState<'TRANSFER_AND_SAVE' | 'EARMARK'>('TRANSFER_AND_SAVE');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [allocAmount, setAllocAmount] = useState('');
  const [allocNote, setAllocNote] = useState('');
  const [allocDate, setAllocDate] = useState(() => toLocalDateTimeInput());
  const [allocSubmitting, setAllocSubmitting] = useState(false);
  const [allocError, setAllocError] = useState('');

  // Custom Delete Modals
  const [deletingGoal, setDeletingGoal] = useState<any | null>(null);
  const [isDeletingGoal, setIsDeletingGoal] = useState(false);
  const [deleteGoalError, setDeleteGoalError] = useState<string | null>(null);
  const [deletingAllocation, setDeletingAllocation] = useState<any | null>(null);
  const [isDeletingAllocation, setIsDeletingAllocation] = useState(false);
  const [deleteAllocationError, setDeleteAllocationError] = useState<string | null>(null);
  const [smashingGoalId, setSmashingGoalId] = useState<string | null>(null);
  const [smashingAllocId, setSmashingAllocId] = useState<string | null>(null);
  const [hiddenGoalIds, setHiddenGoalIds] = useState<string[]>([]);
  const [hiddenAllocIds, setHiddenAllocIds] = useState<string[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    try {
      if (localStorage.getItem('montra-goals-note-collapsed') === 'true') {
        setIsNoteCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleNoteCollapsed = () => {
    setIsNoteCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('montra-goals-note-collapsed', String(next));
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

  const loadSavings = useCallback(
    async (isRefresh = false) => {
      if (!user) return;
      if (isRefresh) setIsRefreshing(true);
      else setLoading(true);
      try {
        const res = await api.get(`/savings?month=${month}&year=${year}`);
        setSavingsData(res.data);
      } catch (err) {
        console.error('Failed to load savings goals:', err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [user, month, year]
  );

  useEffect(() => {
    if (user) loadSavings(false);
  }, [user, month, year, loadSavings]);

  useEffect(() => {
    const handleGlobalUpdate = () => loadSavings(true);
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [loadSavings]);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalTarget('');
    setGoalIcon('Laptop');
    setGoalColor('#080E49');
    setIsGoalModalOpen(true);
  };

  const openEditGoal = (goal: any) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalTarget(goal.targetAmount ? String(goal.targetAmount) : '');
    setGoalIcon(goal.icon || 'PiggyBank');
    setGoalColor(normalizeLegacyColor(goal.color, '#080E49'));
    setIsGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalName.trim()) return;

    setSavingGoal(true);
    try {
      const parsedTarget = goalTarget.trim() ? parseFloat(goalTarget.replace(/,/g, '')) : null;
      const payload = {
        name: goalName.trim(),
        targetAmount: parsedTarget && parsedTarget > 0 ? parsedTarget : null,
        icon: goalIcon,
        color: goalColor,
      };

      if (editingGoal) {
        await api.put(`/savings/goals/${editingGoal.id}`, payload);
      } else {
        await api.post('/savings/goals', payload);
      }

      setIsGoalModalOpen(false);
      showToast(editingGoal ? 'Savings goal updated' : 'Savings goal created', 'success');
      await loadSavings(true);
      await refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = (goal: any) => {
    setDeleteGoalError(null);
    setDeletingGoal(goal);
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deletingGoal) return;
    const { id, name } = deletingGoal;
    setIsDeletingGoal(true);
    setDeleteGoalError(null);
    try {
      await api.delete(`/savings/goals/${id}`);
      setDeletingGoal(null);
      setIsDeletingGoal(false);
      setSmashingGoalId(id);
      showToast(`Deleted "${name}" savings goal`, 'delete');
      setTimeout(() => {
        setHiddenGoalIds((prev) => [...prev, id]);
        setSmashingGoalId(null);
        loadSavings(true);
        refreshData();
      }, 380);
    } catch (err: any) {
      setDeleteGoalError(err.response?.data?.message || 'Failed to delete goal.');
      setIsDeletingGoal(false);
    }
  };

  const openAllocateModal = (goal: any, direction: 'ADD' | 'WITHDRAW' = 'ADD') => {
    setAllocModalGoal(goal);
    setAllocDirection(direction);
    setAllocError('');
    setAllocAmount('');
    setAllocNote('');
    setAllocDate(toLocalDateTimeInput());

    const savingsWallet =
      accounts.find((a) => a.role === 'SAVINGS_HOLDING' || a.type === 'SAVINGS') ||
      accounts.find((a) => a.name.toLowerCase().includes('aya')) ||
      accounts[0];
    const sourceWallet =
      accounts.find((a) => a.id !== savingsWallet?.id && a.role === 'DAILY_SPENDING') ||
      accounts.find((a) => a.id !== savingsWallet?.id) ||
      accounts[0];

    if (direction === 'WITHDRAW') {
      setAllocMode('EARMARK');
      const existingHolder = goal.walletBreakdown?.[0]?.accountId || savingsWallet?.id || '';
      setToAccountId(existingHolder);
    } else {
      setAllocMode(accounts.length >= 2 ? 'TRANSFER_AND_SAVE' : 'EARMARK');
      setFromAccountId(sourceWallet?.id || '');
      setToAccountId(savingsWallet?.id || '');
    }
  };

  const handleSubmitAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocModalGoal) return;
    setAllocError('');

    const rawAmount = parseFloat(allocAmount.replace(/,/g, '')) || 0;
    if (rawAmount <= 0) {
      setAllocError('Please enter an amount greater than 0.');
      return;
    }

    const signedAmount = allocDirection === 'WITHDRAW' ? -rawAmount : rawAmount;
    const effectiveMode = allocDirection === 'WITHDRAW' ? 'EARMARK' : allocMode;

    if (effectiveMode === 'TRANSFER_AND_SAVE' && (!fromAccountId || fromAccountId === toAccountId)) {
      setAllocError('Please choose two different wallets (From Wallet → Save In Wallet).');
      return;
    }

    setAllocSubmitting(true);
    try {
      await api.post('/savings/allocate', {
        goalId: allocModalGoal.id,
        mode: effectiveMode,
        fromAccountId: effectiveMode === 'TRANSFER_AND_SAVE' ? fromAccountId : null,
        toAccountId,
        amount: signedAmount,
        note: allocNote.trim() || null,
        date: new Date(allocDate).toISOString(),
      });

      setAllocModalGoal(null);
      showToast(
        allocDirection === 'ADD' ? 'Savings added successfully' : 'Savings updated',
        'success'
      );
      await Promise.all([loadSavings(true), refreshData()]);
    } catch (err: any) {
      setAllocError(err.response?.data?.message || 'Failed to save contribution.');
    } finally {
      setAllocSubmitting(false);
    }
  };

  const handleDeleteAllocation = (item: any) => {
    setDeleteAllocationError(null);
    setDeletingAllocation(item);
  };

  const handleConfirmDeleteAllocation = async () => {
    if (!deletingAllocation) return;
    const id = deletingAllocation.id;
    setIsDeletingAllocation(true);
    setDeleteAllocationError(null);
    try {
      await api.delete(`/savings/allocations/${id}`);
      setDeletingAllocation(null);
      setIsDeletingAllocation(false);
      setSmashingAllocId(id);
      showToast('Savings entry removed', 'delete');
      setTimeout(() => {
        setHiddenAllocIds((prev) => [...prev, id]);
        setSmashingAllocId(null);
        loadSavings(true);
        refreshData();
      }, 380);
    } catch (err: any) {
      setDeleteAllocationError(err.response?.data?.message || 'Failed to delete entry.');
      setIsDeletingAllocation(false);
    }
  };

  const getGoalIconComponent = (iconId: string) => {
    return GOAL_ICONS.find((i) => i.id === iconId)?.icon || PiggyBank;
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading your account..." theme="sky" />
      </div>
    );
  }

  const monthLabel = MONTHS.find((m) => m.value === month)?.label || 'Month';
  const goals: any[] = (savingsData?.goals || []).filter((g: any) => !hiddenGoalIds.includes(g.id));
  const walletHoldings: any[] = savingsData?.walletHoldings || [];
  const recentAllocations: any[] = (savingsData?.recentAllocations || []).filter(
    (a: any) => !hiddenAllocIds.includes(a.id)
  );
  const summary = savingsData?.summary || {
    totalSavedAllGoals: 0,
    totalTargetAllGoals: 0,
    savedSelectedMonth: 0,
    goalCount: 0,
  };

  const parsedTargetNumber = parseFloat(goalTarget.replace(/,/g, '')) || 0;
  const parsedAllocNumber = parseFloat(allocAmount.replace(/,/g, '')) || 0;
  const goalsDonutItems = goals
    .filter((g) => Number(g.totalSaved) > 0)
    .map((g) => ({
      id: g.id,
      name: g.name,
      value: Number(g.totalSaved),
      color: normalizeLegacyColor(g.color, '#080E49'),
      countLabel: g.progressPercent !== null ? `${g.progressPercent}%` : undefined,
    }));

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mt-4 sm:-mt-6 md:mt-0 -mx-5 px-5 py-2 bg-white/65 dark:bg-[#050714]/65 backdrop-blur-md border-b border-white/50 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none md:border-b-0 md:dark:border-b-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Goals
            </h1>
            <InfoTooltip content="Save money for goals like Laptop or General Savings inside AYA Bank or Cash—never counted as Expenses." />
          </div>
          <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Personal savings goals for{' '}
            <strong className="text-[#080E49] dark:text-slate-200">
              {monthLabel} {year}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => loadSavings(true)}
            disabled={isRefreshing || loading}
            aria-label="Refresh savings goals"
            className="w-9 h-9 md:w-auto md:h-auto md:p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateGoal}
            className="py-2 px-3.5 md:py-2.5 md:px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-xs md:text-sm transition-colors flex items-center justify-center space-x-1.5 whitespace-nowrap active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            <span>New Goal</span>
          </button>
        </div>
      </div>

      {/* 2 & 3. Top Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* 2. MOBILE Combined Total saved Summary Card */}
        <div className="lg:hidden bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total saved
            </div>
            <div className="text-3xl font-black text-[#080E49] dark:text-[#8D9AFA] mt-1.5 tracking-tight tabular-nums">
              {formatMMK(summary.totalSavedAllGoals)}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#E7E9F2] dark:border-[#1C2242] grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Added in {monthLabel} {year}
              </div>
              <div className="text-base font-black text-[#0F766E] dark:text-teal-400 mt-0.5 tabular-nums">
                +{formatMMK(summary.savedSelectedMonth)}
              </div>
            </div>
            <div className="border-l border-[#E7E9F2] dark:border-[#1C2242] pl-3 min-w-0">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Stored in wallets
              </div>
              {walletHoldings.length > 0 ? (
                <div className="mt-1 space-y-1">
                  {walletHoldings.slice(0, 2).map((wh) => (
                    <div
                      key={wh.accountId}
                      className="text-[11px] font-bold text-[#080E49] dark:text-slate-200 truncate tabular-nums"
                    >
                      {wh.accountName}: {formatMMK(wh.totalEarmarked)}
                    </div>
                  ))}
                  {walletHoldings.length > 2 && (
                    <div className="text-[10px] text-slate-400">
                      +{walletHoldings.length - 2} more
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs font-medium text-slate-400 mt-1 leading-tight">
                  No wallet money saved yet
                </div>
              )}
            </div>
          </div>
        </div>

        {/* DESKTOP 3 Separate KPI Boxes (Unchanged V1) */}
        <div className="hidden lg:grid lg:col-span-5 grid-cols-1 gap-3.5">
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total saved</div>
            <div className="text-2xl font-black text-[#080E49] dark:text-[#8D9AFA] mt-1.5 tabular-nums">
              {formatMMK(summary.totalSavedAllGoals)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Added in {monthLabel} {year}
            </div>
            <div className="text-2xl font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums">
              +{formatMMK(summary.savedSelectedMonth)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 sm:p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Stored in wallets
            </div>
            {walletHoldings.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {walletHoldings.map((wh) => {
                  const matchedAcc = accounts.find((a) => a.id === wh.accountId);
                  return (
                    <span
                      key={wh.accountId}
                      className="inline-flex items-center space-x-1.5 px-2 py-1 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <WalletLogo
                        name={wh.accountName}
                        type={matchedAcc?.type}
                        icon={matchedAcc?.icon}
                        color={matchedAcc?.color}
                        size="xs"
                      />
                      <span>{wh.accountName}:</span>
                      <span className="text-[#080E49] dark:text-[#8D9AFA] font-bold tabular-nums">
                        {formatMMK(wh.totalEarmarked)}
                      </span>
                    </span>
                  );
                })}
              </div>
            ) : (
              <div className="text-sm font-medium text-slate-400 mt-1.5">
                No wallet money saved yet
              </div>
            )}
          </div>
        </div>

        {/* 3. Goals allocation Card (subtitle hidden on mobile when 0 funded goals) */}
        <div className="lg:col-span-7 flex isolate">
          <SegmentedDonutCard
            title="Goals allocation"
            subtitle={
              goalsDonutItems.length > 0
                ? `Share across ${goalsDonutItems.length} funded ${goalsDonutItems.length === 1 ? 'goal' : 'goals'}`
                : undefined
            }
            items={goalsDonutItems}
            centerLabel="Total saved"
            totalOverride={summary.totalSavedAllGoals}
            emptyText="Add money to a savings goal to see your split."
            className="w-full rounded-3xl md:rounded-2xl"
            heightClass="h-44 sm:h-52"
          />
        </div>
      </div>

      {/* 4. Savings Goals Cards */}
      {loading && !savingsData ? (
        <div className="py-12 flex justify-center">
          <ProgressLoading message="Loading your savings goals..." theme="sky" />
        </div>
      ) : goals.length === 0 ? (
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA] mx-auto">
            <Laptop className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100">
              Create your first Savings Goal
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Start a <strong>Laptop Fund</strong> or <strong>General Savings</strong> goal and track
              how much sits in AYA Bank and Cash.
            </p>
          </div>
          <button
            onClick={openCreateGoal}
            className="inline-flex items-center space-x-2 px-5 py-2.5 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Goal (e.g. Laptop)</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {goals.map((goal) => {
            const GoalIcon = getGoalIconComponent(goal.icon);
            const gColor = normalizeLegacyColor(goal.color, '#080E49');
            const remaining =
              goal.targetAmount && goal.targetAmount > 0
                ? Math.max(0, goal.targetAmount - goal.totalSaved)
                : null;
            const pctClamped = Math.min(Math.max(Number(goal.progressPercent) || 0, 0), 100);
            const hasSavedMoney =
              goal.totalSaved > 0 && goal.walletBreakdown && goal.walletBreakdown.length > 0;

            return (
              <div
                key={goal.id}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setActionSheetGoal(goal);
                  }
                }}
                className={`bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50 transition-colors flex flex-col justify-between overflow-hidden cursor-pointer md:cursor-default ${
                  smashingGoalId === goal.id ? 'animate-item-smash' : ''
                }`}
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0"
                        style={{ backgroundColor: gColor }}
                      >
                        <GoalIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100 truncate">
                          {goal.name}
                        </h3>
                        {goal.targetAmount ? (
                          <p className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                            Goal: {formatMMK(goal.targetAmount)}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            No fixed target
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Desktop Edit/Delete Icons (hidden on mobile — tucked into tap sheet) */}
                    <div className="hidden md:flex items-center space-x-1 flex-shrink-0">
                      <button
                        onClick={() => openEditGoal(goal)}
                        title="Edit goal"
                        className="p-1.5 text-slate-400 hover:text-[#080E49] dark:hover:text-white rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(goal)}
                        title="Delete goal"
                        className="p-1.5 text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Subtle mobile menu cue */}
                    <button
                      type="button"
                      aria-label="Goal options"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActionSheetGoal(goal);
                      }}
                      className="md:hidden w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-400 flex items-center justify-center flex-shrink-0"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-2xl font-black text-[#080E49] dark:text-white tabular-nums">
                        {formatMMK(goal.totalSaved)}
                      </span>
                      {goal.progressPercent !== null && (
                        <span className="text-xs font-bold text-[#27348B] dark:text-[#8D9AFA] tabular-nums">
                          {goal.progressPercent}%
                        </span>
                      )}
                    </div>

                    {goal.targetAmount && goal.progressPercent !== null && (
                      <div className="mt-2.5 space-y-1.5">
                        <div
                          className="grid w-full grid-cols-[repeat(30,minmax(0,1fr))] md:grid-cols-[repeat(36,minmax(0,1fr))] gap-[3px]"
                          role="progressbar"
                          aria-valuenow={Math.round(pctClamped)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${goal.name}: ${goal.progressPercent}%`}
                        >
                          {Array.from({ length: 30 }).map((_, idx) => {
                            const filled = idx < Math.round((pctClamped / 100) * 30);
                            return (
                              <span
                                key={idx}
                                className={`h-2.5 md:h-3 rounded-full transition-colors duration-300 ${
                                  filled ? '' : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                                }`}
                                style={filled ? { backgroundColor: gColor } : undefined}
                              />
                            );
                          })}
                        </div>
                        {remaining !== null && (
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 text-right tabular-nums">
                            {remaining === 0 ? 'Goal reached!' : `${formatMMK(remaining)} left`}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* SAVED INSIDE box: always shown on desktop; on mobile hidden while 0 MMK */}
                  <div
                    className={`${
                      hasSavedMoney ? 'block' : 'hidden md:block'
                    } bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl md:rounded-xl p-3 space-y-2`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Saved inside</span>
                    </div>
                    {goal.walletBreakdown && goal.walletBreakdown.length > 0 ? (
                      <div className="space-y-1.5">
                        {goal.walletBreakdown.map((wb: any) => {
                          const matchedAcc = accounts.find((a) => a.id === wb.accountId);
                          return (
                            <div
                              key={wb.accountId}
                              className="flex items-center justify-between text-xs font-semibold"
                            >
                              <span className="flex items-center space-x-2 text-slate-700 dark:text-slate-300">
                                <WalletLogo
                                  name={wb.accountName}
                                  type={wb.accountType || matchedAcc?.type}
                                  icon={matchedAcc?.icon}
                                  color={matchedAcc?.color}
                                  size="xs"
                                />
                                <span>{wb.accountName}</span>
                              </span>
                              <span className="text-[#080E49] dark:text-slate-100 font-bold tabular-nums">
                                {formatMMK(wb.amount)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No money added yet</p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAllocateModal(goal, 'ADD');
                    }}
                    className="flex-1 py-2.5 md:py-2 px-3 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-xs transition-colors flex items-center justify-center space-x-1.5"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Savings</span>
                  </button>
                  {goal.totalSaved > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openAllocateModal(goal, 'WITHDRAW');
                      }}
                      className="py-2.5 md:py-2 px-3 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] text-slate-700 dark:text-slate-300 font-semibold rounded-full text-xs transition-colors flex items-center justify-center space-x-1 border border-[#E7E9F2] dark:border-[#1C2242]"
                      title="Take out or use saved money"
                    >
                      <MinusCircle className="w-3.5 h-3.5" />
                      <span>Take Out</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Savings Log */}
      {recentAllocations.length > 0 && (
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242]">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              Savings history
            </h2>
          </div>
          <div className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
            {recentAllocations.map((item) => {
              const isPositive = item.amount > 0;
              return (
                <div
                  key={item.id}
                  className={`px-5 py-3.5 flex items-center justify-between hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors ${
                    smashingAllocId === item.id
                      ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                      : ''
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: normalizeLegacyColor(item.goalColor, '#080E49') }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#080E49] dark:text-slate-100 truncate">
                        {item.goalName}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          • In {item.accountName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 dark:text-slate-500 tabular-nums truncate">
                        {item.note || (isPositive ? 'Saved' : 'Taken out')} •{' '}
                        {formatDateTime(item.date)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3 flex-shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                        isPositive
                          ? 'text-[#0F766E] dark:text-teal-400'
                          : 'text-[#B45309] dark:text-amber-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {formatMMK(item.amount)}
                    </span>
                    <button
                      onClick={() => handleDeleteAllocation(item)}
                      className="p-1.5 text-slate-400 hover:text-[#BE123C] rounded-lg transition-colors"
                      title="Delete entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Not Counted as Expense Note (collapsible on mobile) */}
      <div className="bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-3xl md:rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
        {/* Mobile Collapsible */}
        <div className="md:hidden">
          <button
            type="button"
            onClick={toggleNoteCollapsed}
            aria-expanded={!isNoteCollapsed}
            className="w-full flex items-center justify-between gap-2 text-left"
          >
            <span className="flex items-center space-x-2 min-w-0">
              <Info className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0" />
              <span className="font-bold text-xs text-[#080E49] dark:text-slate-100 truncate">
                Not Counted as Expense
              </span>
            </span>
            {isNoteCollapsed ? (
              <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
            ) : (
              <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
            )}
          </button>
          {!isNoteCollapsed && (
            <p className="mt-2 pl-6 text-xs leading-relaxed">
              Money you save for your <strong>Laptop</strong> or <strong>General Savings</strong> in{' '}
              <strong>AYA Bank</strong> or <strong>Cash</strong> will never increase your monthly
              Expenses or Budgets.
            </p>
          )}
        </div>

        {/* Desktop Always Visible */}
        <div className="hidden md:flex items-start space-x-3">
          <Info className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA] flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-[#080E49] dark:text-slate-100">
              Not Counted as Expense:
            </span>{' '}
            Money you save for your <strong>Laptop</strong> or <strong>General Savings</strong> in{' '}
            <strong>AYA Bank</strong> or <strong>Cash</strong> will never increase your monthly
            Expenses or Budgets.
          </div>
        </div>
      </div>

      {/* Mobile Goal Detail Action Sheet */}
      {actionSheetGoal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetGoal(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-base font-bold text-[#080E49] dark:text-white truncate">
                    {actionSheetGoal.name}
                  </div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {actionSheetGoal.targetAmount
                      ? `Goal: ${formatMMK(actionSheetGoal.targetAmount)}`
                      : 'No fixed target'}
                  </div>
                </div>
                <div className="text-base font-black text-[#080E49] dark:text-[#8D9AFA] tabular-nums">
                  {formatMMK(actionSheetGoal.totalSaved)}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetGoal;
                    setActionSheetGoal(null);
                    openAllocateModal(target, 'ADD');
                  }}
                  className="w-full py-3 rounded-2xl bg-[#080E49] dark:bg-[#3B49DF] text-sm font-bold text-white flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add Savings</span>
                </button>
                {actionSheetGoal.totalSaved > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = actionSheetGoal;
                      setActionSheetGoal(null);
                      openAllocateModal(target, 'WITHDRAW');
                    }}
                    className="w-full py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-sm font-bold text-[#B45309] dark:text-amber-300 flex items-center justify-center gap-2"
                  >
                    <MinusCircle className="w-4 h-4" />
                    <span>Take Out</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetGoal;
                    setActionSheetGoal(null);
                    openEditGoal(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] text-sm font-bold text-[#080E49] dark:text-white flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit goal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetGoal;
                    setActionSheetGoal(null);
                    handleDeleteGoal(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete goal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionSheetGoal(null)}
                  className="w-full py-2 text-xs font-semibold text-slate-400"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Create / Edit Goal Modal */}
      {isGoalModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(5, 7, 20, 0.65)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !savingGoal) setIsGoalModalOpen(false);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                  {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
                </h3>
                <button
                  onClick={() => setIsGoalModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveGoal} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Goal Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Laptop, General Savings"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    required
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none placeholder:text-xs"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Goal Amount in MMK (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0"
                      value={goalTarget}
                      onChange={(e) => setGoalTarget(e.target.value)}
                      className="w-full text-xl font-black tabular-nums px-3.5 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {parsedTargetNumber > 0 ? (
                    <p className="text-xs font-bold text-[#080E49] dark:text-[#8D9AFA] mt-1.5 pl-1 tabular-nums">
                      {formatMMK(parsedTargetNumber)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 pl-1">
                      Leave empty for General Savings with no fixed target.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Icon &amp; Color
                  </label>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    {GOAL_ICONS.map((gi) => {
                      const GIcon = gi.icon;
                      return (
                        <button
                          key={gi.id}
                          type="button"
                          onClick={() => setGoalIcon(gi.id)}
                          className={`p-2 rounded-xl border text-xs font-semibold flex items-center space-x-2 transition-colors ${
                            goalIcon === gi.id
                              ? 'bg-[#F3F4FF] dark:bg-[#141936] border-[#080E49] dark:border-[#5B6CF9] text-[#080E49] dark:text-[#8D9AFA]'
                              : 'bg-[#F6F7FB] dark:bg-[#141936]/50 border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <GIcon className="w-4 h-4" />
                          <span>{gi.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {GOAL_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setGoalColor(c)}
                        className={`w-6 h-6 rounded-full transition-transform ${
                          goalColor === c
                            ? 'scale-125 ring-2 ring-offset-2 ring-[#080E49] dark:ring-white'
                            : 'hover:scale-110'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsGoalModalOpen(false)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] rounded-full"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingGoal}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full disabled:opacity-50"
                  >
                    {savingGoal ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Save / Take Out Money Modal */}
      {allocModalGoal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !allocSubmitting) setAllocModalGoal(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-lg max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div>
                  <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                    {allocDirection === 'ADD'
                      ? `Add Savings to "${allocModalGoal.name}"`
                      : `Take Out from "${allocModalGoal.name}"`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Saved so far: {formatMMK(allocModalGoal.totalSaved)}
                  </p>
                </div>
                <button
                  onClick={() => setAllocModalGoal(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitAllocation} className="p-6 space-y-4">
                {allocError && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                    {allocError}
                  </div>
                )}

                {allocDirection === 'ADD' && (
                  <div className="grid grid-cols-2 gap-2 p-1 bg-[#F6F7FB] dark:bg-[#141936] rounded-xl border border-[#E7E9F2] dark:border-[#1C2242]">
                    <button
                      type="button"
                      onClick={() => setAllocMode('TRANSFER_AND_SAVE')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                        allocMode === 'TRANSFER_AND_SAVE'
                          ? 'bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Move &amp; Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllocMode('EARMARK')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                        allocMode === 'EARMARK'
                          ? 'bg-white dark:bg-[#0B0F26] text-[#080E49] dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Already in Wallet
                    </button>
                  </div>
                )}

                {allocDirection === 'ADD' && allocMode === 'TRANSFER_AND_SAVE' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-end">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        From Wallet
                      </label>
                      <select
                        value={fromAccountId}
                        onChange={(e) => setFromAccountId(e.target.value)}
                        className="w-full text-sm font-semibold px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                            {acc.name} ({formatMMK(acc.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="hidden sm:flex items-center justify-center h-10 text-slate-400">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Save Into Wallet
                      </label>
                      <select
                        value={toAccountId}
                        onChange={(e) => setToAccountId(e.target.value)}
                        className="w-full text-sm font-semibold px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                            {acc.name} ({formatMMK(acc.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {allocDirection === 'ADD'
                        ? 'Which Wallet Has This Money?'
                        : 'Take Out From Which Wallet?'}
                    </label>
                    <select
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className="w-full text-sm font-semibold px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id} className="dark:bg-[#0B0F26]">
                          {acc.name} ({formatMMK(acc.balance)})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Uses money already sitting inside this wallet without moving it between wallets.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount (MMK)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0"
                      value={allocAmount}
                      onChange={(e) => setAllocAmount(e.target.value)}
                      required
                      min="1"
                      className="w-full text-2xl font-black tabular-nums px-3.5 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {parsedAllocNumber > 0 && (
                    <p className="text-xs font-bold text-[#080E49] dark:text-[#8D9AFA] mt-1.5 pl-1 tabular-nums">
                      {formatMMK(parsedAllocNumber)}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={allocDate}
                      onChange={(e) => setAllocDate(e.target.value)}
                      required
                      className="w-full text-sm px-3 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Kept cash in wardrobe"
                      value={allocNote}
                      onChange={(e) => setAllocNote(e.target.value)}
                      className="w-full text-sm px-3 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 placeholder:text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAllocModalGoal(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] rounded-full"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={allocSubmitting}
                    className={`flex-1 py-2.5 px-4 text-sm font-semibold text-white rounded-full transition-colors disabled:opacity-50 flex items-center justify-center space-x-2 ${
                      allocDirection === 'ADD'
                        ? 'bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7]'
                        : 'bg-[#B45309] hover:bg-[#92400E]'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {allocSubmitting
                        ? 'Saving...'
                        : allocDirection === 'ADD'
                        ? 'Save Money'
                        : 'Take Out'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDeleteModal
        isOpen={!!deletingGoal}
        title="Delete Savings Goal"
        description={
          deletingGoal
            ? `Are you sure you want to delete "${deletingGoal.name}"?`
            : 'Delete this savings goal?'
        }
        warningTitle="Wallet Money Stays Safe"
        warningText="Only the goal label will be removed. Your money in AYA Bank, Cash, or other wallets will NOT be deleted."
        confirmLabel="Delete Goal"
        isDeleting={isDeletingGoal}
        error={deleteGoalError}
        onClose={() => {
          if (!isDeletingGoal) setDeletingGoal(null);
        }}
        onConfirm={handleConfirmDeleteGoal}
      />

      <ConfirmDeleteModal
        isOpen={!!deletingAllocation}
        title="Delete Savings Entry"
        description={
          deletingAllocation
            ? `Remove this ${formatMMK(Math.abs(deletingAllocation.amount))} entry from "${deletingAllocation.goalName}"?`
            : 'Remove this savings record?'
        }
        warningTitle="Goal Progress Update"
        warningText="Removing this entry updates the saved total on your goal without changing your wallet balance."
        confirmLabel="Remove Entry"
        isDeleting={isDeletingAllocation}
        error={deleteAllocationError}
        onClose={() => {
          if (!isDeletingAllocation) setDeletingAllocation(null);
        }}
        onConfirm={handleConfirmDeleteAllocation}
      />
    </div>
  );
}
