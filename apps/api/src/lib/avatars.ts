export const PRESET_AVATAR_IDS = [
  'navy-orbit',
  'indigo-peak',
  'teal-wave',
  'cyan-spark',
  'violet-prism',
  'rose-pulse',
  'amber-arc',
  'slate-grid',
  'horizon-ring',
  'aurora-dot',
] as const;

export type PresetAvatarId = (typeof PRESET_AVATAR_IDS)[number];

export function isValidPresetAvatarId(id: string): id is PresetAvatarId {
  return (PRESET_AVATAR_IDS as readonly string[]).includes(id);
}

export function formatPresetAvatar(id: PresetAvatarId): string {
  return `avatar:${id}`;
}

export const ALLOWED_CURRENCIES = [
  'MMK',
  'USD',
  'THB',
  'SGD',
  'EUR',
  'GBP',
  'JPY',
  'KRW',
  'MYR',
  'INR',
  'AUD',
] as const;
