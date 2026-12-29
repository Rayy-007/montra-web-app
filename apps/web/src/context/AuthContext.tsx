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
  kind: 'waking_api' | 'waking_db' | 'rate_limited' | 'server_error';
  status?: number;
  errorCode?: string;
  isUpstreamRateLimit?: boolean;
  attempts: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  checkingElapsedSec: number;
  sessionUnavailable: boolean;
  sessionIssue: SessionIssue | null;
  retryingSession: boolean;
  nextRetryInSec: number | null;
  cooldownActive: boolean;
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
  status?: number;
  errorCode?: string;
  isTimeout: boolean;
  isHardServerError: boolean;
  isRateLimited: boolean;
  isUpstreamRateLimit: boolean;
  retryAfterSec: number | null;
} {
  const status = typeof err?.response?.status === 'number' ? err.response.status : undefined;
  const data = err?.response?.data;
  const isJsonObject = Boolean(data && typeof data === 'object' && !Array.isArray(data));
  const rawCode = isJsonObject ? data.errorCode : undefined;
  const errorCode = typeof rawCode === 'string' && rawCode.trim() ? rawCode.trim() : undefined;
  const isTimeout = err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT' || status === 504;
  const isRateLimited = status === 429;
  const isUpstreamRateLimit = isRateLimited && !errorCode;
  const isHardServerError = status === 500 && errorCode !== 'DB_UNREACHABLE';
  const retryAfterSec = isRateLimited ? parseRetryAfterSeconds(err?.response?.headers) : null;
  return {
    status,
    errorCode,
    isTimeout,
    isHardServerError,
    isRateLimited,
    isUpstreamRateLimit,
    retryAfterSec,
  };
}

