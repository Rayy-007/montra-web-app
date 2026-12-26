'use client';

import React, { useState, useEffect } from 'react';
import { PRESET_AVATARS, parsePresetAvatarId } from '../lib/avatars';

interface UserAvatarProps {
  name?: string | null;
  image?: string | null;
  size?: number;
  className?: string;
}

export const PresetAvatarSvg: React.FC<{ avatarId: string; className?: string }> = ({
  avatarId,
  className = 'w-full h-full',
}) => {
  const def = PRESET_AVATARS.find((p) => p.id === avatarId) || PRESET_AVATARS[0];

  switch (def.id) {
    case 'navy-orbit':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="32" r="18" fill="none" stroke={def.accent} strokeWidth="3" opacity="0.65" />
          <circle cx="32" cy="32" r="8" fill={def.secondary} />
          <circle cx="46" cy="20" r="4.5" fill={def.accent} />
        </svg>
      );
    case 'indigo-peak':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <polygon points="10,48 28,20 44,48" fill={def.secondary} opacity="0.95" />
          <polygon points="28,48 42,26 56,48" fill={def.accent} opacity="0.85" />
          <circle cx="46" cy="17" r="4.5" fill="#FFFFFF" opacity="0.9" />
        </svg>
      );
    case 'teal-wave':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <path d="M0 38 Q16 24 32 38 T64 38 L64 64 L0 64 Z" fill={def.secondary} opacity="0.65" />
          <path d="M0 46 Q16 34 32 46 T64 46 L64 64 L0 64 Z" fill={def.accent} opacity="0.85" />
          <circle cx="22" cy="21" r="6" fill="#FFFFFF" opacity="0.9" />
        </svg>
      );
    case 'cyan-spark':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <path
            d="M32 12 L37 27 L52 32 L37 37 L32 52 L27 37 L12 32 L27 27 Z"
            fill={def.accent}
          />
          <circle cx="32" cy="32" r="5" fill="#FFFFFF" />
        </svg>
      );
    case 'violet-prism':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <polygon points="32,12 52,32 32,52 12,32" fill={def.secondary} opacity="0.6" />
          <polygon points="32,20 44,32 32,44 20,32" fill={def.accent} />
          <circle cx="32" cy="32" r="4" fill="#FFFFFF" />
        </svg>
      );
    case 'rose-pulse':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="32" r="20" fill={def.secondary} opacity="0.35" />
          <circle cx="32" cy="32" r="13" fill={def.secondary} opacity="0.7" />
          <circle cx="32" cy="32" r="6.5" fill={def.accent} />
        </svg>
      );
    case 'amber-arc':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <path d="M14 44 A18 18 0 0 1 50 44" fill="none" stroke={def.accent} strokeWidth="6" strokeLinecap="round" />
          <path d="M22 44 A10 10 0 0 1 42 44" fill="none" stroke={def.secondary} strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="44" r="4" fill="#FFFFFF" />
        </svg>
      );
    case 'slate-grid':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <rect x="16" y="16" width="13" height="13" rx="4" fill={def.accent} />
          <rect x="35" y="16" width="13" height="13" rx="4" fill={def.secondary} opacity="0.8" />
          <rect x="16" y="35" width="13" height="13" rx="4" fill={def.secondary} opacity="0.8" />
          <rect x="35" y="35" width="13" height="13" rx="4" fill="#FFFFFF" />
        </svg>
      );
    case 'horizon-ring':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="30" r="14" fill={def.accent} opacity="0.9" />
          <rect x="8" y="38" width="48" height="26" fill={def.bg} opacity="0.88" />
          <line x1="14" y1="38" x2="50" y2="38" stroke={def.secondary} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="22" y1="46" x2="42" y2="46" stroke={def.accent} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="24" cy="26" r="10" fill={def.accent} opacity="0.9" />
          <circle cx="40" cy="38" r="10" fill={def.secondary} opacity="0.92" />
          <circle cx="32" cy="32" r="4.5" fill={def.bg} opacity="0.6" />
        </svg>
      );
  }
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  image,
  size = 32,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [image]);

  const initial = name?.trim()?.charAt(0)?.toUpperCase() || 'M';
  const presetId = parsePresetAvatarId(image);
  const fontSize = Math.max(10, Math.round(size * 0.4));

  const wrapperStyle: React.CSSProperties = {
    width: size,
    height: size,
    minWidth: size,
    minHeight: size,
  };

  if (presetId) {
    return (
      <div
        style={wrapperStyle}
        className={`rounded-full overflow-hidden flex-shrink-0 ${className}`}
      >
        <PresetAvatarSvg avatarId={presetId} />
      </div>
    );
  }

  if (image && !imgError) {
    return (
      <div
        style={wrapperStyle}
        className={`rounded-full overflow-hidden bg-[#080E49] dark:bg-[#3B49DF] flex-shrink-0 ${className}`}
      >
        <img
          src={image}
          alt={name || 'User avatar'}
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ ...wrapperStyle, fontSize }}
      className={`rounded-full bg-[#080E49] dark:bg-[#3B49DF] text-white font-bold flex items-center justify-center flex-shrink-0 select-none ${className}`}
    >
      {initial}
    </div>
  );
};
