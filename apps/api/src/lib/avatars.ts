export const PRESET_AVATAR_IDS = [
  'cap-kid',
  'glasses-scholar',
  'mint-hoodie',
  'headphone-beat',
  'beret-artist',
  'sunny-bob',
  'astro-explorer',
  'shiba-buddy',
  'panda-cozy',
  'chef-toque',
  'frog-hat',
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
