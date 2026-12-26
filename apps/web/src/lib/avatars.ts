export interface PresetAvatarDef {
  id: string;
  label: string;
  bg: string;
  accent: string;
  secondary: string;
}

export const PRESET_AVATARS: PresetAvatarDef[] = [
  { id: 'navy-orbit', label: 'Navy Orbit', bg: '#080E49', accent: '#8D9AFA', secondary: '#FFFFFF' },
  { id: 'indigo-peak', label: 'Indigo Peak', bg: '#27348B', accent: '#C7D2FE', secondary: '#3B49DF' },
  { id: 'teal-wave', label: 'Teal Wave', bg: '#0F766E', accent: '#99F6E4', secondary: '#14B8A6' },
  { id: 'cyan-spark', label: 'Cyan Spark', bg: '#0E7490', accent: '#A5F3FC', secondary: '#22D3EE' },
  { id: 'violet-prism', label: 'Violet Prism', bg: '#6D28D9', accent: '#DDD6FE', secondary: '#A78BFA' },
  { id: 'rose-pulse', label: 'Rose Pulse', bg: '#9D174D', accent: '#FBCFE8', secondary: '#FB7185' },
  { id: 'amber-arc', label: 'Amber Arc', bg: '#B45309', accent: '#FDE68A', secondary: '#FBBF24' },
  { id: 'slate-grid', label: 'Slate Grid', bg: '#475569', accent: '#E2E8F0', secondary: '#94A3B8' },
  { id: 'horizon-ring', label: 'Horizon Ring', bg: '#1E296B', accent: '#818CF8', secondary: '#2DD4BF' },
  { id: 'aurora-dot', label: 'Aurora Dot', bg: '#3B49DF', accent: '#5EEAD4', secondary: '#FFFFFF' },
];

export const CURRENCY_OPTIONS = [
  { code: 'MMK', label: 'MMK — Myanmar Kyat' },
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'THB', label: 'THB — Thai Baht' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'JPY', label: 'JPY — Japanese Yen' },
  { code: 'KRW', label: 'KRW — South Korean Won' },
  { code: 'MYR', label: 'MYR — Malaysian Ringgit' },
  { code: 'INR', label: 'INR — Indian Rupee' },
  { code: 'AUD', label: 'AUD — Australian Dollar' },
] as const;

export function parsePresetAvatarId(image: string | null | undefined): string | null {
  if (!image || !image.startsWith('avatar:')) return null;
  const id = image.slice('avatar:'.length).trim();
  return PRESET_AVATARS.some((item) => item.id === id) ? id : null;
}
