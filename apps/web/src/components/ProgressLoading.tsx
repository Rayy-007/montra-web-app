'use client';

import React, { useState, useEffect } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';

interface ProgressLoadingProps {
  message?: string;
  theme?: 'sky' | 'emerald' | 'indigo' | 'rose' | 'amber' | 'teal';
  compact?: boolean;
}

export const ProgressLoading: React.FC<ProgressLoadingProps> = ({
  message = 'Loading data...',
  theme = 'sky',
  compact = false,
}) => {
  const [progress, setProgress] = useState(15);

  useEffect(() => {
    // Smooth realistic progress animation
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 40) return prev + Math.floor(Math.random() * 8) + 4;
        if (prev < 75) return prev + Math.floor(Math.random() * 5) + 2;
        if (prev < 92) return prev + Math.floor(Math.random() * 2) + 1;
        return prev;
      });
    }, 180);

    return () => clearInterval(interval);
  }, []);

  const navyTheme = {
    bar: 'bg-[#080E49] dark:bg-[#3B49DF]',
    badge: 'bg-[#F3F4FF] dark:bg-[#141936] text-[#080E49] dark:text-[#8D9AFA] border-[#E7E9F2] dark:border-[#1C2242]',
    icon: 'text-[#080E49] dark:text-[#8D9AFA]',
    track: 'bg-[#ECEEF6] dark:bg-[#1C2242]',
  };

  const themeStyles = {
    sky: navyTheme,
    emerald: navyTheme,
    indigo: navyTheme,
    rose: {
      bar: 'bg-[#BE123C] dark:bg-rose-500',
      badge: 'bg-rose-50 dark:bg-rose-950/60 text-[#BE123C] dark:text-rose-400 border-rose-200 dark:border-rose-800',
      icon: 'text-[#BE123C] dark:text-rose-400',
      track: 'bg-rose-100/60 dark:bg-rose-950/40',
    },
    amber: {
      bar: 'bg-[#B45309] dark:bg-amber-500',
      badge: 'bg-amber-50 dark:bg-amber-950/60 text-[#B45309] dark:text-amber-400 border-amber-200 dark:border-amber-800',
      icon: 'text-[#B45309] dark:text-amber-400',
      track: 'bg-amber-100/60 dark:bg-amber-950/40',
    },
    teal: {
      bar: 'bg-[#0F766E] dark:bg-teal-500',
      badge: 'bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 border-teal-200 dark:border-teal-800',
      icon: 'text-[#0F766E] dark:text-teal-400',
      track: 'bg-teal-100/60 dark:bg-teal-950/40',
    },
  }[theme];

  return (
    <div
      className={`w-full flex flex-col items-center justify-center ${
        compact ? 'py-6 px-4' : 'py-14 px-6'
      } animate-fade-in`}
    >
      <div className="w-full max-w-sm space-y-3.5 bg-white dark:bg-[#0B0F26] rounded-2xl p-5 border border-[#E7E9F2] dark:border-[#1C2242] text-center">
        {/* Header Icon & Message */}
        <div className="flex items-center justify-center space-x-2">
          <Loader2 className={`w-4 h-4 animate-spin ${themeStyles.icon}`} />
          <span className="text-xs sm:text-sm font-semibold text-[#080E49] dark:text-slate-200">
            {message}
          </span>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${themeStyles.badge}`}
          >
            {Math.min(progress, 99)}%
          </span>
        </div>

        {/* Progress Bar Track */}
        <div className={`w-full h-2 rounded-full overflow-hidden ${themeStyles.track}`}>
          <div
            className={`h-full rounded-full ${themeStyles.bar} transition-all duration-300 ease-out`}
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Subtle subtext */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium px-1">
          <span>Connecting</span>
          <span>Syncing Cloud</span>
        </div>
      </div>
    </div>
  );
};
