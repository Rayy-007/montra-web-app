'use client';

import React from 'react';
import { normalizeLegacyColor } from '../lib/colorPalette';
import {
  Heart,
  GraduationCap,
  Zap,
  Fuel,
  Moon,
  Users,
  HeartHandshake,
  Smile,
  User,
  Coffee,
  MoreHorizontal,
  BookOpen,
  PiggyBank,
  TrendingUp,
  Sparkles,
  Smartphone,
  Briefcase,
  Video,
  Coins,
  Tag,
  Home,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Utensils,
  Car,
  Dumbbell,
  Gift,
  Stethoscope,
  Gamepad2,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Heart,
  GraduationCap,
  Zap,
  Fuel,
  Moon,
  Users,
  HeartHandshake,
  Smile,
  User,
  Coffee,
  MoreHorizontal,
  BookOpen,
  PiggyBank,
  TrendingUp,
  Sparkles,
  Smartphone,
  Briefcase,
  Video,
  Coins,
  Tag,
  Home,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Utensils,
  Car,
  Dumbbell,
  Gift,
  Stethoscope,
  Gamepad2,
};

export const CATEGORY_ICON_PRESETS = [
  { id: 'Tag', label: 'General' },
  { id: 'Utensils', label: 'Food' },
  { id: 'Coffee', label: 'Snacks' },
  { id: 'ShoppingBag', label: 'Shopping' },
  { id: 'Home', label: 'Home' },
  { id: 'Car', label: 'Transport' },
  { id: 'Fuel', label: 'Fuel' },
  { id: 'Plane', label: 'Travel' },
  { id: 'BookOpen', label: 'Education' },
  { id: 'GraduationCap', label: 'School' },
  { id: 'Heart', label: 'Family' },
  { id: 'Users', label: 'Friends' },
  { id: 'Zap', label: 'Bills' },
  { id: 'Smartphone', label: 'Phone / Pay' },
  { id: 'Stethoscope', label: 'Health' },
  { id: 'Dumbbell', label: 'Gym' },
  { id: 'Gift', label: 'Gift' },
  { id: 'Gamepad2', label: 'Fun' },
  { id: 'ShieldCheck', label: 'Safety' },
  { id: 'Sparkles', label: 'Special' },
];

export function CategoryIcon({
  icon,
  color,
  className = 'w-3.5 h-3.5',
  solid = false,
}: {
  icon?: string | null;
  color?: string | null;
  className?: string;
  solid?: boolean;
}) {
  const IconComp = (icon && ICON_MAP[icon]) || Tag;
  return (
    <IconComp
      className={className}
      style={
        color
          ? solid
            ? { color, fill: color, fillOpacity: 0.24, strokeWidth: 2.15 }
            : { color }
          : undefined
      }
    />
  );
}

export function CategoryBadge({
  name,
  icon,
  color,
  size = 'sm',
}: {
  name: string;
  icon?: string | null;
  color?: string | null;
  size?: 'xs' | 'sm';
}) {
  const hex = normalizeLegacyColor(color, '#080E49');
  const isXs = size === 'xs';
  return (
    <span
      className={`inline-flex items-center font-semibold text-[#080E49] dark:text-slate-100 ${
        isXs ? 'space-x-1.5 text-[11px]' : 'space-x-2.5 text-sm'
      }`}
    >
      <span
        className={`inline-flex items-center justify-center flex-shrink-0 ${
          isXs ? 'w-5 h-5 rounded-md' : 'w-7 h-7 rounded-lg'
        }`}
        style={{ backgroundColor: `${hex}1A` }}
      >
        <CategoryIcon
          icon={icon}
          color={hex}
          solid
          className={isXs ? 'w-3 h-3' : 'w-3.5 h-3.5'}
        />
      </span>
      <span>{name}</span>
    </span>
  );
}