async function probeApiHealth(): Promise<boolean> {
  try {
    const res = await api.get('/health', { timeout: 8000 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Single patient wait covers Render Free cold boots (~30-60s) under Vercel's 120s rewrite limit
const INITIAL_SESSION_TIMEOUT_MS = 65_000;
const AUTO_RETRY_BACKOFF_SEC = [15, 30, 45];
const RATE_LIMIT_BACKOFF_SEC = [20, 35, 60];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingElapsedSec, setCheckingElapsedSec] = useState(0);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [sessionIssue, setSessionIssue] = useState<SessionIssue | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);
  const [nextRetryInSec, setNextRetryInSec] = useState<number | null>(null);
  const [cooldownActive, setCooldownActive] = useState(false);

  const autoRetryCountRef = useRef(0);
  const totalAttemptsRef = useRef(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inFlightRef = useRef(false);

  const stopElapsedTimer = useCallback(() => {
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  const startElapsedTimer = useCallback(() => {
    stopElapsedTimer();
    const startedAt = Date.now();
    setCheckingElapsedSec(0);
    elapsedTimerRef.current = setInterval(() => {
      setCheckingElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
  }, [stopElapsedTimer]);

  const clearAutoRetryTimer = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setNextRetryInSec(null);
    setCooldownActive(false);
  }, []);

  const checkSessionOnce = useCallback(
    async (
      isActive: () => boolean = () => true,
      requestTimeoutMs = INITIAL_SESSION_TIMEOUT_MS
    ): Promise<'resolved' | { kind: 'retry'; delaySec: number; lockButton: boolean }> => {
      if (inFlightRef.current) return 'resolved';
      inFlightRef.current = true;
      totalAttemptsRef.current += 1;
      const attemptNum = totalAttemptsRef.current;
      startElapsedTimer();

      try {
        const res = await api.get('/auth/me', { timeout: requestTimeoutMs });
        if (isActive()) {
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
        if (!isActive()) return 'resolved';

        if (!isTransientSessionError(err)) {
          // Definitive auth rejection (e.g., 401/403/404) — session truly ended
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
        stopElapsedTimer();

        if (info.isHardServerError) {
          clearAutoRetryTimer();
          setSessionIssue({
            kind: 'server_error',
            status: info.status,
            errorCode: info.errorCode || 'INTERNAL_ERROR',
            attempts: attemptNum,
          });
          setSessionUnavailable(true);
          setLoading(false);
          setRetryingSession(false);
          return 'resolved';
        }

        if (info.isRateLimited) {
          const stepDelay =
            RATE_LIMIT_BACKOFF_SEC[
              Math.min(autoRetryCountRef.current, RATE_LIMIT_BACKOFF_SEC.length - 1)
            ];
          const delaySec = info.retryAfterSec ? Math.max(info.retryAfterSec, stepDelay) : stepDelay;
          setSessionIssue({
            kind: 'rate_limited',
            status: info.status,
            errorCode: info.errorCode || 'UPSTREAM_BUSY',
            isUpstreamRateLimit: info.isUpstreamRateLimit,
            attempts: attemptNum,
          });
          setSessionUnavailable(true);
          setLoading(false);
          setRetryingSession(false);
          return { kind: 'retry', delaySec, lockButton: true };
        }

        // Only probe /api/health when the server actually replied with 5xx (never on abort/timeout,
        // so we don't double-hit a waking free container and trigger upstream 429s).
        const shouldProbeHealth = Boolean(info.status && info.status >= 500 && !info.isTimeout);
        const apiAlive = shouldProbeHealth ? await probeApiHealth() : false;
        if (!isActive()) return 'resolved';

        const delaySec =
          AUTO_RETRY_BACKOFF_SEC[
            Math.min(autoRetryCountRef.current, AUTO_RETRY_BACKOFF_SEC.length - 1)
          ];
        setSessionIssue({
          kind: apiAlive ? 'waking_db' : 'waking_api',
          status: info.status,
          errorCode:
            info.errorCode ||
            (info.isTimeout ? 'TIMEOUT' : apiAlive ? 'DB_UNREACHABLE' : 'API_UNREACHABLE'),
          attempts: attemptNum,
        });
        setSessionUnavailable(true);
        setLoading(false);
        setRetryingSession(false);
        return { kind: 'retry', delaySec, lockButton: false };
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearAutoRetryTimer, startElapsedTimer, stopElapsedTimer]
  );

  const scheduleAutoRetry = useCallback(
    (delaySec: number, lockButton: boolean, isActive: () => boolean = () => true) => {
      clearAutoRetryTimer();
      if (autoRetryCountRef.current >= AUTO_RETRY_BACKOFF_SEC.length) {
        return;
      }
      autoRetryCountRef.current += 1;
      let remaining = delaySec;
      setNextRetryInSec(remaining);
      setCooldownActive(lockButton);

      countdownTimerRef.current = setInterval(() => {
        if (!isActive()) {
          clearAutoRetryTimer();
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          clearAutoRetryTimer();
          setRetryingSession(true);
          void checkSessionOnce(isActive, INITIAL_SESSION_TIMEOUT_MS).then((outcome) => {
            if (isActive() && outcome !== 'resolved') {
              scheduleAutoRetry(outcome.delaySec, outcome.lockButton, isActive);
            }
          });
          return;
        }
        setNextRetryInSec(remaining);
      }, 1000);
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
    if (cooldownActive || inFlightRef.current) return;
    clearAutoRetryTimer();
    autoRetryCountRef.current = 0;
    setRetryingSession(true);
    const outcome = await checkSessionOnce(() => true, INITIAL_SESSION_TIMEOUT_MS);
    if (outcome !== 'resolved') {
      scheduleAutoRetry(outcome.delaySec, outcome.lockButton, () => true);
    }
  }, [checkSessionOnce, clearAutoRetryTimer, cooldownActive, scheduleAutoRetry]);

  useEffect(() => {
    // Clean up any legacy localStorage keys from the pre-cookie JWT implementation
    try {
      localStorage.removeItem('montra_token');
      localStorage.removeItem('montra_user');
    } catch {
      // ignore storage restrictions
    }

    let active = true;
    void checkSessionOnce(() => active, INITIAL_SESSION_TIMEOUT_MS).then((outcome) => {
      if (active && outcome !== 'resolved') {
        scheduleAutoRetry(outcome.delaySec, outcome.lockButton, () => active);
      }
    });

    return () => {
      active = false;
      clearAutoRetryTimer();
      stopElapsedTimer();
    };
  }, [checkSessionOnce, clearAutoRetryTimer, scheduleAutoRetry, stopElapsedTimer]);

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
        nextRetryInSec,
        cooldownActive,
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
