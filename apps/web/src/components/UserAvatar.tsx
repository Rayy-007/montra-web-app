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
    case 'cap-kid':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="36" r="24" fill="#FFFFFF" opacity="0.1" />
          {/* Yellow tee */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#FBBF24" />
          <path d="M26 47 L32 52 L38 47" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Neck & Ears */}
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#FCD5B5" />
          <circle cx="19" cy="33" r="3.5" fill="#F7C29B" />
          <circle cx="45" cy="33" r="3.5" fill="#F7C29B" />
          {/* Face */}
          <circle cx="32" cy="32" r="13" fill="#FDE1C8" />
          {/* Cozy messy bangs */}
          <path d="M19 29 C20 20 44 20 45 29 C41 25 36 27 32 24 C28 27 23 25 19 29 Z" fill="#2A1D1B" />
          {/* Backwards Amber Cap */}
          <path d="M19 26 C20 14 44 14 45 26 Z" fill="#FBBF24" />
          <path d="M36 22 L52 24 C53 26 51 28 48 27.5 L35 26 Z" fill="#F59E0B" />
          <circle cx="32" cy="16" r="2" fill="#FEF3C7" />
          {/* Cheeks, Eyes, Smile */}
          <circle cx="24" cy="35" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="40" cy="35" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="26.5" cy="32" r="1.8" fill="#1E1B4B" />
          <circle cx="37.5" cy="32" r="1.8" fill="#1E1B4B" />
          <circle cx="27.2" cy="31.3" r="0.6" fill="#FFFFFF" />
          <circle cx="38.2" cy="31.3" r="0.6" fill="#FFFFFF" />
          <path d="M29 37.5 Q32 40 35 37.5" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'glasses-scholar':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="48" cy="16" r="14" fill="#3B49DF" opacity="0.28" />
          {/* Navy-Indigo Sweater & Collar */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#3B49DF" />
          <path d="M25 46 L32 54 L39 46 Z" fill="#FFFFFF" />
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#F7C9A6" />
          {/* Hair Back */}
          <circle cx="32" cy="27" r="15" fill="#1E1B4B" />
          {/* Ears & Face */}
          <circle cx="19" cy="33" r="3.2" fill="#F2B88E" />
          <circle cx="45" cy="33" r="3.2" fill="#F2B88E" />
          <circle cx="32" cy="32" r="12.5" fill="#FCE0C6" />
          {/* Side-parted hair */}
          <path d="M19 30 C19 18 45 17 45 30 C41 24 33 22 25 25 C22 26 20 28 19 30 Z" fill="#1E1B4B" />
          {/* Round Glasses */}
          <circle cx="26.5" cy="32.5" r="4.6" fill="#FFFFFF" fillOpacity="0.25" stroke="#0F172A" strokeWidth="1.7" />
          <circle cx="37.5" cy="32.5" r="4.6" fill="#FFFFFF" fillOpacity="0.25" stroke="#0F172A" strokeWidth="1.7" />
          <line x1="31.1" y1="32.5" x2="32.9" y2="32.5" stroke="#0F172A" strokeWidth="1.7" />
          {/* Eyes & Smile */}
          <circle cx="26.5" cy="32.5" r="1.5" fill="#0F172A" />
          <circle cx="37.5" cy="32.5" r="1.5" fill="#0F172A" />
          <path d="M29 38.5 Q32 40.8 35 38.5" fill="none" stroke="#9A3412" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case 'mint-hoodie':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="16" cy="18" r="12" fill="#5EEAD4" opacity="0.18" />
          {/* Cat-ear hoodie outer */}
          <polygon points="18,22 21,11 29,18" fill="#14B8A6" />
          <polygon points="46,22 43,11 35,18" fill="#14B8A6" />
          <polygon points="20,20 22,13.5 27,18" fill="#99F6E4" />
          <polygon points="44,20 42,13.5 37,18" fill="#99F6E4" />
          <path d="M13 64 C14 48 22 44 32 44 C42 44 50 48 51 64 Z" fill="#14B8A6" />
          <circle cx="32" cy="31" r="15.5" fill="#14B8A6" />
          {/* Hoodie drawstring */}
          <line x1="27" y1="47" x2="27" y2="57" stroke="#CCFBF1" strokeWidth="2" strokeLinecap="round" />
          <line x1="37" y1="47" x2="37" y2="57" stroke="#CCFBF1" strokeWidth="2" strokeLinecap="round" />
          {/* Face inside hood */}
          <circle cx="32" cy="32.5" r="11.5" fill="#FFE4CE" />
          <path d="M21 29 C23 22 41 22 43 29 C38 26 26 26 21 29 Z" fill="#312E81" />
          {/* Happy eyes & cheeks */}
          <path d="M24.5 32.5 Q26.5 30.5 28.5 32.5" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <path d="M35.5 32.5 Q37.5 30.5 39.5 32.5" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="35.5" r="2" fill="#FB7185" opacity="0.45" />
          <circle cx="40" cy="35.5" r="2" fill="#FB7185" opacity="0.45" />
          <path d="M29 37.5 Q32 40.2 35 37.5" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'headphone-beat':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="32" r="23" fill="#22D3EE" opacity="0.14" />
          {/* Dark Navy Jacket */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#0F172A" />
          <path d="M27 46 L32 54 L37 46 Z" fill="#38BDF8" />
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#E8B896" />
          {/* Headphone Band */}
          <path d="M16 33 C16 17 48 17 48 33" fill="none" stroke="#E0F2FE" strokeWidth="4" strokeLinecap="round" />
          {/* Face */}
          <circle cx="32" cy="32" r="12.5" fill="#F6CAA8" />
          {/* Spiky dark hair */}
          <path d="M19 29 C19 19 45 19 45 29 L41 25 L36 27 L32 22 L27 27 L23 24 Z" fill="#0F172A" />
          {/* Headphone Earcups */}
          <rect x="14.5" y="27" width="5.5" height="12" rx="2.75" fill="#38BDF8" />
          <rect x="44" y="27" width="5.5" height="12" rx="2.75" fill="#38BDF8" />
          {/* Cool Shades / Eyes */}
          <rect x="23" y="30" width="7.5" height="4.5" rx="2" fill="#0F172A" />
          <rect x="33.5" y="30" width="7.5" height="4.5" rx="2" fill="#0F172A" />
          <line x1="30.5" y1="31.8" x2="33.5" y2="31.8" stroke="#0F172A" strokeWidth="1.5" />
          <path d="M29 38.5 Q33 40.5 36 37.8" fill="none" stroke="#7C2D12" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'beret-artist':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="48" cy="48" r="16" fill="#F472B6" opacity="0.2" />
          {/* Cream Turtleneck */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#FCE7F3" />
          <rect x="26" y="42" width="12" height="6" rx="3" fill="#FBCFE8" />
          {/* Hair Back */}
          <circle cx="32" cy="34" r="15" fill="#3F1D2B" />
          {/* Face */}
          <circle cx="32" cy="33" r="12" fill="#FFE0C8" />
          {/* Beret Hat */}
          <path d="M17 26 C18 15 43 13 48 23 C42 25 24 26 17 26 Z" fill="#F43F5E" />
          <path d="M31 15 L33 12" stroke="#F43F5E" strokeWidth="2.5" strokeLinecap="round" />
          {/* Bangs */}
          <path d="M20 30 C23 24 39 24 43 30 C37 27 26 27 20 30 Z" fill="#3F1D2B" />
          {/* Eyes & Warm Blush */}
          <circle cx="27" cy="33" r="1.7" fill="#1E1B4B" />
          <circle cx="37" cy="33" r="1.7" fill="#1E1B4B" />
          <circle cx="27.6" cy="32.3" r="0.55" fill="#FFFFFF" />
          <circle cx="37.6" cy="32.3" r="0.55" fill="#FFFFFF" />
          <circle cx="24" cy="36" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="40" cy="36" r="2.2" fill="#FB7185" opacity="0.45" />
          <path d="M29.5 38.5 Q32 40.8 34.5 38.5" fill="none" stroke="#9D174D" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );

    case 'sunny-bob':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="18" cy="16" r="14" fill="#FDE68A" opacity="0.2" />
          {/* Warm Coral Top */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#FEF3C7" />
          <path d="M25 46 Q32 52 39 46" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#F9C9A2" />
          {/* Golden-Brown Bob Hair */}
          <path d="M17 36 C17 18 47 18 47 36 L47 43 C44 45 41 42 41 37 L23 37 C23 42 20 45 17 43 Z" fill="#451A03" />
          {/* Face */}
          <circle cx="32" cy="32.5" r="11.5" fill="#FDE0C2" />
          <path d="M20.5 29 C23 22 41 22 43.5 29 C38 25 31 24 20.5 29 Z" fill="#451A03" />
          {/* Wink + Bright Eye */}
          <circle cx="27" cy="32.5" r="1.7" fill="#1E293B" />
          <circle cx="27.6" cy="31.8" r="0.55" fill="#FFFFFF" />
          <path d="M35 32.5 Q37.5 30.5 40 32.5" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="35.5" r="2.2" fill="#FB7185" opacity="0.4" />
          <circle cx="40" cy="35.5" r="2.2" fill="#FB7185" opacity="0.4" />
          <path d="M28.5 37.5 Q32 41.5 35.5 37.5 Z" fill="#BE123C" />
        </svg>
      );

    case 'astro-explorer':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          {/* Tiny stars */}
          <circle cx="13" cy="15" r="1.3" fill="#EDE9FE" opacity="0.85" />
          <circle cx="51" cy="18" r="1.6" fill="#EDE9FE" opacity="0.85" />
          <circle cx="15" cy="45" r="1.1" fill="#C4B5FD" opacity="0.8" />
          {/* Space Suit Shoulders */}
          <path d="M12 64 C14 49 23 46 32 46 C41 46 50 49 52 64 Z" fill="#F8FAFC" />
          <rect x="26" y="51" width="12" height="7" rx="3" fill="#3B49DF" />
          <circle cx="29" cy="54.5" r="1.3" fill="#5EEAD4" />
          <circle cx="35" cy="54.5" r="1.3" fill="#FBBF24" />
          {/* Helmet Outer */}
          <circle cx="32" cy="31" r="17.5" fill="#F8FAFC" />
          <circle cx="32" cy="31" r="17.5" fill="none" stroke="#C4B5FD" strokeWidth="2" />
          {/* Visor */}
          <rect x="19" y="21" width="26" height="19" rx="9.5" fill="#080E49" />
          {/* Cute Visor Face */}
          <circle cx="26.5" cy="30.5" r="2" fill="#5EEAD4" />
          <circle cx="37.5" cy="30.5" r="2" fill="#5EEAD4" />
          <path d="M29 34.5 Q32 37 35 34.5" fill="none" stroke="#5EEAD4" strokeWidth="1.8" strokeLinecap="round" />
          {/* Visor Glare */}
          <path d="M23 24.5 Q27 22.5 31 23.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
        </svg>
      );

    case 'panda-cozy':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="34" r="23" fill="#CBD5E1" opacity="0.16" />
          {/* Cozy Mint Scarf & Shoulders */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#1E293B" />
          <rect x="20" y="44" width="24" height="7" rx="3.5" fill="#2DD4BF" />
          <path d="M36 49 L41 59 L35 59 L33 49 Z" fill="#14B8A6" />
          {/* Round Panda Ears */}
          <circle cx="19" cy="21" r="6" fill="#0F172A" />
          <circle cx="45" cy="21" r="6" fill="#0F172A" />
          <circle cx="19" cy="21" r="2.6" fill="#334155" />
          <circle cx="45" cy="21" r="2.6" fill="#334155" />
          {/* Fluffy White Head */}
          <ellipse cx="32" cy="33" rx="15" ry="13.5" fill="#F8FAFC" />
          {/* Dark Eye Patches */}
          <ellipse cx="25.5" cy="32" rx="4.4" ry="5.1" transform="rotate(-14 25.5 32)" fill="#0F172A" />
          <ellipse cx="38.5" cy="32" rx="4.4" ry="5.1" transform="rotate(14 38.5 32)" fill="#0F172A" />
          {/* Sparkly Eyes */}
          <circle cx="26" cy="31.5" r="1.7" fill="#FFFFFF" />
          <circle cx="38" cy="31.5" r="1.7" fill="#FFFFFF" />
          <circle cx="26.6" cy="31" r="0.6" fill="#0F172A" />
          <circle cx="38.6" cy="31" r="0.6" fill="#0F172A" />
          {/* Rosy Cheeks, Nose & Smile */}
          <circle cx="20.5" cy="36.5" r="2.3" fill="#FB7185" opacity="0.45" />
          <circle cx="43.5" cy="36.5" r="2.3" fill="#FB7185" opacity="0.45" />
          <ellipse cx="32" cy="36.2" rx="2.4" ry="1.6" fill="#0F172A" />
          <path d="M29 39.2 Q32 41.6 35 39.2" fill="none" stroke="#0F172A" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'chef-toque':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="48" cy="18" r="15" fill="#FB7185" opacity="0.2" />
          {/* White Chef Jacket & Neckerchief */}
          <path d="M13 64 C15 50 23 46 32 46 C41 46 49 50 51 64 Z" fill="#F8FAFC" />
          <path d="M25 46 L32 54 L39 46 Z" fill="#F59E0B" />
          <circle cx="32" cy="54" r="2.2" fill="#D97706" />
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#F6CAA8" />
          {/* Ears & Face */}
          <circle cx="20" cy="34" r="3.2" fill="#F1B78E" />
          <circle cx="44" cy="34" r="3.2" fill="#F1B78E" />
          <circle cx="32" cy="34" r="12" fill="#FDE0C6" />
          {/* Fluffy White Chef Toque Hat */}
          <circle cx="24" cy="17" r="6.5" fill="#FFFFFF" />
          <circle cx="32" cy="14" r="7.5" fill="#FFFFFF" />
          <circle cx="40" cy="17" r="6.5" fill="#FFFFFF" />
          <rect x="19" y="18" width="26" height="8.5" rx="2.5" fill="#FFFFFF" />
          <rect x="19" y="23.5" width="26" height="2.8" rx="1.2" fill="#E2E8F0" />
          <line x1="27" y1="15" x2="27" y2="21.5" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="37" y1="15" x2="37" y2="21.5" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
          {/* Eyes, Cheeks & Happy Smile */}
          <circle cx="27" cy="33.5" r="1.8" fill="#1E1B4B" />
          <circle cx="37" cy="33.5" r="1.8" fill="#1E1B4B" />
          <circle cx="27.6" cy="32.8" r="0.6" fill="#FFFFFF" />
          <circle cx="37.6" cy="32.8" r="0.6" fill="#FFFFFF" />
          <circle cx="24" cy="36.8" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="40" cy="36.8" r="2.2" fill="#FB7185" opacity="0.45" />
          <path d="M28.5 38.5 Q32 42 35.5 38.5" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'frog-hat':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="16" cy="48" r="16" fill="#34D399" opacity="0.18" />
          {/* Cozy Cream Tee */}
          <path d="M14 64 C16 50 24 46 32 46 C40 46 48 50 50 64 Z" fill="#ECFDF5" />
          <path d="M26 46 Q32 52 38 46" fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="28" y="40" width="8" height="8" rx="4" fill="#F9CAA4" />
          {/* Face */}
          <circle cx="32" cy="34" r="12" fill="#FDE1C8" />
          {/* Cute Dark Hair Framing Sides */}
          <path d="M20 34 C19 26 24 26 25 32 Z" fill="#1E293B" />
          <path d="M44 34 C45 26 40 26 39 32 Z" fill="#1E293B" />
          {/* Frog Hat Top Eyes */}
          <circle cx="22.5" cy="18.5" r="5" fill="#10B981" />
          <circle cx="41.5" cy="18.5" r="5" fill="#10B981" />
          <circle cx="22.5" cy="18" r="2.7" fill="#FFFFFF" />
          <circle cx="41.5" cy="18" r="2.7" fill="#FFFFFF" />
          <circle cx="22.8" cy="18" r="1.4" fill="#0F172A" />
          <circle cx="41.2" cy="18" r="1.4" fill="#0F172A" />
          {/* Frog Bucket Hat Dome & Brim */}
          <path d="M18 28 C18 16 46 16 46 28 Z" fill="#10B981" />
          <path d="M15 28 Q32 23 49 28 Q49 32 45 31.5 Q32 28.5 19 31.5 Q15 32 15 28 Z" fill="#34D399" />
          {/* Happy Eyes, Blush & Grin */}
          <path d="M24.5 34.5 Q26.8 32.5 29 34.5" fill="none" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M35 34.5 Q37.2 32.5 39.5 34.5" fill="none" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="24" cy="37.5" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="40" cy="37.5" r="2.2" fill="#FB7185" opacity="0.45" />
          <path d="M29 39.2 Q32 41.8 35 39.2" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'shiba-buddy':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect width="64" height="64" fill={def.bg} />
          <circle cx="32" cy="34" r="22" fill="#8D9AFA" opacity="0.16" />
          {/* Cozy Scarf / Collar */}
          <path d="M15 64 C17 51 24 47 32 47 C40 47 47 51 49 64 Z" fill="#0F766E" />
          <rect x="24" y="45" width="16" height="6" rx="3" fill="#5EEAD4" />
          {/* Perked Ears */}
          <polygon points="17,28 19,12 29,21" fill="#EA8C2A" />
          <polygon points="47,28 45,12 35,21" fill="#EA8C2A" />
          <polygon points="19.5,25 20.5,15.5 26.5,21" fill="#FEF3C7" />
          <polygon points="44.5,25 43.5,15.5 37.5,21" fill="#FEF3C7" />
          {/* Shiba Head */}
          <ellipse cx="32" cy="33" rx="15" ry="13.5" fill="#F59E0B" />
          {/* Cream Cheeks & Snout */}
          <path d="M18 35 C18 43 24 46.5 32 46.5 C40 46.5 46 43 46 35 C42 35 38 32 32 32 C26 32 22 35 18 35 Z" fill="#FEF3C7" />
          {/* Eyebrow Dots */}
          <ellipse cx="26" cy="27" rx="2" ry="1.2" fill="#FEF3C7" />
          <ellipse cx="38" cy="27" rx="2" ry="1.2" fill="#FEF3C7" />
          {/* Eyes, Nose, Happy Mouth */}
          <circle cx="26" cy="31.5" r="2" fill="#0F172A" />
          <circle cx="38" cy="31.5" r="2" fill="#0F172A" />
          <circle cx="26.6" cy="30.8" r="0.65" fill="#FFFFFF" />
          <circle cx="38.6" cy="30.8" r="0.65" fill="#FFFFFF" />
          <circle cx="22.5" cy="36" r="2.2" fill="#FB7185" opacity="0.45" />
          <circle cx="41.5" cy="36" r="2.2" fill="#FB7185" opacity="0.45" />
          <ellipse cx="32" cy="35" rx="2.3" ry="1.7" fill="#0F172A" />
          <path d="M29 38.5 Q32 40.5 35 38.5" fill="none" stroke="#78350F" strokeWidth="1.6" strokeLinecap="round" />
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
