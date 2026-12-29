'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  currency: string;
  image?: string | null;
  googleImage?: string | null;
  role?: 'USER' | 'ADMIN';
  emailVerified?: boolean;
  hasPassword?: boolean;
  createdAt?: string;
}

export interface SendOtpResponse {
  success: boolean;
  message: string;
  sandboxNotice?: string;
  devOtpCode?: string;
  inAppOtpMode?: boolean;
  inAppOtpCode?: string;
}

export interface SessionIssue {
  kind: 'waking' | 'busy' | 'error';
  attempts: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  checkingElapsedSec: number;
  sessionUnavailable: boolean;
  sessionIssue: SessionIssue | null;
  retryingSession: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  sendRegisterOtp: (name: string, email: string) => Promise<SendOtpResponse>;
  verifyRegisterOtp: (params: {
    name: string;
    email: string;
    password: string;
    code: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  retrySession: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

function isTransientSessionError(err: any): boolean {
  if (!err?.response) return true;
  if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') return true;
  const status = err.response.status;
  return status >= 500 || status === 429;
}

function parseRetryAfterSeconds(headers: Record<string, any> | undefined): number | null {
  if (!headers) return null;
  const raw = headers['retry-after'] ?? headers['Retry-After'];
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  if (!str) return null;
  const asNum = Number(str);
  if (Number.isFinite(asNum) && asNum > 0) {
    return Math.min(120, Math.max(10, Math.ceil(asNum)));
  }
  const parsedDate = Date.parse(str);
  if (!Number.isNaN(parsedDate)) {
    const diffSec = Math.ceil((parsedDate - Date.now()) / 1000);
    if (diffSec > 0) return Math.min(120, Math.max(10, diffSec));
  }
  return null;
}

function classifySessionError(err: any): {
  isHardError: boolean;
  isBusy: boolean;
  retryAfterSec: number | null;
} {
  const status = typeof err?.response?.status === 'number' ? err.response.status : undefined;
  const data = err?.response?.data;
  const isJsonObject = Boolean(data && typeof data === 'object' && !Array.isArray(data));
  const rawCode = isJsonObject ? data.errorCode : undefined;
  const errorCode = typeof rawCode === 'string' && rawCode.trim() ? rawCode.trim() : undefined;
  const isBusy = status === 429;
  const isHardError = status === 500 && errorCode !== 'DB_UNREACHABLE';
  const retryAfterSec = isBusy ? parseRetryAfterSeconds(err?.response?.headers) : null;
  return { isHardError, isBusy, retryAfterSec };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Patient single-flight wait covers cold starts cleanly without spamming requests
const INITIAL_SESSION_TIMEOUT_MS = 65_000;
const AUTO_RETRY_BACKOFF_SEC = [15, 25, 40];
const BUSY_BACKOFF_SEC = [20, 35, 60];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingElapsedSec, setCheckingElapsedSec] = useState(0);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [sessionIssue, setSessionIssue] = useState<SessionIssue | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);

  const autoRetryCountRef = useRef(0);
  const totalAttemptsRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  const stopElapsedTimer = useCallback(() => {
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  const ensureElapsedTimer = useCallback(
    (reset = false) => {
      if (!reset && elapsedTimerRef.current) return;
      stopElapsedTimer();
      const startedAt = Date.now();
      setCheckingElapsedSec(0);
      elapsedTimerRef.current = setInterval(() => {
        setCheckingElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
    },
    [stopElapsedTimer]
  );

  const clearAutoRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const checkSessionOnce = useCallback(
    async (
      resetElapsed = false
    ): Promise<'resolved' | { kind: 'retry'; delaySec: number }> => {
      if (inFlightRef.current) return 'resolved';
      inFlightRef.current = true;
      totalAttemptsRef.current += 1;
      const attemptNum = totalAttemptsRef.current;
      ensureElapsedTimer(resetElapsed);

      try {
        const res = await api.get('/auth/me', { timeout: INITIAL_SESSION_TIMEOUT_MS });
        if (mountedRef.current) {
          clearAutoRetryTimer();
          stopElapsedTimer();
          autoRetryCountRef.current = 0;
          totalAttemptsRef.current = 0;
          setUser(res.data);
          setSessionUnavailable(false);
          setSessionIssue(null);
          setLoading(false);
          setRetryingSession(false);
        }
        return 'resolved';
      } catch (err: any) {
        if (!mountedRef.current) return 'resolved';

        if (!isTransientSessionError(err)) {
          // Definitive auth rejection (401/403/404) — signed out
          clearAutoRetryTimer();
          stopElapsedTimer();
          autoRetryCountRef.current = 0;
          totalAttemptsRef.current = 0;
          setUser(null);
          setSessionUnavailable(false);
          setSessionIssue(null);
          setLoading(false);
          setRetryingSession(false);
          return 'resolved';
        }

        const info = classifySessionError(err);

        if (info.isHardError) {
          clearAutoRetryTimer();
          stopElapsedTimer();
          setSessionIssue({ kind: 'error', attempts: attemptNum });
          setSessionUnavailable(true);
          setLoading(false);
          setRetryingSession(false);
          return 'resolved';
        }

        // Stay in the calm loading state and keep trying quietly before ever asking the user to retry
        const canAutoRetry = autoRetryCountRef.current < AUTO_RETRY_BACKOFF_SEC.length;
        if (canAutoRetry) {
          const backoffList = info.isBusy ? BUSY_BACKOFF_SEC : AUTO_RETRY_BACKOFF_SEC;
          const baseDelay =
            backoffList[Math.min(autoRetryCountRef.current, backoffList.length - 1)];
          const delaySec = info.retryAfterSec
            ? Math.max(info.retryAfterSec, baseDelay)
            : baseDelay;

          setSessionIssue({
            kind: info.isBusy ? 'busy' : 'waking',
            attempts: attemptNum,
          });
          setSessionUnavailable(false);
          setLoading(true);
          setRetryingSession(true);
          return { kind: 'retry', delaySec };
        }

        // Only show manual "Try again" after all quiet automatic tries finish
        clearAutoRetryTimer();
        stopElapsedTimer();
        setSessionIssue({
          kind: info.isBusy ? 'busy' : 'waking',
          attempts: attemptNum,
        });
        setSessionUnavailable(true);
        setLoading(false);
        setRetryingSession(false);
        return 'resolved';
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearAutoRetryTimer, ensureElapsedTimer, stopElapsedTimer]
  );

  const scheduleAutoRetry = useCallback(
    (delaySec: number) => {
      clearAutoRetryTimer();
      autoRetryCountRef.current += 1;
      retryTimerRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        void checkSessionOnce(false).then((outcome) => {
          if (mountedRef.current && outcome !== 'resolved') {
            scheduleAutoRetry(outcome.delaySec);
          }
        });
      }, delaySec * 1000);
    },
    [checkSessionOnce, clearAutoRetryTimer]
  );

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
      setSessionUnavailable(false);
      setSessionIssue(null);
      return res.data as User;
    } catch (err: any) {
      if (!isTransientSessionError(err)) {
        setUser(null);
        setSessionUnavailable(false);
        setSessionIssue(null);
      }
      return null;
    }
  }, []);

  const retrySession = useCallback(async () => {
    if (inFlightRef.current) return;
    clearAutoRetryTimer();
    autoRetryCountRef.current = 0;
    totalAttemptsRef.current = 0;
    setSessionUnavailable(false);
    setSessionIssue({ kind: 'waking', attempts: 0 });
    setLoading(true);
    setRetryingSession(true);
    const outcome = await checkSessionOnce(true);
    if (mountedRef.current && outcome !== 'resolved') {
      scheduleAutoRetry(outcome.delaySec);
    }
  }, [checkSessionOnce, clearAutoRetryTimer, scheduleAutoRetry]);

  useEffect(() => {
    // Clean up any legacy localStorage keys from the pre-cookie JWT implementation
    try {
      localStorage.removeItem('montra_token');
      localStorage.removeItem('montra_user');
    } catch {
      // ignore storage restrictions
    }

    mountedRef.current = true;

    if (inFlightRef.current) {
      // React StrictMode remounted while the initial /auth/me request is still in flight;
      // keep the elapsed timer running without launching a duplicate request.
      ensureElapsedTimer(false);
    } else {
      void checkSessionOnce(true).then((outcome) => {
        if (mountedRef.current && outcome !== 'resolved') {
          scheduleAutoRetry(outcome.delaySec);
        }
      });
    }

    return () => {
      mountedRef.current = false;
      clearAutoRetryTimer();
      stopElapsedTimer();
    };
  }, [checkSessionOnce, clearAutoRetryTimer, ensureElapsedTimer, scheduleAutoRetry, stopElapsedTimer]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/login', { email, password });
    const receivedUser = res.data.user as User;
    setUser(receivedUser);
    setSessionUnavailable(false);
    setSessionIssue(null);
    return receivedUser;
  };

  const sendRegisterOtp = async (name: string, email: string): Promise<SendOtpResponse> => {
    const res = await api.post('/auth/otp/send', { name, email });
    return res.data as SendOtpResponse;
  };

  const verifyRegisterOtp = async (params: {
    name: string;
    email: string;
    password: string;
    code: string;
  }): Promise<User> => {
    const res = await api.post('/auth/otp/verify', params);
    const receivedUser = res.data.user as User;
    setUser(receivedUser);
    setSessionUnavailable(false);
    setSessionIssue(null);
    return receivedUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local state regardless of network failure
    }
    setUser(null);
    setSessionUnavailable(false);
    setSessionIssue(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        checkingElapsedSec,
        sessionUnavailable,
        sessionIssue,
        retryingSession,
        isAuthenticated: Boolean(user),
        login,
        sendRegisterOtp,
        verifyRegisterOtp,
        logout,
        refreshUser,
        retrySession,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
