'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, User } from '@/lib/api';

export interface PendingWebAction {
  type: 'bookmark';
  seriesId: string;
  returnTo: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: User) => Promise<string | null>;
  queuePendingAction: (action: PendingWebAction) => void;
  logout: () => void;
  refreshUser: (overrideToken?: string | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = 'storyloom_web_token';
const PENDING_KEY = 'storyloom_web_pending_action';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async (activeToken?: string | null) => {
    const t = activeToken ?? token;
    if (!t) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', { token: t });
      setUser(res.user);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (saved) {
      setToken(saved);
      refreshUser(saved);
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const queuePendingAction = (action: PendingWebAction) => {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(action));
  };

  const setSession = async (newToken: string, newUser: User): Promise<string | null> => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);

    const raw = sessionStorage.getItem(PENDING_KEY);
    if (raw) {
      sessionStorage.removeItem(PENDING_KEY);
      try {
        const pending = JSON.parse(raw) as PendingWebAction;
        if (pending.type === 'bookmark' && pending.seriesId) {
          await apiFetch(`/api/series/${pending.seriesId}/bookmark`, {
            method: 'POST',
            token: newToken,
          });
        }
        await refreshUser(newToken);
        return pending.returnTo || '/';
      } catch {
        // Ignore invalid pending action
      }
    }
    await refreshUser(newToken);
    return null;
  };

  const logout = () => {
    sessionStorage.removeItem(PENDING_KEY);
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        setSession,
        queuePendingAction,
        logout,
        refreshUser,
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
