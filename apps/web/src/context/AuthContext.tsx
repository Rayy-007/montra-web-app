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
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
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
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
      return res.data as User;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    // Clean up any legacy localStorage keys from the pre-cookie JWT implementation
    try {
      localStorage.removeItem('montra_token');
      localStorage.removeItem('montra_user');
    } catch {
      // ignore storage restrictions
    }

    let active = true;
    (async () => {
      try {
        const res = await api.get('/auth/me');
        if (active) setUser(res.data);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/login', { email, password });
    const receivedUser = res.data.user as User;
    setUser(receivedUser);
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
    return receivedUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local state regardless of network failure
    }
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        sendRegisterOtp,
        verifyRegisterOtp,
        logout,
        refreshUser,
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
