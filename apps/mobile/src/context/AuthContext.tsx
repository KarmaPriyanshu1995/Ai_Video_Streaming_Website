import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch, MobileUser } from '../lib/api';

type PendingCallback = (token: string, user: MobileUser) => Promise<void> | void;

interface AuthContextValue {
  user: MobileUser | null;
  token: string | null;
  loading: boolean;
  authPromptVisible: boolean;
  setAuthPromptVisible: (v: boolean) => void;
  requireAuthAction: (onAuthenticated: PendingCallback) => void;
  setSession: (token: string, user: MobileUser) => Promise<void>;
  refreshUser: (overrideToken?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TOKEN_KEY = 'storyloom_mobile_token';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const pendingActionRef = useRef<PendingCallback | null>(null);

  const refreshUser = async (overrideToken?: string) => {
    const activeToken = overrideToken || token;
    if (!activeToken) return;
    try {
      const res = await apiFetch<{ user: MobileUser }>('/api/auth/me', { token: activeToken });
      setUser(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('401') || msg.includes('403') || msg.includes('Invalid')) {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      }
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(TOKEN_KEY);
        if (saved) {
          setToken(saved);
          await refreshUser(saved);
        }
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSession = async (newToken: string, newUser: MobileUser) => {
    await AsyncStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    setAuthPromptVisible(false);

    if (pendingActionRef.current) {
      const fn = pendingActionRef.current;
      pendingActionRef.current = null;
      await fn(newToken, newUser);
      await refreshUser(newToken);
    } else {
      await refreshUser(newToken);
    }
  };

  const requireAuthAction = (onAuthenticated: PendingCallback) => {
    if (token && user) {
      onAuthenticated(token, user);
      return;
    }
    pendingActionRef.current = onAuthenticated;
    setAuthPromptVisible(true);
  };

  const logout = async () => {
    pendingActionRef.current = null;
    await AsyncStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        authPromptVisible,
        setAuthPromptVisible,
        requireAuthAction,
        setSession,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
