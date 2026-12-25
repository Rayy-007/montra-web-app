'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  Plus,
  Trash2,
  Smartphone,
  Banknote,
  Landmark,
  PiggyBank,
  X,
  TrendingUp,
  TrendingDown,
  ArrowUpDown,
  Edit2,
  RotateCcw,
  Check,
  AlertTriangle,
  ArrowLeftRight,
  Sparkles,
  RotateCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS, formatDateTime } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import { TransferModal } from '../../components/TransferModal';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import {
  getWalletVisual,
  WALLET_COLOR_PRESETS,
  WALLET_ICON_PRESETS,
  MYANMAR_WALLET_LOGOS,
  WalletLogo,
  getDefaultWalletColor,
  getDefaultWalletIcon,
} from '../../components/WalletBadge';
import api from '../../lib/api';

export default function WalletsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { accounts, monthlyAccounts, insights, month, year, refreshData, loading: financeLoading } = useFinance();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<'CASH' | 'MOBILE_WALLET' | 'BANK' | 'SAVINGS'>('MOBILE_WALLET');
  const [walletRole, setWalletRole] = useState<'DAILY_SPENDING' | 'RESERVE' | 'SAVINGS_HOLDING'>('DAILY_SPENDING');
  const [walletColor, setWalletColor] = useState<string>(getDefaultWalletColor('MOBILE_WALLET'));
  const [walletIcon, setWalletIcon] = useState<string>(getDefaultWalletIcon('MOBILE_WALLET'));
  const [initialBalance, setInitialBalance] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [creatingWalletName, setCreatingWalletName] = useState<string | null>(null);

  // Transfers list & loading state
  const [recentTransfers, setRecentTransfers] = useState<any[]>([]);
  const [transfersLoading, setTransfersLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingTransfer, setDeletingTransfer] = useState<any | null>(null);
  const [isDeletingTransfer, setIsDeletingTransfer] = useState(false);
  const [deleteTransferError, setDeleteTransferError] = useState<string | null>(null);
  const [smashingAccountId, setSmashingAccountId] = useState<string | null>(null);
  const [hiddenAccountIds, setHiddenAccountIds] = useState<string[]>([]);
  const [smashingTransferId, setSmashingTransferId] = useState<string | null>(null);
  const [hiddenTransferIds, setHiddenTransferIds] = useState<string[]>([]);
  const { showToast } = useToast();

  // Edit Wallet State
  const [editingAccount, setEditingAccount] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<'CASH' | 'MOBILE_WALLET' | 'BANK' | 'SAVINGS'>('MOBILE_WALLET');
  const [editRole, setEditRole] = useState<'DAILY_SPENDING' | 'RESERVE' | 'SAVINGS_HOLDING'>('DAILY_SPENDING');
  const [editColor, setEditColor] = useState<string>(getDefaultWalletColor('MOBILE_WALLET'));
  const [editIcon, setEditIcon] = useState<string>(getDefaultWalletIcon('MOBILE_WALLET'));
  const [editBalance, setEditBalance] = useState('');
  const [editBudgetLimit, setEditBudgetLimit] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Custom Delete Modal State
  const [deletingAccount, setDeletingAccount] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Custom Reset Modal State
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResettingAll, setIsResettingAll] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const loadTransfers = async () => {
    if (!user) return;
    setTransfersLoading(true);
    try {
      const res = await api.get(`/transactions?month=${month}&year=${year}&type=TRANSFER`);
      setRecentTransfers(res.data || []);
    } catch (err) {
      console.error('Failed to load transfers:', err);
    } finally {
      setTransfersLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadTransfers();
  }, [user, month, year]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refreshData(), loadTransfers()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteTransfer = (transfer: any) => {
    setDeleteTransferError(null);
    setDeletingTransfer(transfer);
  };

  const handleConfirmDeleteTransfer = async () => {
    if (!deletingTransfer) return;
    const id = deletingTransfer.id;
    setIsDeletingTransfer(true);
    setDeleteTransferError(null);
    try {
      await api.delete(`/transactions/${id}`);
      setDeletingTransfer(null);
      setIsDeletingTransfer(false);
      showToast('Transfer deleted', 'delete');
      setSmashingTransferId(id);
      setTimeout(async () => {
        setHiddenTransferIds((prev) => [...prev, id]);
        setSmashingTransferId(null);
        await Promise.all([refreshData(), loadTransfers()]);
      }, 380);
    } catch (err: any) {
      setDeleteTransferError(err.response?.data?.message || 'Failed to delete transfer.');
      setIsDeletingTransfer(false);
    }
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = walletName.trim();
    if (!trimmedName || creatingWalletName) return;

    const budgetValue = budgetLimit ? parseFloat(budgetLimit.replace(/,/g, '')) : null;
    const balanceValue = parseFloat(initialBalance.replace(/,/g, '')) || 0;
    const payload = {
      name: trimmedName,
      type: walletType,
      role: walletRole,
      color: walletColor,
      icon: walletIcon,
      balance: balanceValue,
      budgetLimit: budgetValue && budgetValue > 0 ? budgetValue : null,
      month,
      year,
    };

    // Close modal immediately and render a live skeleton card placeholder in the grid
    // so the user gets instant visual feedback while saving to the database.
    setIsAddModalOpen(false);
    setCreatingWalletName(trimmedName);
    setWalletName('');
    setInitialBalance('');
    setBudgetLimit('');
    setWalletColor(getDefaultWalletColor('MOBILE_WALLET'));
    setWalletIcon(getDefaultWalletIcon('MOBILE_WALLET'));

    try {
      await api.post('/accounts', payload);
      await refreshData();
      showToast(`Wallet "${trimmedName}" created`, 'success');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create wallet.');
    } finally {
      setCreatingWalletName(null);
    }
  };

  const handleDeleteClick = (id: string, name: string) => {
    setDeleteError(null);
    setDeletingAccount({ id, name });
  };

  const handleConfirmDelete = async () => {
    if (!deletingAccount) return;
    const { id, name } = deletingAccount;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/accounts/${id}`);
      setDeletingAccount(null);
      setIsDeleting(false);
      showToast(`Deleted "${name}" wallet`, 'delete');
      setSmashingAccountId(id);
      setTimeout(async () => {
        setHiddenAccountIds((prev) => [...prev, id]);
        setSmashingAccountId(null);
        await Promise.all([refreshData(), loadTransfers()]);
      }, 380);
    } catch (err: any) {
      console.error('Failed to delete wallet:', err);
      setDeleteError(err.response?.data?.message || 'Failed to delete wallet. Please try again.');
      setIsDeleting(false);
    }
  };

  const handleOpenEdit = (acc: any) => {
    setEditingAccount(acc);
    setEditName(acc.name);
    setEditType(acc.type);
    setEditRole(
      acc.role || (acc.type === 'BANK' ? 'RESERVE' : acc.type === 'SAVINGS' ? 'SAVINGS_HOLDING' : 'DAILY_SPENDING')
    );
    setEditColor(acc.color || getDefaultWalletColor(acc.type));
    setEditIcon(acc.icon || getDefaultWalletIcon(acc.type));
    setEditBalance(String(acc.startingBalance ?? acc.balance ?? 0));
    setEditBudgetLimit(acc.budgetLimit ? String(acc.budgetLimit) : '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !editName.trim()) return;

    setEditLoading(true);
    try {
      const budgetValue = editBudgetLimit.trim() ? parseFloat(editBudgetLimit.replace(/,/g, '')) : null;
      const parsedBalance = parseFloat(editBalance.replace(/,/g, '')) || 0;

      await api.put(`/accounts/${editingAccount.id}`, {
        name: editName.trim(),
        type: editType,
        role: editRole,
        color: editColor,
        icon: editIcon,
        balance: parsedBalance,
        budgetLimit: budgetValue && budgetValue > 0 ? budgetValue : null,
        month,
        year,
      });

      setEditingAccount(null);
      showToast(`Updated "${editName.trim()}" wallet`, 'success');
      await refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update wallet.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleConfirmResetAll = async () => {
    setIsResettingAll(true);
    try {
      await api.post(`/accounts/reset?month=${month}&year=${year}`);
      setIsResetModalOpen(false);
      showToast(`Reset starting balances to 0 for ${monthLabel} ${year}`, 'delete');
      await refreshData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset wallet balances.');
    } finally {
      setIsResettingAll(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading your account..." theme="sky" />
      </div>
    );
  }

  const getWalletIcon = (type: string) => {
    switch (type) {
      case 'MOBILE_WALLET':
        return Smartphone;
      case 'BANK':
        return Landmark;
      case 'SAVINGS':
        return PiggyBank;
      default:
        return Banknote;
    }
  };

  const getRoleLabel = (role: string) => {
    if (role === 'RESERVE') return 'Main Bank';
    if (role === 'SAVINGS_HOLDING') return 'For Savings';
    return 'Daily Use';
  };

  const formatTransferTagLabel = (tag?: string | null) => {
    switch (tag) {
      case 'CASH_WITHDRAWAL':
        return 'Get Cash';
      case 'FAMILY_EXCHANGE':
        return 'Family Swap';
      case 'RESERVE_DRAW':
        return 'Extra Bank Top-Up';
      case 'SAVINGS_CONTRIBUTION':
        return 'Put Into Savings';
      case 'TOP_UP':
        return 'Top Up Wallet';
      default:
        return 'Transfer';
    }
  };

  const monthLabel = MONTHS.find((m) => m.value === month)?.label || '';

  const displayAccounts = (monthlyAccounts.length > 0 ? monthlyAccounts : accounts)
    .filter((acc) => !hiddenAccountIds.includes(acc.id))
    .map((acc) => {
    const monthly = monthlyAccounts.find((m) => m.id === acc.id);
    return {
      id: acc.id,
      name: acc.name,
      type: acc.type,
      color: acc.color ?? monthly?.color ?? null,
      icon: acc.icon ?? monthly?.icon ?? null,
      role:
        acc.role ||
        monthly?.role ||
        (acc.type === 'BANK' ? 'RESERVE' : acc.type === 'SAVINGS' ? 'SAVINGS_HOLDING' : 'DAILY_SPENDING'),
      startingBalance:
        acc.startingBalance !== undefined
          ? Number(acc.startingBalance)
          : monthly?.startingBalance !== undefined
            ? Number(monthly.startingBalance)
            : undefined,
      isCarriedOver: acc.isCarriedOver ?? monthly?.isCarriedOver ?? false,
      balance: Number(acc.balance) || 0,
      earmarkedSavings: Number(acc.earmarkedSavings ?? monthly?.earmarkedSavings ?? 0),
      availableBalance: Number(acc.availableBalance ?? monthly?.availableBalance ?? acc.balance ?? 0),
      budgetLimit: acc.budgetLimit ? Number(acc.budgetLimit) : null,
      monthlyIncome: monthly?.monthlyIncome ?? 0,
      monthlyExpense: monthly?.monthlyExpense ?? 0,
      monthlyTransfersIn: monthly?.monthlyTransfersIn ?? 0,
      monthlyTransfersOut: monthly?.monthlyTransfersOut ?? 0,
      monthlyNet: monthly?.monthlyNet ?? 0,
    };
  });

  const totalInitialBalance = displayAccounts.reduce(
    (sum, acc) => sum + (acc.startingBalance !== undefined ? acc.startingBalance : acc.balance),
    0
  );
  const totalBalance = displayAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  const totalMonthlyIncome = displayAccounts.reduce((sum, acc) => sum + acc.monthlyIncome, 0);
  const totalMonthlyExpense = displayAccounts.reduce((sum, acc) => sum + acc.monthlyExpense, 0);

  const parsedInitialBalance = parseFloat(initialBalance.replace(/,/g, '')) || 0;
  const parsedBudgetLimit = parseFloat(budgetLimit.replace(/,/g, '')) || 0;

  const dailyTotal = displayAccounts
    .filter((a) => a.role !== 'RESERVE' && a.role !== 'SAVINGS_HOLDING')
    .reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const reserveTotal = displayAccounts
    .filter((a) => a.role === 'RESERVE')
    .reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const savingsTotal = displayAccounts
    .filter((a) => a.role === 'SAVINGS_HOLDING')
    .reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const roleBase = Math.max(dailyTotal + reserveTotal + savingsTotal, 1);
  const dailyPct = Math.round((dailyTotal / roleBase) * 100);
  const reservePct = Math.round((reserveTotal / roleBase) * 100);
  const savingsPct = Math.max(0, 100 - dailyPct - reservePct);

  const reserveDraws = insights?.coachMetrics?.totalReserveDraws ?? 0;
  const budgetOverrun = insights?.coachMetrics?.budgetOverrun ?? 0;
  const reserveDrawItems = insights?.coachMetrics?.reserveDrawItems ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Minimal Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
            Wallet
          </h1>
          <div className="flex items-center space-x-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            <span>Accounts, balances &amp; bank top-ups for <strong className="text-[#080E49] dark:text-slate-200">{monthLabel} {year}</strong></span>
            <InfoTooltip content="Keep Cash, KPay, KBZ Bank, AYA Bank, and CB Bank organized. Balances carry forward automatically each month." />
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing || financeLoading}
            title="Refresh wallet balances and transfers"
            className="p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>
          <button
            onClick={() => setIsTransferModalOpen(true)}
            disabled={displayAccounts.length < 2}
            title="Move money between wallets"
            className="flex-1 sm:flex-initial py-2.5 px-3.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 font-semibold rounded-full text-xs sm:text-sm transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4 flex-shrink-0" />
            <span>Move Money</span>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={Boolean(creatingWalletName)}
            className="flex-1 sm:flex-initial py-2.5 px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-xs sm:text-sm transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 flex-shrink-0" />
            <span>Add Wallet</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip (Includes Preserved Total Initial Balance + Relocated Taken From Bank Card) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total initial balance
          </div>
          <div className="text-xl font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
            {formatMMK(totalInitialBalance)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total balance
          </div>
          <div className="text-xl font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
            {formatMMK(totalBalance)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {monthLabel} income
          </div>
          <div className="text-xl font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums">
            {formatMMK(totalMonthlyIncome)}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-4 border border-[#E7E9F2] dark:border-[#1C2242]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {monthLabel} expenses
          </div>
          <div className="text-xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tabular-nums">
            {formatMMK(totalMonthlyExpense)}
          </div>
        </div>

        {/* Relocated Taken From Bank Card (from Dashboard Money Overview) */}
        <div
          className={`rounded-2xl p-4 border transition-colors ${
            reserveDraws > 0 || budgetOverrun > 0
              ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
              : 'bg-white dark:bg-[#0B0F26] border-[#E7E9F2] dark:border-[#1C2242]'
          }`}
        >
          <div
            className={`text-xs font-semibold flex items-center space-x-1.5 ${
              reserveDraws > 0 || budgetOverrun > 0
                ? 'text-[#B45309] dark:text-amber-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
            <span>Taken From Bank</span>
          </div>
          <div
            className={`text-xl font-black mt-1.5 tabular-nums ${
              reserveDraws > 0 ? 'text-[#B45309] dark:text-amber-300' : 'text-[#080E49] dark:text-white'
            }`}
          >
            {formatMMK(reserveDraws)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {budgetOverrun > 0 ? `Over budget by ${formatMMK(budgetOverrun)}` : 'Extra bank top-ups'}
          </div>
        </div>
      </div>

      {/* Bank Draw Items (Relocated from Dashboard) */}
      {reserveDrawItems.length > 0 && (
        <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-[#B45309] dark:text-amber-300">
            Bank draws ({monthLabel}):
          </span>
          {reserveDrawItems.slice(0, 6).map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B0F26] border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>{item.fromAccountName} → {item.toAccountName}:</span>
              <span className="text-[#B45309] dark:text-amber-300 font-bold tabular-nums">{formatMMK(item.amount)}</span>
              <span className="text-slate-400">({formatDateTime(item.date)})</span>
            </span>
          ))}
        </div>
      )}

      {/* Subtle Role Allocation Strip */}
      {displayAccounts.length > 0 && (
        <div className="bg-white dark:bg-[#0B0F26] rounded-2xl px-5 py-3.5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#080E49] dark:text-slate-100">Role allocation</span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#3B49DF]" />
                <span>Daily: {formatMMK(dailyTotal)}</span>
              </span>
              <span className="inline-flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#080E49] dark:bg-[#8D9AFA]" />
                <span>Bank: {formatMMK(reserveTotal)}</span>
              </span>
              <span className="inline-flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
                <span>Savings: {formatMMK(savingsTotal)}</span>
              </span>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-[#ECEEF6] dark:bg-[#1C2242] overflow-hidden flex gap-0.5">
            {dailyTotal > 0 && (
              <div className="h-full bg-[#3B49DF] rounded-l-full transition-all duration-500" style={{ width: `${dailyPct}%` }} />
            )}
            {reserveTotal > 0 && (
              <div className="h-full bg-[#080E49] dark:bg-[#8D9AFA] transition-all duration-500" style={{ width: `${reservePct}%` }} />
            )}
            {savingsTotal > 0 && (
              <div className="h-full bg-[#0F766E] rounded-r-full transition-all duration-500" style={{ width: `${savingsPct}%` }} />
            )}
          </div>
        </div>
      )}

      {/* Wallets Cards Grid (Minimal White + Myanmar Bank SVG Logo) */}
      {financeLoading && displayAccounts.length === 0 && !creatingWalletName ? (
        <div className="py-12 flex justify-center">
          <ProgressLoading message="Loading wallet balances..." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayAccounts.map((acc) => {
            const { color } = getWalletVisual(acc.type, acc.color, acc.icon);
            const budgetUsage =
              acc.budgetLimit && acc.budgetLimit > 0
                ? Math.min((acc.monthlyExpense / acc.budgetLimit) * 100, 100)
                : null;

            return (
              <div
                key={acc.id}
                className={`bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50 transition-colors overflow-hidden ${
                  smashingAccountId === acc.id ? 'animate-item-smash' : ''
                }`}
              >
                {/* Thin subtle top accent line */}
                <div className="h-1 w-full" style={{ backgroundColor: color }} />

                <div className="p-5 space-y-4">
                  {/* Card Top Row: Myanmar Bank Logo + Name + Actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <WalletLogo
                        name={acc.name}
                        type={acc.type}
                        icon={acc.icon}
                        color={acc.color}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#080E49] dark:text-white truncate">
                          {acc.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            {getRoleLabel(acc.role)}
                          </span>
                          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase">
                            {acc.type.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-0.5 flex-shrink-0">
                      <button
                        onClick={() => handleOpenEdit(acc)}
                        title={`Edit ${acc.name}`}
                        className="p-1.5 text-slate-400 hover:text-[#080E49] dark:hover:text-white rounded-lg hover:bg-[#F6F7FB] dark:hover:bg-[#141936] transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {displayAccounts.length > 1 && (
                        <button
                          onClick={() => handleDeleteClick(acc.id, acc.name)}
                          title={`Delete ${acc.name}`}
                          className="p-1.5 text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Current Balance & Last Month Carryover */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                        Current balance
                      </span>
                      <div className="flex items-center space-x-1.5">
                        {acc.isCarriedOver && (
                          <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] text-[10px] font-semibold">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>From last month</span>
                          </span>
                        )}
                        {acc.startingBalance !== undefined && (
                          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                            Start: {formatMMK(acc.startingBalance)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-2xl font-black text-[#080E49] dark:text-white mt-0.5 tabular-nums">
                      {formatMMK(acc.balance)}
                    </div>
                    {acc.earmarkedSavings > 0 && (
                      <div className="mt-2 flex items-center justify-between text-[11px] bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-lg px-2.5 py-1.5 tabular-nums">
                        <span className="text-[#080E49] dark:text-[#8D9AFA] font-medium">
                          In goals: {formatMMK(acc.earmarkedSavings)}
                        </span>
                        <span className="text-slate-700 dark:text-slate-200 font-bold">
                          Available: {formatMMK(acc.availableBalance)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Monthly Activity */}
                  <div className="bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl p-3 space-y-2">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                      <ArrowUpDown className="w-3 h-3" />
                      <span>
                        {monthLabel} {year} Activity
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">Income</div>
                        <div className="text-[11px] sm:text-xs font-bold text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
                          {formatMMK(acc.monthlyIncome)}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">Expense</div>
                        <div className="text-[11px] sm:text-xs font-bold text-[#BE123C] dark:text-rose-400 whitespace-nowrap">
                          {formatMMK(acc.monthlyExpense)}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">Leftover</div>
                        <div
                          className={`text-[11px] sm:text-xs font-bold whitespace-nowrap ${acc.monthlyNet >= 0
                            ? 'text-[#080E49] dark:text-[#8D9AFA]'
                            : 'text-[#BE123C] dark:text-rose-400'
                            }`}
                        >
                          {acc.monthlyNet > 0 ? '+' : ''}
                          {formatMMK(acc.monthlyNet)}
                        </div>
                      </div>
                    </div>
                    {(acc.monthlyTransfersIn > 0 || acc.monthlyTransfersOut > 0) && (
                      <div className="pt-1.5 border-t border-[#E7E9F2] dark:border-[#1C2242] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                        {acc.monthlyTransfersIn > 0 && (
                          <span className="text-[#27348B] dark:text-[#8D9AFA] whitespace-nowrap">
                            Moved In: +{formatMMK(acc.monthlyTransfersIn)}
                          </span>
                        )}
                        {acc.monthlyTransfersOut > 0 && (
                          <span className="text-[#B45309] dark:text-amber-400 whitespace-nowrap">
                            Moved Out: -{formatMMK(acc.monthlyTransfersOut)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Spending Limit Usage Bar */}
                  {acc.budgetLimit != null && acc.budgetLimit > 0 && budgetUsage !== null && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Spending Limit</span>
                        <span className="font-bold text-[#080E49] dark:text-slate-200">
                          {formatMMK(acc.monthlyExpense)} / {formatMMK(acc.budgetLimit)}
                        </span>
                      </div>
                      <div className="w-full bg-[#ECEEF6] dark:bg-[#1C2242] rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-2 rounded-full transition-all duration-500 ${budgetUsage > 90 ? 'bg-[#BE123C]' : budgetUsage > 70 ? 'bg-[#B45309]' : 'bg-[#080E49] dark:bg-[#3B49DF]'
                            }`}
                          style={{ width: `${budgetUsage}%` }}
                        />
                      </div>
                      <div className="text-right text-[10px] font-semibold text-slate-400 tabular-nums">
                        {budgetUsage.toFixed(0)}% used
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Skeleton Card Placeholder while creating a new wallet */}
          {creatingWalletName && (
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border-2 border-dashed border-[#C3CAFD] dark:border-[#3B49DF]/60 overflow-hidden animate-pulse">
              <div className="bg-[#080E49] dark:bg-[#3B49DF] px-5 py-4 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <RotateCw className="w-5 h-5 text-white animate-spin" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{creatingWalletName}</h3>
                    <span className="text-xs font-medium text-white/80">Creating wallet...</span>
                  </div>
                </div>
              </div>
              <div className="p-5 space-y-4">
                <div className="space-y-2">
                  <div className="h-3 w-28 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                  <div className="h-7 w-40 bg-[#ECEEF6] dark:bg-[#1C2242] rounded-lg" />
                </div>
                <div className="bg-[#F6F7FB] dark:bg-[#141936] rounded-xl p-3 space-y-2">
                  <div className="h-3 w-32 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="h-6 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                    <div className="h-6 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                    <div className="h-6 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!financeLoading && displayAccounts.length === 0 && !creatingWalletName && (
        <div className="text-center py-16 text-slate-400 dark:text-slate-500">
          <Wallet className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">No wallets yet. Add your first wallet to get started.</p>
        </div>
      )}

      {/* Transfers & Cash Swaps Box (with dedicated loading animation) */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <ArrowLeftRight className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
              {monthLabel} {year} Transfers &amp; Cash Swaps
            </h2>
          </div>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Not counted as Expenses or Budgets
          </span>
        </div>

        {transfersLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between animate-pulse py-1">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-[#ECEEF6] dark:bg-[#1C2242]" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-44 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
                    <div className="h-2.5 w-32 bg-[#F6F7FB] dark:bg-[#141936] rounded" />
                  </div>
                </div>
                <div className="h-4 w-20 bg-[#ECEEF6] dark:bg-[#1C2242] rounded" />
              </div>
            ))}
          </div>
        ) : recentTransfers.filter((tr) => !hiddenTransferIds.includes(tr.id)).length > 0 ? (
          <div className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
            {recentTransfers
              .filter((tr) => !hiddenTransferIds.includes(tr.id))
              .map((tr) => (
              <div
                key={tr.id}
                className={`px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors ${
                  smashingTransferId === tr.id ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30' : ''
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <WalletLogo
                    name={tr.account?.name}
                    type={tr.account?.type}
                    icon={tr.account?.icon}
                    color={tr.account?.color}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#080E49] dark:text-slate-100 flex flex-wrap items-center gap-2">
                      <span className="truncate">
                        {tr.account?.name} → {tr.toAccount?.name || 'Wallet'}
                      </span>
                      {tr.transferTag && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${tr.transferTag === 'RESERVE_DRAW'
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300'
                            : 'bg-[#F3F4FF] dark:bg-[#141936] text-[#27348B] dark:text-[#8D9AFA]'
                            }`}
                        >
                          {formatTransferTagLabel(tr.transferTag)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 dark:text-slate-500 truncate">
                      {tr.description || 'Wallet Transfer'} • {formatDateTime(tr.date)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2.5 flex-shrink-0">
                  <span className="text-sm font-bold text-[#27348B] dark:text-[#8D9AFA] tabular-nums whitespace-nowrap">{formatMMK(tr.amount)}</span>
                  <button
                    onClick={() => handleDeleteTransfer(tr)}
                    title="Delete transfer"
                    className="p-1.5 text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            No wallet transfers recorded in {monthLabel} {year} yet. Use <strong>Move Money</strong> when withdrawing cash, swapping with family, or topping up KPay.
          </div>
        )}
      </div>

      {/* Caution Zone: Reset Month Starting Balances */}
      {displayAccounts.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-[#B45309] dark:text-amber-400 flex-shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Reset Starting Balances for {monthLabel} {year}
              </h3>
              <p className="text-xs text-amber-800/85 dark:text-amber-300/80 mt-0.5">
                Warning: This sets all wallet starting amounts to <strong>0 MMK</strong> for {monthLabel} {year} only. Earlier months stay untouched.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsResetModalOpen(true)}
            disabled={isResettingAll}
            className="py-2 px-4 bg-white dark:bg-[#0B0F26] border border-amber-300 dark:border-amber-700 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 text-[#B45309] dark:text-amber-300 font-bold rounded-full text-xs transition-colors flex items-center space-x-1.5 self-start sm:self-center flex-shrink-0 disabled:opacity-50"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{isResettingAll ? 'Resetting...' : 'Reset Month to 0'}</span>
          </button>
        </div>
      )}

      {/* Add Account Modal */}
      {isAddModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsAddModalOpen(false);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">Add New Wallet</h3>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateWallet} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Wallet Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AYA Bank, KPay, Wardrobe Cash"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    required
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Account Type
                  </label>
                  <select
                    value={walletType}
                    onChange={(e) => {
                      const nextType = e.target.value as any;
                      setWalletType(nextType);
                      setWalletColor(getDefaultWalletColor(nextType));
                      setWalletIcon(getDefaultWalletIcon(nextType));
                      setWalletRole(
                        nextType === 'BANK'
                          ? 'RESERVE'
                          : nextType === 'SAVINGS'
                            ? 'SAVINGS_HOLDING'
                            : 'DAILY_SPENDING'
                      );
                    }}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  >
                    <option value="CASH" className="dark:bg-[#0B0F26]">Cash in Hand</option>
                    <option value="MOBILE_WALLET" className="dark:bg-[#0B0F26]">Mobile Wallet (KPay, Wave, AYA Pay)</option>
                    <option value="BANK" className="dark:bg-[#0B0F26]">Bank Account</option>
                    <option value="SAVINGS" className="dark:bg-[#0B0F26]">Savings Account</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Wallet Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WALLET_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setWalletColor(c)}
                        className={`w-7 h-7 rounded-full transition-all flex items-center justify-center ${
                          walletColor === c ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-white scale-110' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      >
                        {walletColor === c && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Myanmar Bank &amp; Wallet Logo <span className="font-normal normal-case text-slate-400">(optional — auto-detects from name)</span>
                  </label>
                  <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                    {MYANMAR_WALLET_LOGOS.map((preset) => {
                      const isSelected = walletIcon === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setWalletIcon(preset.id)}
                          className={`p-1.5 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                            isSelected
                              ? 'border-[#080E49] dark:border-[#5B6CF9] bg-[#F3F4FF] dark:bg-[#141936] ring-1 ring-[#080E49]/20'
                              : 'border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936]'
                          }`}
                          title={preset.label}
                        >
                          <WalletLogo name={preset.label} icon={preset.id} size="sm" />
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-full">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WALLET_ICON_PRESETS.map((preset) => {
                      const { Icon: PresetIcon } = getWalletVisual(walletType, walletColor, preset.id);
                      const isSelected = walletIcon === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setWalletIcon(preset.id)}
                          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                            isSelected
                              ? 'border-[#080E49] dark:border-[#5B6CF9] bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA]'
                              : 'border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]/50 text-slate-600 dark:text-slate-300 hover:bg-[#ECEEF6] dark:hover:bg-[#141936]'
                          }`}
                          title={preset.label}
                        >
                          <PresetIcon className="w-3 h-3" style={{ color: isSelected ? walletColor : undefined }} />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Wallet Purpose
                  </label>
                  <select
                    value={walletRole}
                    onChange={(e) => setWalletRole(e.target.value as any)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  >
                    <option value="DAILY_SPENDING" className="dark:bg-[#0B0F26]">Daily Use (KPay, AYA Pay, Everyday Cash)</option>
                    <option value="RESERVE" className="dark:bg-[#0B0F26]">Main Bank / Backup (KBZ Bank)</option>
                    <option value="SAVINGS_HOLDING" className="dark:bg-[#0B0F26]">Savings Storage (AYA Bank, Wardrobe Cash)</option>
                  </select>
                </div>

                {/* Starting Balance with live comma preview */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Starting Balance (MMK)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0"
                      value={initialBalance}
                      onChange={(e) => setInitialBalance(e.target.value)}
                      className="w-full text-xl font-black tabular-nums text-[#080E49] dark:text-slate-100 px-3.5 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {parsedInitialBalance > 0 && (
                    <p className="text-xs font-bold text-[#080E49] dark:text-[#8D9AFA] mt-1 pl-1 tabular-nums">
                      {formatMMK(parsedInitialBalance)}
                    </p>
                  )}
                </div>

                {/* Optional Monthly Limit with live comma preview */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Monthly Spending Limit (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="e.g. 350000"
                      value={budgetLimit}
                      onChange={(e) => setBudgetLimit(e.target.value)}
                      className="w-full text-sm font-semibold tabular-nums px-3 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {parsedBudgetLimit > 0 && (
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 pl-1 tabular-nums">
                      Limit: {formatMMK(parsedBudgetLimit)}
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
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors"
                  >
                    Save Wallet
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Edit Account Modal */}
      {editingAccount &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingAccount(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">Edit Wallet</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Update name, purpose, or balance for <span className="font-semibold text-[#080E49] dark:text-[#8D9AFA]">{monthLabel} {year}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingAccount(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Wallet Name
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Account Type
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as any)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  >
                    <option value="CASH" className="dark:bg-[#0B0F26]">Cash in Hand</option>
                    <option value="MOBILE_WALLET" className="dark:bg-[#0B0F26]">Mobile Wallet (KPay, Wave, AYA Pay)</option>
                    <option value="BANK" className="dark:bg-[#0B0F26]">Bank Account</option>
                    <option value="SAVINGS" className="dark:bg-[#0B0F26]">Savings Account</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Wallet Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WALLET_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditColor(c)}
                        className={`w-7 h-7 rounded-full transition-all flex items-center justify-center ${
                          editColor === c ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-white scale-110' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                        title={c}
                      >
                        {editColor === c && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Myanmar Bank &amp; Wallet Logo <span className="font-normal normal-case text-slate-400">(optional)</span>
                  </label>
                  <div className="grid grid-cols-5 gap-1.5 mb-2.5">
                    {MYANMAR_WALLET_LOGOS.map((preset) => {
                      const isSelected = editIcon === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setEditIcon(preset.id)}
                          className={`p-1.5 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                            isSelected
                              ? 'border-[#080E49] dark:border-[#5B6CF9] bg-[#F3F4FF] dark:bg-[#141936] ring-1 ring-[#080E49]/20'
                              : 'border-[#E7E9F2] dark:border-[#1C2242] bg-white dark:bg-[#0B0F26] hover:bg-[#F6F7FB] dark:hover:bg-[#141936]'
                          }`}
                          title={preset.label}
                        >
                          <WalletLogo name={preset.label} icon={preset.id} size="sm" />
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-full">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WALLET_ICON_PRESETS.map((preset) => {
                      const { Icon: PresetIcon } = getWalletVisual(editType, editColor, preset.id);
                      const isSelected = editIcon === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setEditIcon(preset.id)}
                          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                            isSelected
                              ? 'border-[#080E49] dark:border-[#5B6CF9] bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA]'
                              : 'border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]/50 text-slate-600 dark:text-slate-300 hover:bg-[#ECEEF6] dark:hover:bg-[#141936]'
                          }`}
                          title={preset.label}
                        >
                          <PresetIcon className="w-3 h-3" style={{ color: isSelected ? editColor : undefined }} />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Wallet Purpose
                  </label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as any)}
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                  >
                    <option value="DAILY_SPENDING" className="dark:bg-[#0B0F26]">Daily Use (KPay, AYA Pay, Everyday Cash)</option>
                    <option value="RESERVE" className="dark:bg-[#0B0F26]">Main Bank / Backup (KBZ Bank)</option>
                    <option value="SAVINGS_HOLDING" className="dark:bg-[#0B0F26]">Savings Storage (AYA Bank, Wardrobe Cash)</option>
                  </select>
                </div>

                {/* Starting Balance with Quick Reset and live comma preview */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      {monthLabel} {year} Starting Balance (MMK)
                    </label>
                    <button
                      type="button"
                      onClick={() => setEditBalance('0')}
                      className="text-[11px] font-bold text-[#BE123C] dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-2 py-0.5 rounded-full transition-colors"
                    >
                      Set to 0
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="0"
                      value={editBalance}
                      onChange={(e) => setEditBalance(e.target.value)}
                      required
                      className="w-full text-2xl font-black tabular-nums text-[#080E49] dark:text-slate-100 px-3.5 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {editBalance !== '' && !isNaN(Number(editBalance)) && (
                    <p className="text-xs font-semibold text-[#080E49] dark:text-[#8D9AFA] mt-1 pl-0.5 tabular-nums">
                      {formatMMK(Number(editBalance))}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Monthly Spending Limit (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      placeholder="e.g. 350000"
                      value={editBudgetLimit}
                      onChange={(e) => setEditBudgetLimit(e.target.value)}
                      className="w-full text-sm font-semibold tabular-nums px-3 py-2.5 pr-14 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 dark:text-slate-500">
                      Kyat
                    </span>
                  </div>
                  {editBudgetLimit !== '' && Number(editBudgetLimit) > 0 && (
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 pl-0.5 tabular-nums">
                      Limit: {formatMMK(Number(editBudgetLimit))}
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingAccount(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {editLoading ? (
                      <span>Saving...</span>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {deletingAccount &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeleting) setDeletingAccount(null);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-center justify-center text-[#BE123C] dark:text-rose-400 mb-4 mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">Delete Wallet</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Are you sure you want to delete <span className="font-semibold text-[#080E49] dark:text-slate-100">"{deletingAccount.name}"</span>?
                  </p>
                  <div className="mt-3 text-xs text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 rounded-xl p-3 text-left space-y-1">
                    <div className="font-bold flex items-center space-x-1.5 text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>Cannot Be Undone</span>
                    </div>
                    <p className="text-rose-600 dark:text-rose-400 leading-relaxed pl-5">
                      All transactions and monthly records in this wallet will be removed.
                    </p>
                  </div>
                  {deleteError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-2.5 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg">
                      {deleteError}
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setDeletingAccount(null)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDelete}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-600/20 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isDeleting ? (
                      <span>Deleting...</span>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4" />
                        <span>Delete Wallet</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Reset Balances Confirmation Modal */}
      {isResetModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !isResettingAll) setIsResetModalOpen(false);
            }}
          >
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-center justify-center text-[#B45309] dark:text-amber-400 mb-4 mx-auto">
                  <RotateCcw className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">Reset Monthly Starting Balances</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Set all starting wallet balances to <span className="font-semibold text-[#080E49] dark:text-slate-100">0 MMK</span> for <span className="font-bold text-[#080E49] dark:text-[#8D9AFA]">{monthLabel} {year}</span>?
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl p-2.5 text-left">
                    This only changes {monthLabel} {year}. Your earlier months remain untouched.
                  </p>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    disabled={isResettingAll}
                    onClick={() => setIsResetModalOpen(false)}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] hover:bg-[#ECEEF6] dark:hover:bg-[#1C2242] rounded-full transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isResettingAll}
                    onClick={handleConfirmResetAll}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-[#B45309] hover:bg-[#92400E] rounded-full transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isResettingAll ? (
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

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        onSuccess={() => {
          loadTransfers();
        }}
      />

      <ConfirmDeleteModal
        isOpen={!!deletingTransfer}
        title="Delete Transfer"
        description={
          deletingTransfer
            ? `Delete transfer ${deletingTransfer.account?.name || ''} → ${deletingTransfer.toAccount?.name || 'Wallet'} (${formatMMK(deletingTransfer.amount)})?`
            : 'Delete this transfer?'
        }
        warningTitle="Wallet Balances Revert"
        warningText="Both wallets will return to their balances before this transfer."
        confirmLabel="Delete Transfer"
        isDeleting={isDeletingTransfer}
        error={deleteTransferError}
        onClose={() => {
          if (!isDeletingTransfer) setDeletingTransfer(null);
        }}
        onConfirm={handleConfirmDeleteTransfer}
      />
    </div>
  );
}
