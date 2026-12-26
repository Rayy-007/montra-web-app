'use client';

import React from 'react';

interface SkyCloudBackdropProps {
  className?: string;
}

const CloudTrack: React.FC<{
  src: string;
  animationClass: string;
  imgClassName?: string;
}> = ({ src, animationClass, imgClassName = '' }) => (
  <div className={`flex h-full w-[400%] ${animationClass}`}>
    {[false, true, false, true].map((flipped, idx) => (
      <div
        key={idx}
        className="w-[calc(25%+1px)] -mr-px h-full flex-shrink-0 bg-cover bg-top bg-no-repeat"
        style={{
          backgroundImage: `url('${src}')`,
          transform: flipped ? 'scaleX(-1)' : undefined,
        }}
        aria-hidden="true"
      >
        <span className={`sr-only ${imgClassName}`} />
      </div>
    ))}
  </div>
);

/**
 * Full-width ambient sky-cloud backdrop mounted in AppShell.
 * Uses real photographic seamless-mirrored cloud bands that drift slowly
 * across the sky and melt smoothly into the page canvas below.
 */
export const SkyCloudBackdrop: React.FC<SkyCloudBackdropProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-x-0 top-0 h-[360px] sm:h-[420px] md:h-[480px] overflow-hidden z-0 ${className}`}
    >
      {/* Light mode blue-sky cumulus clouds */}
      <div className="block dark:hidden absolute inset-0 opacity-90">
        <CloudTrack src="/images/sky-clouds-light.jpg" animationClass="animate-cloud-drift" />
      </div>

      {/* Dark mode midnight-indigo cumulus clouds */}
      <div className="hidden dark:block absolute inset-0 opacity-85">
        <CloudTrack src="/images/sky-clouds-dark.jpg" animationClass="animate-cloud-drift-slow" />
      </div>

      {/* Seamless vertical fade into the Montra canvas */}
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-[#F6F7FB]/70 to-[#F6F7FB] md:via-white/70 md:to-white dark:via-[#050714]/75 dark:to-[#050714]" />
    </div>
  );
};

/**
 * Subtle drifting cloud texture overlay for inside hero cards
 * (Mobile Hero Balance card & Desktop Deep Navy Total Balance card).
 */
export const SkyCloudCardOverlay: React.FC<{ variant: 'light' | 'navy' }> = ({ variant }) => {
  if (variant === 'navy') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        {/* Subtle white drifting cumulus veil over Deep Navy surface */}
        <div className="absolute inset-0 opacity-35 mix-blend-screen">
          <CloudTrack
            src="/images/sky-clouds-dark.jpg"
            animationClass="animate-cloud-drift-card"
          />
        </div>
        {/* Gentle bottom-left/top-right vignette for crisp white balance readability */}
        <div className="absolute inset-0 bg-gradient-to-tr from-[#080E49]/75 via-[#080E49]/30 to-[#3B49DF]/15" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      <div className="block dark:hidden absolute inset-0 opacity-50">
        <CloudTrack
          src="/images/sky-clouds-light.jpg"
          animationClass="animate-cloud-drift-card"
        />
      </div>
      <div className="hidden dark:block absolute inset-0 opacity-40">
        <CloudTrack
          src="/images/sky-clouds-dark.jpg"
          animationClass="animate-cloud-drift-card"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-white/35 via-white/75 to-white/95 dark:from-[#0B0F26]/25 dark:via-[#0B0F26]/70 dark:to-[#0B0F26]/95" />
    </div>
  );
};
