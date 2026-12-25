'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  Plus,
  Trash2,
  X,
  ArrowUpDown,
  Edit2,
  RotateCcw,
  Check,
  AlertTriangle,
  ArrowLeftRight,
  Sparkles,
  RotateCw,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  Search,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useFinance } from '../../context/FinancialContext';
import { useToast } from '../../context/ToastContext';
import { formatMMK, MONTHS, formatDateTime } from '../../lib/utils';
import { ProgressLoading } from '../../components/ProgressLoading';
import { InfoTooltip } from '../../components/InfoTooltip';
import { TransferModal } from '../../components/TransferModal';
import { ConfirmDeleteModal } from '../../components/ConfirmDeleteModal';
import { SegmentedDonutCard } from '../../components/SegmentedDonutCard';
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

type WalletGroupFilter = 'ALL' | 'daily' | 'bank' | 'savings';

function formatCompactMMK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 100_000) return `${Math.round(val / 1_000)}k`;
  return new Intl.NumberFormat('en-US').format(Math.round(val));
}

export default function WalletsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { accounts, monthlyAccounts, insights, month, year, refreshData, loading: financeLoading } =
    useFinance();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<'CASH' | 'MOBILE_WALLET' | 'BANK' | 'SAVINGS'>(
    'MOBILE_WALLET'
  );
  const [walletRole, setWalletRole] = useState<'DAILY_SPENDING' | 'RESERVE' | 'SAVINGS_HOLDING'>(
    'DAILY_SPENDING'
  );
  const [walletColor, setWalletColor] = useState<string>(getDefaultWalletColor('MOBILE_WALLET'));
  const [walletIcon, setWalletIcon] = useState<string>(getDefaultWalletIcon('MOBILE_WALLET'));
  const [initialBalance, setInitialBalance] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [creatingWalletName, setCreatingWalletName] = useState<string | null>(null);

  // Mobile-specific UI state
  const [groupFilter, setGroupFilter] = useState<WalletGroupFilter>('ALL');
  const [expandedWalletIds, setExpandedWalletIds] = useState<string[]>([]);
  const [actionSheetAccount, setActionSheetAccount] = useState<any | null>(null);
  const [actionSheetTransfer, setActionSheetTransfer] = useState<any | null>(null);
  const [transferSearch, setTransferSearch] = useState('');
  const [transferTagFilter, setTransferTagFilter] = useState<string>('ALL');
  const [isResetExpanded, setIsResetExpanded] = useState(false);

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
  const [editType, setEditType] = useState<'CASH' | 'MOBILE_WALLET' | 'BANK' | 'SAVINGS'>(
    'MOBILE_WALLET'
  );
  const [editRole, setEditRole] = useState<'DAILY_SPENDING' | 'RESERVE' | 'SAVINGS_HOLDING'>(
    'DAILY_SPENDING'
  );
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

  useEffect(() => {
    const handleGlobalUpdate = () => {
      refreshData();
      loadTransfers();
    };
    window.addEventListener('montra:data-updated', handleGlobalUpdate);
    return () => window.removeEventListener('montra:data-updated', handleGlobalUpdate);
  }, [user, month, year]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refreshData(), loadTransfers()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const toggleWalletExpanded = (id: string) => {
    setExpandedWalletIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleGroupFilter = (group: WalletGroupFilter) => {
    setGroupFilter((prev) => (prev === group ? 'ALL' : group));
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
      acc.role ||
        (acc.type === 'BANK'
          ? 'RESERVE'
          : acc.type === 'SAVINGS'
          ? 'SAVINGS_HOLDING'
          : 'DAILY_SPENDING')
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
      const budgetValue = editBudgetLimit.trim()
        ? parseFloat(editBudgetLimit.replace(/,/g, ''))
        : null;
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

  const displayAccounts = useMemo(
    () =>
      (monthlyAccounts.length > 0 ? monthlyAccounts : accounts)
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
              (acc.type === 'BANK'
                ? 'RESERVE'
                : acc.type === 'SAVINGS'
                ? 'SAVINGS_HOLDING'
                : 'DAILY_SPENDING'),
            startingBalance:
              acc.startingBalance !== undefined
                ? Number(acc.startingBalance)
                : monthly?.startingBalance !== undefined
                ? Number(monthly.startingBalance)
                : undefined,
            isCarriedOver: acc.isCarriedOver ?? monthly?.isCarriedOver ?? false,
            balance: Number(acc.balance) || 0,
            earmarkedSavings: Number(acc.earmarkedSavings ?? monthly?.earmarkedSavings ?? 0),
            availableBalance: Number(
              acc.availableBalance ?? monthly?.availableBalance ?? acc.balance ?? 0
            ),
            budgetLimit: acc.budgetLimit ? Number(acc.budgetLimit) : null,
            monthlyIncome: monthly?.monthlyIncome ?? 0,
            monthlyExpense: monthly?.monthlyExpense ?? 0,
            monthlyTransfersIn: monthly?.monthlyTransfersIn ?? 0,
            monthlyTransfersOut: monthly?.monthlyTransfersOut ?? 0,
            monthlyNet: monthly?.monthlyNet ?? 0,
          };
        }),
    [monthlyAccounts, accounts, hiddenAccountIds]
  );

  const visibleAccounts = useMemo(() => {
    if (groupFilter === 'ALL') return displayAccounts;
    return displayAccounts.filter((acc) => {
      if (groupFilter === 'bank') return acc.role === 'RESERVE';
      if (groupFilter === 'savings') return acc.role === 'SAVINGS_HOLDING';
      return acc.role !== 'RESERVE' && acc.role !== 'SAVINGS_HOLDING';
    });
  }, [displayAccounts, groupFilter]);

  const visibleTransfers = useMemo(
    () => recentTransfers.filter((tr) => !hiddenTransferIds.includes(tr.id)),
    [recentTransfers, hiddenTransferIds]
  );

  const filteredTransfers = useMemo(() => {
    const q = transferSearch.trim().toLowerCase();
    return visibleTransfers.filter((tr) => {
      const matchesTag = transferTagFilter === 'ALL' || tr.transferTag === transferTagFilter;
      const matchesSearch =
        !q ||
        tr.account?.name?.toLowerCase().includes(q) ||
        tr.toAccount?.name?.toLowerCase().includes(q) ||
        tr.description?.toLowerCase().includes(q);
      return matchesTag && matchesSearch;
    });
  }, [visibleTransfers, transferSearch, transferTagFilter]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <ProgressLoading message="Loading your account..." theme="sky" />
      </div>
    );
  }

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

  const reserveDraws = insights?.coachMetrics?.totalReserveDraws ?? 0;
  const budgetOverrun = insights?.coachMetrics?.budgetOverrun ?? 0;

  const groupItems = [
    { id: 'daily' as WalletGroupFilter, name: 'Daily', value: Math.max(dailyTotal, 0), color: '#3B49DF' },
    { id: 'bank' as WalletGroupFilter, name: 'Bank', value: Math.max(reserveTotal, 0), color: '#080E49' },
    { id: 'savings' as WalletGroupFilter, name: 'Savings', value: Math.max(savingsTotal, 0), color: '#0F766E' },
  ];
  const positiveGroups = groupItems.filter((g) => g.value > 0);
  const groupSum = positiveGroups.reduce((s, g) => s + g.value, 0);
  const mobileChartData =
    positiveGroups.length > 0
      ? positiveGroups
      : [{ id: 'ALL' as WalletGroupFilter, name: 'Empty', value: 1, color: '#ECEEF6' }];

  const showTransferFilterBar = visibleTransfers.length > 3;

  return (
    <div className="space-y-4 md:space-y-6 animate-fade-in">
      {/* 1. Sticky Top Bar on Mobile / Minimal Header on Desktop */}
      <div className="sticky top-14 z-20 -mx-5 px-5 py-2.5 bg-[#F6F7FB]/95 dark:bg-[#050714]/95 backdrop-blur-md border-b border-[#E7E9F2]/60 dark:border-[#1C2242]/60 md:static md:mx-0 md:px-0 md:py-0 md:bg-transparent md:backdrop-blur-none md:border-b-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[#080E49] dark:text-white leading-tight">
              Wallet
            </h1>
            <InfoTooltip content="Keep Cash, KPay, KBZ Bank, AYA Bank, and CB Bank organized. Balances carry forward automatically each month." />
          </div>
          <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Accounts, balances &amp; bank top-ups for{' '}
            <strong className="text-[#080E49] dark:text-slate-200">
              {monthLabel} {year}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || financeLoading}
            title="Refresh wallet balances and transfers"
            aria-label="Refresh wallets"
            className="w-8 h-8 md:w-auto md:h-auto md:p-2.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 rounded-full transition-colors flex items-center justify-center space-x-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RotateCw className={`w-3.5 h-3.5 md:w-4 md:h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline text-xs font-semibold pr-1">
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIsTransferModalOpen(true)}
            disabled={displayAccounts.length < 2}
            title="Move money between wallets"
            className="py-1.5 px-2.5 md:py-2.5 md:px-3.5 bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] hover:bg-[#F6F7FB] dark:hover:bg-[#141936] text-[#080E49] dark:text-slate-200 font-semibold rounded-full text-[11px] md:text-sm transition-colors flex items-center justify-center space-x-1 disabled:opacity-50 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
            <span>Move Money</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            disabled={Boolean(creatingWalletName)}
            className="py-1.5 px-2.5 md:py-2.5 md:px-4 bg-[#080E49] hover:bg-[#10185F] dark:bg-[#3B49DF] dark:hover:bg-[#2F3CC7] text-white font-semibold rounded-full text-[11px] md:text-sm transition-colors flex items-center justify-center space-x-1 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
            <span>Add Wallet</span>
          </button>
        </div>
      </div>

      {/* 2 & 3. MOBILE Combined Total balance Summary Card + Interactive Allocation Donut */}
      <div className="lg:hidden space-y-4">
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] space-y-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total balance
            </div>
            <div className="text-3xl font-black text-[#080E49] dark:text-white mt-1.5 tracking-tight tabular-nums">
              {formatMMK(totalBalance)}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#E7E9F2] dark:border-[#1C2242] grid grid-cols-2 gap-3 tabular-nums">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total {monthLabel.slice(0, 3)} expense
              </div>
              <div className="text-sm font-black text-[#BE123C] dark:text-rose-400 mt-0.5 whitespace-nowrap">
                {formatMMK(totalMonthlyExpense)}
              </div>
            </div>
            <div className="border-l border-[#E7E9F2] dark:border-[#1C2242] pl-3">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total {monthLabel.slice(0, 3)} income
              </div>
              <div className="text-sm font-black text-[#0F766E] dark:text-teal-400 mt-0.5 whitespace-nowrap">
                {formatMMK(totalMonthlyIncome)}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-500 dark:text-slate-400 font-medium">
              Start of {monthLabel.slice(0, 3)} balance
            </span>
            <span className="font-bold text-[#080E49] dark:text-slate-100">
              {formatMMK(totalInitialBalance)}
            </span>
          </div>

          <div
            className={`px-3 py-2 rounded-2xl flex items-center justify-between text-xs tabular-nums ${
              reserveDraws > 0
                ? 'bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-[#B45309] dark:text-amber-300'
                : 'bg-[#F6F7FB] dark:bg-[#141936] text-slate-600 dark:text-slate-300'
            }`}
          >
            <span className="flex items-center space-x-1.5 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Total moved this month</span>
            </span>
            <span className="font-black">{formatMMK(reserveDraws)}</span>
          </div>
        </div>

        {/* 3. Mobile Wallet allocation Card (tap legend/slice to filter wallets) */}
        <div className="bg-white dark:bg-[#0B0F26] rounded-3xl border border-[#E7E9F2] dark:border-[#1C2242] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100 tracking-tight">
              Wallet allocation
            </h2>
            {groupFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setGroupFilter('ALL')}
                className="text-[11px] font-semibold text-[#3B49DF] dark:text-[#8D9AFA] hover:underline"
              >
                Show all
              </button>
            )}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_132px] gap-3 items-center">
            <div className="space-y-1.5 min-w-0">
              {positiveGroups.length > 0 ? (
                positiveGroups.map((g) => {
                  const pct = groupSum > 0 ? Math.round((g.value / groupSum) * 100) : 0;
                  const active = groupFilter === g.id;
                  const dimmed = groupFilter !== 'ALL' && !active;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGroupFilter(g.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-all ${
                        active
                          ? 'bg-[#F3F4FF] dark:bg-[#141936] ring-1 ring-[#3B49DF]/40'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#141936]/60'
                      } ${dimmed ? 'opacity-50' : 'opacity-100'}`}
                    >
                      <span className="flex items-center space-x-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: g.color }}
                        />
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {g.name}
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                        {pct}%
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400">Add wallet balances to see allocation.</p>
              )}
            </div>

            <div className="relative isolate h-32 w-32 ml-auto">
              <div className="absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                <span className="text-[9px] font-medium text-slate-400">Total balance</span>
                <span className="text-sm font-black text-[#080E49] dark:text-white tabular-nums leading-none mt-0.5">
                  {formatCompactMMK(totalBalance)}
                </span>
                <span className="text-[9px] font-semibold text-slate-400 mt-0.5">MMK</span>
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
                    paddingAngle={positiveGroups.length > 1 ? 4 : 0}
                    cornerRadius={positiveGroups.length > 0 ? 7 : 0}
                    stroke="none"
                    startAngle={90}
                    endAngle={-270}
                    onClick={(_, idx) => {
                      const target = mobileChartData[idx];
                      if (target && target.id !== 'ALL') {
                        toggleGroupFilter(target.id);
                      }
                    }}
                  >
                    {mobileChartData.map((entry) => {
                      const isEmpty = positiveGroups.length === 0;
                      const dimmed =
                        !isEmpty && groupFilter !== 'ALL' && groupFilter !== entry.id;
                      return (
                        <Cell
                          key={entry.id}
                          fill={isEmpty ? 'currentColor' : entry.color}
                          fillOpacity={dimmed ? 0.28 : 1}
                          className={
                            isEmpty
                              ? 'text-[#ECEEF6] dark:text-[#1C2242]'
                              : 'cursor-pointer transition-opacity'
                          }
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP 2-Column Top Summary (Unchanged V1) */}
      <div className="hidden lg:grid grid-cols-12 gap-4 items-stretch">
        <div className="col-span-5 grid grid-cols-1 gap-4">
          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-center">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total balance
            </div>
            <div className="text-[26px] font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
              {formatMMK(totalBalance)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-center">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total {monthLabel.slice(0, 3)} expense
            </div>
            <div className="text-2xl font-black text-[#BE123C] dark:text-rose-400 mt-1.5 tabular-nums">
              {formatMMK(totalMonthlyExpense)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] flex flex-col justify-center">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total {monthLabel.slice(0, 3)} Income
            </div>
            <div className="text-2xl font-black text-[#0F766E] dark:text-teal-400 mt-1.5 tabular-nums">
              {formatMMK(totalMonthlyIncome)}
            </div>
          </div>
        </div>

        <div className="col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total initial balance
              </div>
              <div className="text-2xl font-black text-[#080E49] dark:text-white mt-1.5 tabular-nums">
                {formatMMK(totalInitialBalance)}
              </div>
            </div>

            <div
              className={`rounded-2xl p-5 border transition-colors ${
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
                <span>Total Taken from Bank</span>
              </div>
              <div
                className={`text-2xl font-black mt-1.5 tabular-nums ${
                  reserveDraws > 0
                    ? 'text-[#B45309] dark:text-amber-300'
                    : 'text-[#080E49] dark:text-white'
                }`}
              >
                {formatMMK(reserveDraws)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {budgetOverrun > 0 ? `Over budget by ${formatMMK(budgetOverrun)}` : 'Extra bank top-ups'}
              </div>
            </div>
          </div>

          <SegmentedDonutCard
            title="Wallet allocation"
            subtitle="Balance split by wallet purpose"
            items={groupItems}
            centerLabel="Total balance"
            totalOverride={totalBalance}
            emptyText="Add wallet balances to see allocation."
            className="flex-1"
            heightClass="h-44"
          />
        </div>
      </div>

      {/* 4. Wallets Cards Grid */}
      {financeLoading && displayAccounts.length === 0 && !creatingWalletName ? (
        <div className="py-12 flex justify-center">
          <ProgressLoading message="Loading wallet balances..." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 md:gap-4">
          {visibleAccounts.map((acc) => {
            const budgetUsage =
              acc.budgetLimit && acc.budgetLimit > 0
                ? Math.min((acc.monthlyExpense / acc.budgetLimit) * 100, 100)
                : null;
            const isExpanded = expandedWalletIds.includes(acc.id);

            return (
              <div
                key={acc.id}
                className={`bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] hover:border-[#C3CAFD] dark:hover:border-[#3B49DF]/50 transition-colors overflow-hidden ${
                  smashingAccountId === acc.id ? 'animate-item-smash' : ''
                }`}
              >
                <div className="p-4 sm:p-5 space-y-3.5 md:space-y-4">
                  {/* Card Top Row */}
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
                          <span className="hidden md:inline text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase">
                            {acc.type.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Edit/Delete Icons */}
                    <div className="hidden md:flex items-center space-x-0.5 flex-shrink-0">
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

                    {/* Mobile menu button */}
                    <button
                      type="button"
                      aria-label={`${acc.name} options`}
                      onClick={() => setActionSheetAccount(acc)}
                      className="md:hidden w-8 h-8 rounded-full bg-[#F6F7FB] dark:bg-[#141936] text-slate-400 flex items-center justify-center flex-shrink-0"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Current Balance & Start Value */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                        Current balance
                      </span>
                      <div className="flex items-center space-x-1.5">
                        {acc.isCarriedOver && (
                          <span className="hidden sm:inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] text-[10px] font-semibold">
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
                      <div className="mt-2 flex items-center justify-between text-[11px] bg-[#F3F4FF] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl px-2.5 py-1.5 tabular-nums">
                        <span className="text-[#080E49] dark:text-[#8D9AFA] font-medium">
                          In goals: {formatMMK(acc.earmarkedSavings)}
                        </span>
                        <span className="text-slate-700 dark:text-slate-200 font-bold">
                          Available: {formatMMK(acc.availableBalance)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Spending Limit Usage Bar */}
                  {acc.budgetLimit != null && acc.budgetLimit > 0 && budgetUsage !== null && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">
                          Monthly Spending Limit
                        </span>
                        <span className="font-bold text-[#080E49] dark:text-slate-200">
                          {formatMMK(acc.monthlyExpense)} / {formatMMK(acc.budgetLimit)}
                        </span>
                      </div>
                      <div
                        className="grid w-full grid-cols-[repeat(30,minmax(0,1fr))] md:grid-cols-[repeat(36,minmax(0,1fr))] gap-[3px]"
                        role="progressbar"
                        aria-valuenow={Math.round(budgetUsage)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${acc.name} spending limit: ${budgetUsage.toFixed(0)}%`}
                      >
                        {Array.from({ length: 30 }).map((_, idx) => {
                          const filled = idx < Math.round((budgetUsage / 100) * 30);
                          const fillColor =
                            budgetUsage > 90
                              ? 'bg-[#BE123C]'
                              : budgetUsage > 70
                              ? 'bg-[#B45309]'
                              : 'bg-[#080E49] dark:bg-[#3B49DF]';
                          return (
                            <span
                              key={idx}
                              className={`h-2.5 md:h-3 rounded-full transition-colors duration-300 ${
                                filled ? fillColor : 'bg-[#ECEEF6] dark:bg-[#1C2242]'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <div className="text-right text-[10px] font-semibold text-slate-400 tabular-nums">
                        {budgetUsage.toFixed(0)}% used
                      </div>
                    </div>
                  )}

                  {/* Mobile Toggle to Expand Monthly Activity */}
                  <button
                    type="button"
                    onClick={() => toggleWalletExpanded(acc.id)}
                    className="md:hidden w-full flex items-center justify-between px-3 py-2 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    <span className="flex items-center space-x-1.5">
                      <ArrowUpDown className="w-3 h-3" />
                      <span>
                        {monthLabel} {year} Activity
                      </span>
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Activity Box (always open on desktop; collapsed by default on mobile) */}
                  <div
                    className={`${
                      isExpanded ? 'block' : 'hidden md:block'
                    } bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl md:rounded-xl p-3 space-y-2`}
                  >
                    <div className="hidden md:flex text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider items-center space-x-1.5">
                      <ArrowUpDown className="w-3 h-3" />
                      <span>
                        {monthLabel} {year} Activity
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">
                          Income
                        </div>
                        <div className="text-[11px] sm:text-xs font-bold text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
                          {formatMMK(acc.monthlyIncome)}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">
                          Expense
                        </div>
                        <div className="text-[11px] sm:text-xs font-bold text-[#BE123C] dark:text-rose-400 whitespace-nowrap">
                          {formatMMK(acc.monthlyExpense)}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 uppercase font-medium">
                          Leftover
                        </div>
                        <div
                          className={`text-[11px] sm:text-xs font-bold whitespace-nowrap ${
                            acc.monthlyNet >= 0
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
                </div>
              </div>
            );
          })}

          {creatingWalletName && (
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border-2 border-dashed border-[#C3CAFD] dark:border-[#3B49DF]/60 overflow-hidden animate-pulse">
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
                <div className="h-7 w-40 bg-[#ECEEF6] dark:bg-[#1C2242] rounded-lg" />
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

      {/* 5. Transfers & Cash Swaps Box */}
      <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl border border-[#E7E9F2] dark:border-[#1C2242] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <ArrowLeftRight className="w-4 h-4 text-[#080E49] dark:text-[#8D9AFA]" />
              <h2 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                {monthLabel} {year} Transfers &amp; Cash Swaps
              </h2>
            </div>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              Not counted as expense or income
            </span>
          </div>

          {showTransferFilterBar && (
            <div className="md:hidden space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search wallet or note..."
                  value={transferSearch}
                  onChange={(e) => setTransferSearch(e.target.value)}
                  className="w-full pl-10 pr-8 py-2 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-2xl text-xs text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                {transferSearch && (
                  <button
                    type="button"
                    onClick={() => setTransferSearch('')}
                    aria-label="Clear transfer search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'RESERVE_DRAW', label: 'Bank Top-Up' },
                  { id: 'CASH_WITHDRAWAL', label: 'Get Cash' },
                  { id: 'TOP_UP', label: 'Top Up' },
                  { id: 'FAMILY_EXCHANGE', label: 'Family Swap' },
                ].map((pill) => {
                  const active = transferTagFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setTransferTagFilter(pill.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap flex-shrink-0 transition-colors ${
                        active
                          ? 'bg-[#080E49] dark:bg-[#3B49DF] border-[#080E49] dark:border-[#3B49DF] text-white'
                          : 'bg-[#F6F7FB] dark:bg-[#141936] border-[#E7E9F2] dark:border-[#1C2242] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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
        ) : filteredTransfers.length > 0 ? (
          <div className="divide-y divide-[#E7E9F2] dark:divide-[#1C2242]">
            {filteredTransfers.map((tr) => (
              <div
                key={tr.id}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setActionSheetTransfer(tr);
                  }
                }}
                className={`px-4 md:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F7FB]/70 dark:hover:bg-[#141936]/50 transition-colors cursor-pointer md:cursor-default ${
                  smashingTransferId === tr.id
                    ? 'animate-item-smash bg-rose-50/70 dark:bg-rose-950/30'
                    : ''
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
                    <div className="text-xs sm:text-sm font-semibold text-[#080E49] dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                      <span>
                        {tr.account?.name} → {tr.toAccount?.name || 'Wallet'}
                      </span>
                      {tr.transferTag && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            tr.transferTag === 'RESERVE_DRAW'
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300'
                              : 'bg-[#F3F4FF] dark:bg-[#141936] text-[#27348B] dark:text-[#8D9AFA]'
                          }`}
                        >
                          {formatTransferTagLabel(tr.transferTag)}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-1">
                      {tr.description || 'Wallet Transfer'} • {formatDateTime(tr.date)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2.5 flex-shrink-0">
                  <span className="text-xs sm:text-sm font-bold text-[#27348B] dark:text-[#8D9AFA] tabular-nums whitespace-nowrap">
                    {formatMMK(tr.amount)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTransfer(tr);
                    }}
                    title="Delete transfer"
                    className="hidden md:inline-flex p-1.5 text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            No wallet transfers recorded in {monthLabel} {year} yet. Use <strong>Move Money</strong>{' '}
            when withdrawing cash, swapping with family, or topping up KPay.
          </div>
        )}
      </div>

      {/* 6. Reset Starting Balances Caution Zone (collapsible on mobile so users don't tap by accident) */}
      {displayAccounts.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 rounded-3xl md:rounded-2xl p-4 sm:p-5">
          {/* Mobile Collapsible */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setIsResetExpanded((prev) => !prev)}
              aria-expanded={isResetExpanded}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center space-x-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-amber-400 flex-shrink-0" />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200 truncate">
                  Reset Starting Balances for {monthLabel} {year}
                </span>
              </span>
              {isResetExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#B45309] flex-shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#B45309] flex-shrink-0" />
              )}
            </button>
            {isResetExpanded && (
              <div className="mt-3 pl-6 space-y-3">
                <p className="text-xs text-amber-800/85 dark:text-amber-300/80 leading-relaxed">
                  Warning: This sets all wallet starting amounts to <strong>0 MMK</strong> for{' '}
                  {monthLabel} {year} only. Earlier months stay untouched.
                </p>
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(true)}
                  disabled={isResettingAll}
                  className="py-2 px-4 bg-white dark:bg-[#0B0F26] border border-amber-300 dark:border-amber-700 text-[#B45309] dark:text-amber-300 font-bold rounded-full text-xs inline-flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{isResettingAll ? 'Resetting...' : 'Reset Month to 0'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop Always Expanded (Unchanged V1) */}
          <div className="hidden md:flex items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-[#B45309] dark:text-amber-400 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Reset Starting Balances for {monthLabel} {year}
                </h3>
                <p className="text-xs text-amber-800/85 dark:text-amber-300/80 mt-0.5">
                  Warning: This sets all wallet starting amounts to <strong>0 MMK</strong> for{' '}
                  {monthLabel} {year} only. Earlier months stay untouched.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsResetModalOpen(true)}
              disabled={isResettingAll}
              className="py-2 px-4 bg-white dark:bg-[#0B0F26] border border-amber-300 dark:border-amber-700 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 text-[#B45309] dark:text-amber-300 font-bold rounded-full text-xs transition-colors flex items-center space-x-1.5 flex-shrink-0 disabled:opacity-50"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{isResettingAll ? 'Resetting...' : 'Reset Month to 0'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Wallet Detail Action Sheet */}
      {actionSheetAccount &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetAccount(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3 min-w-0">
                  <WalletLogo
                    name={actionSheetAccount.name}
                    type={actionSheetAccount.type}
                    icon={actionSheetAccount.icon}
                    color={actionSheetAccount.color}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[#080E49] dark:text-white truncate">
                      {actionSheetAccount.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {getRoleLabel(actionSheetAccount.role)}
                    </div>
                  </div>
                </div>
                <div className="text-base font-black text-[#080E49] dark:text-white tabular-nums">
                  {formatMMK(actionSheetAccount.balance)}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetAccount;
                    setActionSheetAccount(null);
                    handleOpenEdit(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#141936] text-sm font-bold text-[#080E49] dark:text-white flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit wallet</span>
                </button>
                {displayAccounts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = {
                        id: actionSheetAccount.id,
                        name: actionSheetAccount.name,
                      };
                      setActionSheetAccount(null);
                      handleDeleteClick(target.id, target.name);
                    }}
                    className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete wallet</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActionSheetAccount(null)}
                  className="w-full py-2 text-xs font-semibold text-slate-400"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Transfer Detail Action Sheet */}
      {actionSheetTransfer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-[#080E49]/40 dark:bg-black/60 backdrop-blur-[2px] flex items-end md:hidden"
            onClick={() => setActionSheetTransfer(null)}
          >
            <div
              className="w-full bg-white dark:bg-[#0B0F26] rounded-t-[28px] border-t border-[#E7E9F2] dark:border-[#1C2242] shadow-2xl px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-modal-slide"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto" />
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold text-[#080E49] dark:text-white">
                    {actionSheetTransfer.account?.name} →{' '}
                    {actionSheetTransfer.toAccount?.name || 'Wallet'}
                  </div>
                  <div className="text-base font-black text-[#27348B] dark:text-[#8D9AFA] tabular-nums whitespace-nowrap">
                    {formatMMK(actionSheetTransfer.amount)}
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {formatTransferTagLabel(actionSheetTransfer.transferTag)} •{' '}
                  {formatDateTime(actionSheetTransfer.date)}
                </div>
                {actionSheetTransfer.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-[#F6F7FB] dark:bg-[#141936] p-3 rounded-2xl break-words">
                    {actionSheetTransfer.description}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetTransfer;
                    setActionSheetTransfer(null);
                    handleDeleteTransfer(target);
                  }}
                  className="w-full py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-sm font-bold text-[#BE123C] dark:text-rose-400 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete transfer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionSheetTransfer(null)}
                  className="w-full py-2 text-xs font-semibold text-slate-400"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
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
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                  Add New Wallet
                </h3>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateWallet} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Wallet Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AYA Bank, KPay, Wardrobe Cash"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    required
                    className="w-full text-sm font-medium px-3 py-2.5 bg-[#F6F7FB] dark:bg-[#141936] border border-[#E7E9F2] dark:border-[#1C2242] rounded-xl text-[#080E49] dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-[#080E49]/20 dark:focus:ring-[#5B6CF9]/40 focus:border-[#080E49] dark:focus:border-[#5B6CF9] focus:outline-none placeholder:text-xs"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Wallet Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WALLET_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setWalletColor(c)}
                        className={`w-7 h-7 rounded-full transition-all flex items-center justify-center ${
                          walletColor === c
                            ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-white scale-110'
                            : 'opacity-80 hover:opacity-100'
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Myanmar Bank &amp; Wallet Logo{' '}
                    <span className="font-normal normal-case text-slate-400">
                      (optional — auto-detects from name)
                    </span>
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
                          <PresetIcon
                            className="w-3 h-3"
                            style={{ color: isSelected ? walletColor : undefined }}
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936]">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#0B0F26] border border-[#E7E9F2] dark:border-[#1C2242] flex items-center justify-center text-[#080E49] dark:text-[#8D9AFA]">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#080E49] dark:text-slate-100">
                      Edit Wallet
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Update name, purpose, or balance for{' '}
                      <span className="font-semibold text-[#080E49] dark:text-[#8D9AFA]">
                        {monthLabel} {year}
                      </span>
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Wallet Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WALLET_COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditColor(c)}
                        className={`w-7 h-7 rounded-full transition-all flex items-center justify-center ${
                          editColor === c
                            ? 'ring-2 ring-offset-2 ring-[#080E49] dark:ring-white scale-110'
                            : 'opacity-80 hover:opacity-100'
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Myanmar Bank &amp; Wallet Logo{' '}
                    <span className="font-normal normal-case text-slate-400">(optional)</span>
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
                          <PresetIcon
                            className="w-3 h-3"
                            style={{ color: isSelected ? editColor : undefined }}
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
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
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-center justify-center text-[#BE123C] dark:text-rose-400 mb-4 mx-auto">
                  <Trash2 className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">
                    Delete Wallet
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Are you sure you want to delete{' '}
                    <span className="font-semibold text-[#080E49] dark:text-slate-100">
                      &quot;{deletingAccount.name}&quot;
                    </span>
                    ?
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
            <div className="bg-white dark:bg-[#0B0F26] rounded-3xl md:rounded-2xl shadow-2xl border border-[#E7E9F2] dark:border-[#1C2242] w-full max-w-md max-h-[92vh] overflow-y-auto animate-modal-slide">
              <div className="p-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-center justify-center text-[#B45309] dark:text-amber-400 mb-4 mx-auto">
                  <RotateCcw className="w-6 h-6" />
                </div>

                <div className="text-center mb-6">
                  <h3 className="text-lg font-bold text-[#080E49] dark:text-slate-100 mb-1">
                    Reset Monthly Starting Balances
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Set all starting wallet balances to{' '}
                    <span className="font-semibold text-[#080E49] dark:text-slate-100">0 MMK</span>{' '}
                    for{' '}
                    <span className="font-bold text-[#080E49] dark:text-[#8D9AFA]">
                      {monthLabel} {year}
                    </span>
                    ?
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
