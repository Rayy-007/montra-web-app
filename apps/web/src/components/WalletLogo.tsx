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
  short: string;
  bg: string;
  accent: string;
  text: string;
}

export const MYANMAR_WALLET_LOGOS: MyanmarWalletLogoPreset[] = [
  { id: 'mm:kpay', label: 'KPay', short: 'KP', bg: '#0066B3', accent: '#FACC15', text: '#FFFFFF' },
  { id: 'mm:kbz', label: 'KBZ Bank', short: 'KBZ', bg: '#004B93', accent: '#60A5FA', text: '#FFFFFF' },
  { id: 'mm:ayapay', label: 'AYA Pay', short: 'aya', bg: '#C8102E', accent: '#FFFFFF', text: '#FFFFFF' },
  { id: 'mm:ayabank', label: 'AYA Bank', short: 'AYA', bg: '#9F1239', accent: '#FDE68A', text: '#FFFFFF' },
  { id: 'mm:cbpay', label: 'CB Pay', short: 'CB', bg: '#005BAC', accent: '#F59E0B', text: '#FFFFFF' },
  { id: 'mm:cbbank', label: 'CB Bank', short: 'CB', bg: '#003F7F', accent: '#FBBF24', text: '#FFFFFF' },
  { id: 'mm:wave', label: 'WavePay', short: 'W', bg: '#FFD200', accent: '#0071BC', text: '#004B93' },
  { id: 'mm:yoma', label: 'Yoma Bank', short: 'YM', bg: '#E31837', accent: '#FFFFFF', text: '#FFFFFF' },
  { id: 'mm:mab', label: 'MAB Bank', short: 'MAB', bg: '#007A4D', accent: '#A7F3D0', text: '#FFFFFF' },
  { id: 'mm:uab', label: 'UAB Bank', short: 'uab', bg: '#008B47', accent: '#FDE047', text: '#FFFFFF' },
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

  // Only skip auto-detect if user explicitly selected a custom non-default Lucide icon?
  // Per user's hybrid preference: auto-detect by name whenever icon isn't an explicit `mm:*` brand.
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

const SIZE_CLASSES: Record<NonNullable<WalletLogoProps['size']>, { box: string; glyph: string; svg: string }> = {
  xs: { box: 'w-5 h-5 rounded-md', glyph: 'w-3 h-3', svg: 'w-5 h-5' },
  sm: { box: 'w-7 h-7 rounded-lg', glyph: 'w-3.5 h-3.5', svg: 'w-7 h-7' },
  md: { box: 'w-9 h-9 rounded-xl', glyph: 'w-4 h-4', svg: 'w-9 h-9' },
  lg: { box: 'w-11 h-11 rounded-xl', glyph: 'w-5 h-5', svg: 'w-11 h-11' },
};

/**
 * Renders a crisp inline SVG Myanmar bank/wallet brand mark when matched (by explicit
 * `Account.icon` or auto-detected from `name`), or falls back cleanly to a Lucide icon.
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
    const isLong = brand.short.length >= 3;
    const fontSize = brand.short.length === 1 ? 20 : isLong ? 11.5 : 14;

    return (
      <span
        className={`inline-flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm ${s.box} ${className}`}
        title={brand.label}
        aria-label={brand.label}
      >
        <svg viewBox="0 0 40 40" className={s.svg} xmlns="http://www.w3.org/2000/svg">
          <rect width="40" height="40" rx="9" fill={brand.bg} />
          {/* Subtle accent mark giving each bank mark distinct craft */}
          {brandId === 'mm:wave' ? (
            <path
              d="M6 26 Q13 18 20 24 T34 20"
              fill="none"
              stroke={brand.accent}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M0 32 L40 24 L40 40 L0 40 Z"
              fill={brand.accent}
              fillOpacity={brandId === 'mm:ayapay' || brandId === 'mm:yoma' ? 0.14 : 0.24}
            />
          )}
          <circle cx="32" cy="8" r="2.6" fill={brand.accent} fillOpacity="0.9" />
          <text
            x="20"
            y={brandId === 'mm:wave' ? 19 : 23}
            textAnchor="middle"
            dominantBaseline="central"
            fill={brand.text}
            fontFamily="Inter, system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize={fontSize}
            letterSpacing={isLong ? '-0.4' : '-0.2'}
          >
            {brand.short}
          </text>
        </svg>
      </span>
    );
  }

  const FallbackIcon = getFallbackLucideIcon(type, icon);
  const resolvedColor = getFallbackColor(type, color);

  return (
    <span
      className={`inline-flex items-center justify-center flex-shrink-0 ${s.box} ${className}`}
      style={{ backgroundColor: `${resolvedColor}14`, color: resolvedColor }}
    >
      <FallbackIcon className={s.glyph} />
    </span>
  );
};
