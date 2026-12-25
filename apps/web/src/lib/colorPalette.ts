/**
 * Montra v2 Deep-Navy-Harmonized Palette
 * Single source of truth for preset swatches across Budget, Goals, and Wallet.
 */

export const BRAND_COLORS = {
  navy: '#080E49',
  royalNavy: '#27348B',
  indigo: '#3B49DF',
  indigoSoft: '#5B6CF9',
  income: '#0F766E',
  expense: '#BE123C',
  savings: '#1E296B',
  warning: '#B45309',
  slate: '#475569',
} as const;

export const BRAND_PRESET_COLORS = [
  '#080E49', // Deep Navy
  '#27348B', // Royal Navy
  '#3B49DF', // Indigo Blue
  '#0F766E', // Deep Teal
  '#0E7490', // Ocean Slate
  '#475569', // Steel Slate
  '#6D28D9', // Muted Plum
  '#9D174D', // Berry Wine
  '#BE123C', // Muted Crimson
  '#B45309', // Warm Bronze
] as const;

export const LEGACY_COLOR_MAP: Record<string, string> = {
  // Old bright indigo / blue -> Deep Navy & Royal Navy
  '#6366f1': '#080E49',
  '#4f46e5': '#080E49',
  '#3b82f6': '#27348B',
  '#2563eb': '#27348B',
  '#1e40af': '#27348B',

  // Old bright sky / cyan -> Indigo Blue & Ocean Slate
  '#0ea5e9': '#3B49DF',
  '#0284c7': '#3B49DF',
  '#06b6d4': '#0E7490',
  '#0d9488': '#0E7490',

  // Old bright emerald / green -> Deep Teal
  '#10b981': '#0F766E',
  '#059669': '#0F766E',
  '#16a34a': '#0F766E',

  // Old slate / gray -> Steel Slate
  '#6b7280': '#475569',
  '#64748b': '#475569',
  '#475569': '#475569',

  // Old bright violet / purple -> Muted Plum
  '#8b5cf6': '#6D28D9',
  '#7c3aed': '#6D28D9',

  // Old hot pink -> Berry Wine
  '#ec4899': '#9D174D',
  '#be185d': '#9D174D',

  // Old bright rose -> Muted Crimson
  '#f43f5e': '#BE123C',

  // Old bright amber / orange / yellow -> Warm Bronze
  '#f59e0b': '#B45309',
  '#d97706': '#B45309',
  '#eab308': '#B45309',
  '#f97316': '#B45309',
  '#ca8a04': '#B45309',
};

/**
 * Normalizes a stored hex color to the muted Deep-Navy palette if it matches a legacy preset.
 */
export function normalizeLegacyColor(hex?: string | null, fallback = '#3B49DF'): string {
  if (!hex) return fallback;
  const lower = hex.trim().toLowerCase();
  return LEGACY_COLOR_MAP[lower] || hex;
}
