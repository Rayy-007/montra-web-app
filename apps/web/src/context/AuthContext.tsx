'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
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
  attempts: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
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

function classifySessionError(err: any): {
  status?: number;
  errorCode?: string;
  isTimeout: boolean;
  isHardServerError: boolean;
  isRateLimited: boolean;
} {
  const status = typeof err?.response?.status === 'number' ? err.response.status : undefined;
  const rawCode = err?.response?.data?.errorCode;
  const errorCode = typeof rawCode === 'string' && rawCode.trim() ? rawCode.trim() : undefined;
  const isTimeout = err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT' || status === 504;
  const isRateLimited = status === 429;
  const isHardServerError = status === 500 && errorCode !== 'DB_UNREACHABLE';
  return { status, errorCode, isTimeout, isHardServerError, isRateLimited };
}

async function probeApiHealth(): Promise<boolean> {
  try {
    const res = await api.get('/health', { timeout: 10000 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [sessionIssue, setSessionIssue] = useState<SessionIssue | null>(null);
  const [retryingSession, setRetryingSession] = useState(false);

  const checkSessionWithRetry = useCallback(
    async (isActive: () => boolean = () => true) => {
      const retryDelays = [2000, 4000];
      let lastInfo: ReturnType<typeof classifySessionError> | null = null;

      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
          const res = await api.get('/auth/me');
          if (isActive()) {
            setUser(res.data);
            setSessionUnavailable(false);
            setSessionIssue(null);
            setLoading(false);
            setRetryingSession(false);
          }
          return;
        } catch (err: any) {
          if (!isActive()) return;

          if (!isTransientSessionError(err)) {
            // Definitive auth rejection (e.g., 401/403/404) — session truly ended
            setUser(null);
            setSessionUnavailable(false);
            setSessionIssue(null);
            setLoading(false);
            setRetryingSession(false);
            return;
          }

          const info = classifySessionError(err);
          lastInfo = info;

          // Stop immediately on 429 or real 500 bugs instead of masking them as "waking up"
          if (info.isRateLimited) {
            setSessionIssue({
              kind: 'rate_limited',
              status: info.status,
              errorCode: info.errorCode || 'RATE_LIMITED',
              attempts: attempt + 1,
            });
            setSessionUnavailable(true);
            setLoading(false);
            setRetryingSession(false);
            return;
          }

          if (info.isHardServerError) {
            setSessionIssue({
              kind: 'server_error',
              status: info.status,
              errorCode: info.errorCode || 'INTERNAL_ERROR',
              attempts: attempt + 1,
            });
            setSessionUnavailable(true);
            setLoading(false);
            setRetryingSession(false);
            return;
          }

          if (attempt < retryDelays.length) {
            await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
            continue;
          }

          // Distinguish API sleep/proxy timeout from Neon DB connectivity failure
          const apiAlive = await probeApiHealth();
          if (!isActive()) return;

          setSessionIssue({
            kind: apiAlive ? 'waking_db' : 'waking_api',
            status: lastInfo.status,
            errorCode:
              lastInfo.errorCode ||
              (lastInfo.isTimeout ? 'TIMEOUT' : apiAlive ? 'DB_UNREACHABLE' : 'API_UNREACHABLE'),
            attempts: retryDelays.length + 1,
          });
          setSessionUnavailable(true);
          setLoading(false);
          setRetryingSession(false);
          return;
        }
      }
    },
    []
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
    setRetryingSession(true);
    await checkSessionWithRetry();
  }, [checkSessionWithRetry]);

  useEffect(() => {
    // Clean up any legacy localStorage keys from the pre-cookie JWT implementation
    try {
      localStorage.removeItem('montra_token');
      localStorage.removeItem('montra_user');
    } catch {
      // ignore storage restrictions
    }

    let active = true;
    void checkSessionWithRetry(() => active);

    return () => {
      active = false;
    };
  }, [checkSessionWithRetry]);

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
