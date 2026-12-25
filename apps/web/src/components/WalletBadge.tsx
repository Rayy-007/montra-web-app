'use client';

import React from 'react';
import {
  Banknote,
  Smartphone,
  Landmark,
  PiggyBank,
  Wallet,
  CreditCard,
  Coins,
  ShieldCheck,
  Sparkles,
  Briefcase,
} from 'lucide-react';
import { BRAND_PRESET_COLORS, normalizeLegacyColor } from '../lib/colorPalette';
import { WalletLogo, MYANMAR_WALLET_LOGOS, resolveMyanmarLogoId } from './WalletLogo';

const WALLET_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; style?: React.CSSProperties }>
> = {
  Banknote,
  Smartphone,
  Landmark,
  PiggyBank,
  Wallet,
  CreditCard,
  Coins,
  ShieldCheck,
  Sparkles,
  Briefcase,
};

export const WALLET_COLOR_PRESETS = [...BRAND_PRESET_COLORS];
export { MYANMAR_WALLET_LOGOS, resolveMyanmarLogoId, WalletLogo };

export const WALLET_ICON_PRESETS = [
  { id: 'Banknote', label: 'Cash' },
  { id: 'Smartphone', label: 'Mobile' },
  { id: 'Landmark', label: 'Bank' },
  { id: 'PiggyBank', label: 'Savings' },
  { id: 'Wallet', label: 'Wallet' },
  { id: 'CreditCard', label: 'Card' },
  { id: 'Coins', label: 'Coins' },
  { id: 'ShieldCheck', label: 'Safe' },
  { id: 'Briefcase', label: 'Work' },
  { id: 'Sparkles', label: 'Special' },
];

export function getDefaultWalletColor(type?: string | null): string {
  switch (type) {
    case 'MOBILE_WALLET':
      return '#3B49DF';
    case 'BANK':
      return '#27348B';
    case 'SAVINGS':
      return '#0F766E';
    default:
      return '#080E49';
  }
}

export function getDefaultWalletIcon(type?: string | null): string {
  switch (type) {
    case 'MOBILE_WALLET':
      return 'Smartphone';
    case 'BANK':
      return 'Landmark';
    case 'SAVINGS':
      return 'PiggyBank';
    default:
      return 'Banknote';
  }
}

export function getWalletVisual(
  type?: string | null,
  customColor?: string | null,
  customIcon?: string | null
) {
  const color = customColor ? normalizeLegacyColor(customColor, getDefaultWalletColor(type)) : getDefaultWalletColor(type);
  const iconKey = customIcon || getDefaultWalletIcon(type);
  const Icon = WALLET_ICON_MAP[iconKey] || Banknote;

  return {
    Icon,
    color,
  };
}

export function WalletBadge({
  name,
  type,
  color: customColor,
  icon: customIcon,
  size = 'sm',
}: {
  name?: string | null;
  type?: string | null;
  color?: string | null;
  icon?: string | null;
  size?: 'xs' | 'sm';
}) {
  return (
    <span
      className={`inline-flex items-center space-x-1.5 font-semibold rounded-lg border border-[#E7E9F2] dark:border-[#1C2242] bg-[#F6F7FB] dark:bg-[#141936] text-[#080E49] dark:text-slate-200 ${
        size === 'xs' ? 'text-[11px] pl-1 pr-2 py-0.5' : 'text-xs pl-1.5 pr-2.5 py-1'
      }`}
    >
      <WalletLogo
        name={name}
        type={type}
        icon={customIcon}
        color={customColor}
        size="xs"
      />
      <span className="truncate max-w-[130px]">{name || 'Wallet'}</span>
    </span>
  );
}
