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

interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionUnavailable: boolean;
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

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);

  const checkSessionWithRetry = useCallback(
    async (isActive: () => boolean = () => true) => {
      const retryDelays = [2000, 4000];
      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
          const res = await api.get('/auth/me');
          if (isActive()) {
            setUser(res.data);
            setSessionUnavailable(false);
            setLoading(false);
          }
          return;
        } catch (err: any) {
          if (!isActive()) return;

          if (!isTransientSessionError(err)) {
            // Definitive auth rejection (e.g., 401/403/404) — session truly ended
            setUser(null);
            setSessionUnavailable(false);
            setLoading(false);
            return;
          }

          if (attempt < retryDelays.length) {
            await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
            continue;
          }

          // Server/DB is still waking up or unreachable — don't falsely log the user out
          setSessionUnavailable(true);
          setLoading(false);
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
      return res.data as User;
    } catch (err: any) {
      if (!isTransientSessionError(err)) {
        setUser(null);
        setSessionUnavailable(false);
      }
      return null;
    }
  }, []);

  const retrySession = useCallback(async () => {
    setLoading(true);
    setSessionUnavailable(false);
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
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionUnavailable,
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
