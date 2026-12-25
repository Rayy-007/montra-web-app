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
import { normalizeLegacyColor } from '../lib/colorPalette';

export interface MyanmarWalletLogoPreset {
  id: string;
  label: string;
  src: string;
  /** Whether the official mark needs a white backing & padding inside the rounded square. */
  padded?: boolean;
}

export const MYANMAR_WALLET_LOGOS: MyanmarWalletLogoPreset[] = [
  { id: 'mm:kpay', label: 'KPay', src: '/wallets/kpay.png', padded: false },
  { id: 'mm:kbz', label: 'KBZ Bank', src: '/wallets/kbzbank.svg', padded: true },
  { id: 'mm:ayapay', label: 'AYA Pay', src: '/wallets/ayapay.png', padded: true },
  { id: 'mm:ayabank', label: 'AYA Bank', src: '/wallets/ayabank.png', padded: true },
  { id: 'mm:cbpay', label: 'CB Pay', src: '/wallets/cbbank.png', padded: true },
  { id: 'mm:cbbank', label: 'CB Bank', src: '/wallets/cbbank.png', padded: true },
  { id: 'mm:wave', label: 'WavePay', src: '/wallets/wave.png', padded: false },
  { id: 'mm:yoma', label: 'Yoma Bank', src: '/wallets/yoma.png', padded: false },
  { id: 'mm:mab', label: 'MAB Bank', src: '/wallets/mab.png', padded: true },
  { id: 'mm:uab', label: 'uabpay', src: '/wallets/uab.webp', padded: false },
];

const LOGO_BY_ID = new Map(MYANMAR_WALLET_LOGOS.map((item) => [item.id, item]));

const LUCIDE_ICON_MAP: Record<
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

/**
 * Resolves a Myanmar bank/wallet brand key (`mm:*`) using:
 * 1) explicit `customIcon` if set to `mm:*`, OR
 * 2) smart keyword auto-detection from the wallet name.
 */
export function resolveMyanmarLogoId(
  name?: string | null,
  customIcon?: string | null
): string | null {
  if (customIcon && LOGO_BY_ID.has(customIcon)) {
    return customIcon;
  }

  const n = (name || '').toLowerCase().trim();
  if (!n) return null;

  if (n.includes('kpay') || n.includes('kbzpay') || n.includes('kbz pay')) return 'mm:kpay';
  if (n.includes('kbz')) return 'mm:kbz';
  if (n.includes('ayapay') || n.includes('aya pay')) return 'mm:ayapay';
  if (n.includes('aya')) return 'mm:ayabank';
  if (n.includes('cbpay') || n.includes('cb pay')) return 'mm:cbpay';
  if (/\bcb\b/.test(n) || n.includes('cb bank') || n.includes('cbbank')) return 'mm:cbbank';
  if (n.includes('wave')) return 'mm:wave';
  if (n.includes('yoma')) return 'mm:yoma';
  if (n.includes('mab')) return 'mm:mab';
  if (n.includes('uab')) return 'mm:uab';

  return null;
}

export function isMyanmarLogoIcon(icon?: string | null): boolean {
  return Boolean(icon && LOGO_BY_ID.has(icon));
}

function getFallbackLucideIcon(type?: string | null, customIcon?: string | null) {
  if (customIcon && LUCIDE_ICON_MAP[customIcon]) return LUCIDE_ICON_MAP[customIcon];
  switch (type) {
    case 'MOBILE_WALLET':
      return Smartphone;
    case 'BANK':
      return Landmark;
    case 'SAVINGS':
      return PiggyBank;
    default:
      return Banknote;
  }
}

function getFallbackColor(type?: string | null, customColor?: string | null): string {
  if (customColor) return normalizeLegacyColor(customColor, '#080E49');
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

interface WalletLogoProps {
  name?: string | null;
  type?: string | null;
  icon?: string | null;
  color?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<WalletLogoProps['size']>,
  { box: string; glyph: string; pad: string }
> = {
  xs: { box: 'w-5 h-5 rounded-md', glyph: 'w-3 h-3', pad: 'p-[2px]' },
  sm: { box: 'w-7 h-7 rounded-lg', glyph: 'w-3.5 h-3.5', pad: 'p-[3px]' },
  md: { box: 'w-9 h-9 rounded-xl', glyph: 'w-4 h-4', pad: 'p-1' },
  lg: { box: 'w-11 h-11 rounded-xl', glyph: 'w-5 h-5', pad: 'p-1.5' },
};

/**
 * Renders the official local logo for Myanmar banks/wallets (stored in `/public/wallets/`)
 * when matched by explicit `Account.icon` or auto-detected from `name`, or falls back
 * cleanly to a Lucide icon for cash / custom wallets.
 */
export const WalletLogo: React.FC<WalletLogoProps> = ({
  name,
  type,
  icon,
  color,
  size = 'md',
  className = '',
}) => {
  const brandId = resolveMyanmarLogoId(name, icon);
  const s = SIZE_CLASSES[size];

  if (brandId) {
    const brand = LOGO_BY_ID.get(brandId)!;
    return (
      <span
        className={`inline-flex items-center justify-center flex-shrink-0 overflow-hidden ${s.box} ${
          brand.padded
            ? `bg-white border border-[#E7E9F2] dark:border-[#1C2242] ${s.pad}`
            : 'bg-transparent'
        } ${className}`}
        title={brand.label}
        aria-label={brand.label}
      >
        <img
          src={brand.src}
          alt={brand.label}
          className={`w-full h-full ${brand.padded ? 'object-contain' : 'object-cover'}`}
          loading="lazy"
          draggable={false}
        />
      </span>
    );
  }

  const FallbackIcon = getFallbackLucideIcon(type, icon);
  const resolvedColor = getFallbackColor(type, color);

  return (
    <span
      className={`inline-flex items-center justify-center flex-shrink-0 ${s.box} ${className}`}
      style={{ backgroundColor: `${resolvedColor}1A`, color: resolvedColor }}
    >
      <FallbackIcon
        className={s.glyph}
        style={{ fill: resolvedColor, fillOpacity: 0.24, strokeWidth: 2.15 }}
      />
    </span>
  );
};
