'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type Theme = 'light' | 'dark' | 'auto';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  autoTheme: boolean;
  setAutoTheme: (enabled: boolean) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const AUTO_THEME_KEY = 'montra-theme-auto';
const THEME_STORAGE_KEY = 'montra-theme';
const LEGACY_SESSION_KEY = 'montra-theme-override';

/**
 * Returns 'light' from 06:00–17:59 MMT (Asia/Yangon, UTC+06:30)
 * and 'dark' from 18:00–05:59 MMT.
 */
export function getMmtTheme(date: Date = new Date()): 'light' | 'dark' {
  let hour: number;
  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Yangon',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(date);
    hour = Number.parseInt(formatted, 10);
    if (!Number.isFinite(hour)) {
      throw new Error('Invalid MMT hour');
    }
  } catch {
    // Fallback: UTC + 6h30m (390 minutes)
    const totalMinutes = (date.getUTCHours() * 60 + date.getUTCMinutes() + 390) % 1440;
    hour = Math.floor(totalMinutes / 60);
  }
  return hour >= 6 && hour < 18 ? 'light' : 'dark';
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoTheme, setAutoThemeState] = useState<boolean>(true);
  const [manualTheme, setManualTheme] = useState<'light' | 'dark'>('light');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      // Remove legacy temporary session override key
      sessionStorage.removeItem(LEGACY_SESSION_KEY);
      const savedAuto = localStorage.getItem(AUTO_THEME_KEY);
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const isAuto = savedAuto === null ? true : savedAuto === 'true';

      setAutoThemeState(isAuto);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setManualTheme(savedTheme);
      } else {
        setManualTheme(getMmtTheme());
      }
    } catch {
      setAutoThemeState(true);
      setManualTheme(getMmtTheme());
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const applyTheme = () => {
      const nextResolved: 'light' | 'dark' = autoTheme ? getMmtTheme() : manualTheme;
      const root = document.documentElement;
      if (nextResolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      setResolvedTheme(nextResolved);
    };

    applyTheme();

    try {
      localStorage.setItem(AUTO_THEME_KEY, String(autoTheme));
      if (!autoTheme) {
        localStorage.setItem(THEME_STORAGE_KEY, manualTheme);
      }
    } catch {
      // ignore storage errors
    }

    if (!autoTheme) return;

    // Re-check every minute so open tabs smoothly switch at 6:00 AM / 6:00 PM MMT
    const timer = window.setInterval(applyTheme, 60_000);
    return () => window.clearInterval(timer);
  }, [autoTheme, manualTheme, mounted]);

  const setAutoTheme = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        setAutoThemeState(true);
      } else {
        setManualTheme(resolvedTheme);
        setAutoThemeState(false);
      }
    },
    [resolvedTheme]
  );

  const setTheme = useCallback((newTheme: Theme) => {
    if (newTheme === 'auto') {
      setAutoThemeState(true);
    } else {
      setManualTheme(newTheme);
      setAutoThemeState(false);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next: 'light' | 'dark' = resolvedTheme === 'dark' ? 'light' : 'dark';
    setManualTheme(next);
    setAutoThemeState(false);
  }, [resolvedTheme]);

  const theme: Theme = autoTheme ? 'auto' : manualTheme;

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, autoTheme, setAutoTheme, setTheme, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
