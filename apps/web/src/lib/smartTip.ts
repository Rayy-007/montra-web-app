import { formatMMK } from './utils';

export interface SmartTipGoal {
  id: string;
  name: string;
  targetAmount: number | null;
  totalSaved: number;
}

export interface SmartTipCategory {
  id: string;
  name: string;
  total: number;
  count: number;
}

export interface SmartTipInput {
  month: number;
  year: number;
  totalIncome: number;
  totalExpense: number;
  totalBudgetLimit: number;
  totalWalletBalance: number;
  topCategory: SmartTipCategory | null;
  primaryGoal: SmartTipGoal | null;
}

export interface SmartTipItem {
  id: 'over-budget' | 'late-bank' | 'daily-target' | 'runway' | 'wallet-goal' | 'top-category' | 'empty';
  title: string;
  message: string;
  actionLabel: string;
  href: string;
}

function roundNice(amount: number): number {
  if (amount <= 0) return 0;
  if (amount >= 100_000) return Math.round(amount / 1_000) * 1_000;
  if (amount >= 10_000) return Math.round(amount / 500) * 500;
  return Math.round(amount / 100) * 100;
}

function pickSuggestedSave(walletBalance: number): number {
  if (walletBalance >= 2_000_000) return 100_000;
  if (walletBalance >= 500_000) {
    return Math.min(100_000, Math.max(20_000, Math.round((walletBalance * 0.05) / 10_000) * 10_000));
  }
  if (walletBalance >= 100_000) return 20_000;
  if (walletBalance >= 20_000) return 10_000;
  return Math.max(1_000, roundNice(walletBalance * 0.1));
}

/**
 * Smart priority order (most relevant message appears first):
 * 1. Over budget -> simple recovery tip
 * 2. Late in month & under budget -> "You can save X MMK!"
 * 3. Early / mid month & under budget -> safe daily spend target
 * 4. No income recorded yet -> gentle wallet runway note
 * Followed by Wallet-to-goal push & Top category reminder when rotating.
 */
export function buildSmartTips(input: SmartTipInput): SmartTipItem[] {
  const {
    month,
    year,
    totalIncome,
    totalExpense,
    totalBudgetLimit,
    totalWalletBalance,
    topCategory,
    primaryGoal,
  } = input;

  const tips: SmartTipItem[] = [];
  const now = new Date();
  const daysInMonth = new Date(year, month, 0).getDate();
  const isCurrentRealMonth = now.getFullYear() === year && now.getMonth() + 1 === month;
  const isFutureMonth =
    year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1);

  const elapsedDays = isCurrentRealMonth
    ? Math.max(1, now.getDate())
    : isFutureMonth
    ? 1
    : daysInMonth;
  const remainingDays = isCurrentRealMonth
    ? Math.max(0, daysInMonth - elapsedDays)
    : isFutureMonth
    ? daysInMonth
    : 0;

  const avgDaily = totalExpense > 0 ? roundNice(totalExpense / elapsedDays) : 0;
  const budgetLeft = totalBudgetLimit - totalExpense;
  const isLateInMonth = isCurrentRealMonth && remainingDays <= 7;

  // Priority 1: Over budget -> simple recovery tip
  if (totalBudgetLimit > 0 && budgetLeft < 0 && totalExpense > 0) {
    const save15 = roundNice(totalExpense * 0.15);
    tips.push({
      id: 'over-budget',
      title: 'Quick recovery',
      message: `You spend ~${formatMMK(avgDaily)}/day. Cutting back a little saves ~${formatMMK(save15)} next month.`,
      actionLabel: 'See pace',
      href: '/stats',
    });
  }

  // Priority 2: Late in month & under budget -> bank the leftover!
  if (isLateInMonth && totalBudgetLimit > 0 && budgetLeft > 0) {
    const safeToBank = roundNice(budgetLeft);
    tips.push({
      id: 'late-bank',
      title: 'Ready to save',
      message: `Nice job! You can put ${formatMMK(safeToBank)} into savings this month.`,
      actionLabel: 'Save now',
      href: '/savings',
    });
  }

  // Priority 3: Early / mid month & under budget -> safe daily target
  if (!isLateInMonth && totalBudgetLimit > 0 && budgetLeft > 0 && remainingDays > 0) {
    const safeDaily = roundNice(budgetLeft / remainingDays);
    const dayWord = remainingDays === 1 ? 'day' : 'days';
    tips.push({
      id: 'daily-target',
      title: 'Daily limit',
      message: `Try to spend under ${formatMMK(safeDaily)}/day for the next ${remainingDays} ${dayWord}.`,
      actionLabel: 'View pace',
      href: '/stats',
    });
  }

  // Priority 4: No income recorded yet -> gentle wallet runway note
  if (totalIncome === 0 && totalExpense > 0 && avgDaily > 0 && totalWalletBalance > 0) {
    const runwayDays = Math.max(1, Math.floor(totalWalletBalance / avgDaily));
    tips.push({
      id: 'runway',
      title: 'Wallet runway',
      message: `At this pace, your wallet balance covers about ${runwayDays} days.`,
      actionLabel: 'Add income',
      href: '/incomes',
    });
  }

  // Rotating tip: Wallet-to-goal push
  if (totalWalletBalance > 0) {
    const suggested = pickSuggestedSave(totalWalletBalance);
    tips.push({
      id: 'wallet-goal',
      title: 'Save a little',
      message: primaryGoal
        ? `You have ${formatMMK(totalWalletBalance)} in wallets. Move ${formatMMK(suggested)} to ${primaryGoal.name}?`
        : `You have ${formatMMK(totalWalletBalance)} in wallets. Start a goal with ${formatMMK(suggested)}?`,
      actionLabel: primaryGoal ? 'Go to Goals' : 'Create Goal',
      href: '/savings',
    });
  }

  // Rotating tip: Top category simple reminder
  if (topCategory && topCategory.total > 0 && totalExpense > 0) {
    const sharePct = Math.round((topCategory.total / totalExpense) * 100);
    const thirdSaved = roundNice(topCategory.total / 3);
    if (thirdSaved > 0) {
      tips.push({
        id: 'top-category',
        title: 'Biggest spend',
        message: `${topCategory.name} is ${sharePct}% of spending. Trimming a little saves ~${formatMMK(thirdSaved)}.`,
        actionLabel: 'Check budget',
        href: '/budgets',
      });
    }
  }

  if (tips.length === 0) {
    tips.push({
      id: 'empty',
      title: 'Smart tip',
      message: 'No spending yet. Every quiet day helps your savings grow.',
      actionLabel: 'View Goals',
      href: '/savings',
    });
  }

  return tips;
}
