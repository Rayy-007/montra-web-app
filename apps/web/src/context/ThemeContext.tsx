'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark' | 'auto';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const SESSION_OVERRIDE_KEY = 'montra-theme-override';
const LEGACY_STORAGE_KEY = 'montra-theme';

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
  const [theme, setThemeState] = useState<Theme>('auto');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      // Clear legacy permanent override so MMT auto-detection works on each new visit
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      const sessionOverride = sessionStorage.getItem(SESSION_OVERRIDE_KEY);
      if (sessionOverride === 'light' || sessionOverride === 'dark') {
        setThemeState(sessionOverride);
      } else {
        setThemeState('auto');
      }
    } catch {
      setThemeState('auto');
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const applyTheme = () => {
      const nextResolved: 'light' | 'dark' =
        theme === 'auto' ? getMmtTheme() : theme;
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
      if (theme === 'light' || theme === 'dark') {
        sessionStorage.setItem(SESSION_OVERRIDE_KEY, theme);
      } else {
        sessionStorage.removeItem(SESSION_OVERRIDE_KEY);
      }
    } catch {
      // ignore storage errors
    }

    if (theme !== 'auto') return;

    // Re-check every minute so open tabs smoothly switch at 6:00 AM / 6:00 PM MMT
    const timer = window.setInterval(applyTheme, 60_000);
    return () => window.clearInterval(timer);
  }, [theme, mounted]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const toggleTheme = () => {
    setThemeState(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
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
