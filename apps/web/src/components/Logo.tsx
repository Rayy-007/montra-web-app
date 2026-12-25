'use client';

import React from 'react';
import Link from 'next/link';

interface LogoProps {
  size?: number;
  className?: string;
  withText?: boolean;
  textClassName?: string;
  href?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 34,
  className = '',
  withText = false,
  textClassName = '',
  href,
}) => {
  const reactId = React.useId();
  const gradId = `montraStemGrad-${reactId.replace(/:/g, '')}`;

  const logoIcon = (
    <div
      style={{ width: size, height: size }}
      className={`relative flex-shrink-0 rounded-full overflow-hidden transition-transform duration-200 hover:scale-105 ${className}`}
    >
      <svg
        viewBox="0 0 128 128"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8A96FF" />
            <stop offset="100%" stopColor="#4654DF" />
          </linearGradient>
        </defs>

        {/* Circular Deep Navy Emblem */}
        <circle cx="64" cy="64" r="61" fill="#080E49" />
        <circle
          cx="64"
          cy="64"
          r="59.5"
          fill="none"
          stroke="#5B6CF9"
          strokeOpacity="0.26"
          strokeWidth="2.5"
        />

        {/* Minimal 3-Pillar Geometric Pulse / Balance Mark (Distinct from Gmail) */}
        <rect x="30" y="56" width="16" height="34" rx="8" fill="#FFFFFF" fillOpacity="0.96" />
        <rect x="56" y="34" width="16" height="56" rx="8" fill={`url(#${gradId})`} />
        <rect x="82" y="46" width="16" height="44" rx="8" fill="#FFFFFF" fillOpacity="0.96" />
      </svg>
    </div>
  );

  const content = (
    <div className="flex items-center space-x-2.5 min-w-0">
      {logoIcon}
      {withText && (
        <span
          className={`font-extrabold tracking-tight text-[#080E49] dark:text-white truncate ${
            textClassName || 'text-lg'
          }`}
        >
          Montra
        </span>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center min-w-0">
        {content}
      </Link>
    );
  }

  return content;
};
