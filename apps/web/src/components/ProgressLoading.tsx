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

  const skyTheme = {
    bar: 'from-sky-500 to-blue-500',
    badge: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    icon: 'text-sky-600 dark:text-sky-400',
    track: 'bg-sky-100/70 dark:bg-sky-950/40',
  };

  const themeStyles = {
    sky: skyTheme,
    emerald: skyTheme,
    indigo: {
      bar: 'from-indigo-500 to-blue-400',
      badge: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
      icon: 'text-indigo-600 dark:text-indigo-400',
      track: 'bg-indigo-100/60 dark:bg-indigo-950/40',
    },
    rose: {
      bar: 'from-rose-500 to-pink-400',
      badge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800',
      icon: 'text-rose-600 dark:text-rose-400',
      track: 'bg-rose-100/60 dark:bg-rose-950/40',
    },
    amber: {
      bar: 'from-amber-500 to-orange-400',
      badge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800',
      icon: 'text-amber-600 dark:text-amber-400',
      track: 'bg-amber-100/60 dark:bg-amber-950/40',
    },
    teal: {
      bar: 'from-cyan-500 to-sky-500',
      badge: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
      icon: 'text-cyan-600 dark:text-cyan-400',
      track: 'bg-cyan-100/60 dark:bg-cyan-950/40',
    },
  }[theme];

  return (
    <div
      className={`w-full flex flex-col items-center justify-center ${
        compact ? 'py-6 px-4' : 'py-14 px-6'
      } animate-fade-in`}
    >
      <div className="w-full max-w-sm space-y-3.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm text-center">
        {/* Header Icon & Message */}
        <div className="flex items-center justify-center space-x-2">
          <Loader2 className={`w-4 h-4 animate-spin ${themeStyles.icon}`} />
          <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
            {message}
          </span>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${themeStyles.badge}`}
          >
            {Math.min(progress, 99)}%
          </span>
        </div>

        {/* Progress Bar Track */}
        <div className={`w-full h-2.5 rounded-full overflow-hidden ${themeStyles.track}`}>
          <div
            className={`h-full rounded-full bg-gradient-to-r ${themeStyles.bar} transition-all duration-300 ease-out shadow-sm`}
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
