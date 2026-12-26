import { Prisma, PrismaClient } from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Minimal starter setup for newly registered accounts:
 * Creates only a single default expense/budget category ("Bill") without
 * pre-loading dummy wallets or extra category lists.
 */
export const seedDefaultUserData = async (prisma: DbClient, userId: string) => {
  await prisma.category.create({
    data: {
      userId,
      name: 'Bill',
      type: 'EXPENSE',
      icon: 'Receipt',
      color: '#080E49',
    },
  });
};
