export interface PresetAvatarDef {
  id: string;
  label: string;
  bg: string;
  accent: string;
  secondary: string;
}

export const PRESET_AVATARS: PresetAvatarDef[] = [
  { id: 'cap-kid', label: 'Cap Kid', bg: '#4F5CEB', accent: '#FBBF24', secondary: '#C7D2FE' },
  { id: 'glasses-scholar', label: 'Scholar', bg: '#080E49', accent: '#8D9AFA', secondary: '#E0E7FF' },
  { id: 'mint-hoodie', label: 'Mint Cat', bg: '#0F766E', accent: '#5EEAD4', secondary: '#CCFBF1' },
  { id: 'headphone-beat', label: 'Beat DJ', bg: '#0E7490', accent: '#38BDF8', secondary: '#E0F2FE' },
  { id: 'beret-artist', label: 'Artist', bg: '#9D174D', accent: '#F9A8D4', secondary: '#FCE7F3' },
  { id: 'sunny-bob', label: 'Sunny', bg: '#B45309', accent: '#FDE68A', secondary: '#FEF3C7' },
  { id: 'astro-explorer', label: 'Explorer', bg: '#6D28D9', accent: '#C4B5FD', secondary: '#EDE9FE' },
  { id: 'shiba-buddy', label: 'Shiba Pal', bg: '#27348B', accent: '#F59E0B', secondary: '#FEF3C7' },
  { id: 'panda-cozy', label: 'Panda', bg: '#475569', accent: '#5EEAD4', secondary: '#F8FAFC' },
  { id: 'chef-toque', label: 'Chef', bg: '#BE123C', accent: '#FDE68A', secondary: '#FFFFFF' },
  { id: 'frog-hat', label: 'Froggy', bg: '#047857', accent: '#A7F3D0', secondary: '#ECFDF5' },
];

const LEGACY_AVATAR_MAP: Record<string, string> = {
  'navy-orbit': 'glasses-scholar',
  'indigo-peak': 'cap-kid',
  'teal-wave': 'mint-hoodie',
  'cyan-spark': 'headphone-beat',
  'violet-prism': 'astro-explorer',
  'rose-pulse': 'beret-artist',
  'amber-arc': 'sunny-bob',
  'slate-grid': 'shiba-buddy',
  'horizon-ring': 'glasses-scholar',
  'aurora-dot': 'cap-kid',
};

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
  const rawId = image.slice('avatar:'.length).trim();
  const mapped = LEGACY_AVATAR_MAP[rawId] ?? rawId;
  return PRESET_AVATARS.some((item) => item.id === mapped) ? mapped : null;
}
