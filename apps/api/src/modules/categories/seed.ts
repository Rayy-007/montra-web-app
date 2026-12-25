import { PrismaClient } from '@prisma/client';

export const seedDefaultUserData = async (prisma: PrismaClient, userId: string) => {
  // 1. Seed Wallets / Accounts with 0 initial balance for clean user start
  const defaultAccounts = [
    { name: 'Cash', type: 'CASH' as const, balance: 0, budgetLimit: null },
    { name: 'Kpay', type: 'MOBILE_WALLET' as const, balance: 0, budgetLimit: null }
  ];

  for (const acc of defaultAccounts) {
    await prisma.account.create({
      data: {
        userId,
        name: acc.name,
        type: acc.type,
        balance: acc.balance,
        budgetLimit: acc.budgetLimit
      }
    });
  }

  // 2. Seed Expense Categories (Deep-Navy-Harmonized Palette)
  const defaultExpenseCategories = [
    { name: 'Parent', icon: 'Heart', color: '#9D174D' },
    { name: 'School Fees', icon: 'GraduationCap', color: '#27348B' },
    { name: 'Wifi & Meter', icon: 'Zap', color: '#B45309' },
    { name: 'Fuel', icon: 'Fuel', color: '#B45309' },
    { name: 'Night Snacks', icon: 'Moon', color: '#6D28D9' },
    { name: 'With Family', icon: 'Users', color: '#0F766E' },
    { name: 'With Love', icon: 'HeartHandshake', color: '#BE123C' },
    { name: 'With Friends', icon: 'Smile', color: '#0E7490' },
    { name: 'Mine', icon: 'User', color: '#080E49' },
    { name: 'Other Snacks', icon: 'Coffee', color: '#B45309' },
    { name: 'Others', icon: 'MoreHorizontal', color: '#475569' },
    { name: 'Education', icon: 'BookOpen', color: '#27348B' },
    { name: 'Savings', icon: 'PiggyBank', color: '#0F766E' },
    { name: 'Investment', icon: 'TrendingUp', color: '#0E7490' },
    { name: 'Savings with Love', icon: 'Sparkles', color: '#9D174D' },
    { name: 'Kpay', icon: 'Smartphone', color: '#27348B' }
  ];

  for (const cat of defaultExpenseCategories) {
    await prisma.category.create({
      data: {
        userId,
        name: cat.name,
        type: 'EXPENSE',
        icon: cat.icon,
        color: cat.color
      }
    });
  }

  // 3. Seed Income Categories
  const defaultIncomeCategories = [
    { name: 'Salary', icon: 'Briefcase', color: '#0F766E' },
    { name: 'Learnex Course', icon: 'Video', color: '#27348B' },
    { name: 'Investment Return', icon: 'TrendingUp', color: '#0E7490' },
    { name: 'Other Income', icon: 'Coins', color: '#B45309' }
  ];

  for (const cat of defaultIncomeCategories) {
    await prisma.category.create({
      data: {
        userId,
        name: cat.name,
        type: 'INCOME',
        icon: cat.icon,
        color: cat.color
      }
    });
  }
};
