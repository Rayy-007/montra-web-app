import prisma from '../src/prisma';

const LEGACY_COLOR_MAP: Record<string, string> = {
  '#6366f1': '#080E49',
  '#4f46e5': '#080E49',
  '#3b82f6': '#27348B',
  '#2563eb': '#27348B',
  '#1e40af': '#27348B',
  '#0ea5e9': '#3B49DF',
  '#0284c7': '#3B49DF',
  '#06b6d4': '#0E7490',
  '#0d9488': '#0E7490',
  '#10b981': '#0F766E',
  '#059669': '#0F766E',
  '#16a34a': '#0F766E',
  '#6b7280': '#475569',
  '#64748b': '#475569',
  '#8b5cf6': '#6D28D9',
  '#7c3aed': '#6D28D9',
  '#ec4899': '#9D174D',
  '#be185d': '#9D174D',
  '#f43f5e': '#BE123C',
  '#f59e0b': '#B45309',
  '#d97706': '#B45309',
  '#eab308': '#B45309',
  '#f97316': '#B45309',
  '#ca8a04': '#B45309',
};

function mapColor(color: string | null): string | null {
  if (!color) return null;
  const normalized = color.trim().toLowerCase();
  return LEGACY_COLOR_MAP[normalized] ?? null;
}

async function main() {
  const apply = process.argv.includes('--apply');
  console.log(`Montra v2 Color Remap (${apply ? 'APPLY MODE' : 'DRY RUN — pass --apply to write'})`);

  const [categories, goals, accounts] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true, color: true } }),
    prisma.savingsGoal.findMany({ select: { id: true, name: true, color: true } }),
    prisma.account.findMany({ select: { id: true, name: true, color: true } }),
  ]);

  let catChanges = 0;
  for (const c of categories) {
    const next = mapColor(c.color);
    if (next && next !== c.color) {
      catChanges++;
      console.log(`  Category "${c.name}": ${c.color} -> ${next}`);
      if (apply) {
        await prisma.category.update({ where: { id: c.id }, data: { color: next } });
      }
    }
  }

  let goalChanges = 0;
  for (const g of goals) {
    const next = mapColor(g.color);
    if (next && next !== g.color) {
      goalChanges++;
      console.log(`  Goal "${g.name}": ${g.color} -> ${next}`);
      if (apply) {
        await prisma.savingsGoal.update({ where: { id: g.id }, data: { color: next } });
      }
    }
  }

  let accChanges = 0;
  for (const a of accounts) {
    const next = mapColor(a.color);
    if (next && next !== a.color) {
      accChanges++;
      console.log(`  Account "${a.name}": ${a.color} -> ${next}`);
      if (apply) {
        await prisma.account.update({ where: { id: a.id }, data: { color: next } });
      }
    }
  }

  console.log(
    `\nSummary: ${catChanges} categories, ${goalChanges} goals, ${accChanges} accounts ${
      apply ? 'updated.' : 'would be updated (dry run).'
    }`
  );
}

main()
  .catch((err) => {
    console.error('Color remap failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
