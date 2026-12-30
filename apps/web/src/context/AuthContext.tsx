'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  apiFetch,
  COOKIE_SESSION,
  SeriesItem,
  startCookieSession,
  User,
} from '@/lib/api';

export interface PendingWebAction {
  type: 'bookmark';
  seriesId: string;
  returnTo: string;
}

interface AuthContextValue {
  user: User | null;
  /** Not the real token: just COOKIE_SESSION while signed in, null otherwise. */
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: User) => Promise<string | null>;
  queuePendingAction: (action: PendingWebAction) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  /** Changes the watchlist on screen at once and puts it back if the server refuses. */
  toggleBookmark: (series: SeriesItem) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Holds no secret: it only saves signed-out visitors a request on every page.
const SIGNED_IN_KEY = 'storyloom_signed_in';
const OLD_TOKEN_KEY = 'storyloom_web_token';
const PENDING_KEY = 'storyloom_web_pending_action';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const savingBookmark = useRef(false);

  const forgetSession = () => {
    localStorage.removeItem(SIGNED_IN_KEY);
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', { token: COOKIE_SESSION });
      setUser(res.user);
    } catch (err) {
      // Only a refused session signs people out, not a bad connection.
      if (err instanceof ApiError && [401, 403].includes(err.status)) forgetSession();
    }
  };

  useEffect(() => {
    async function restore() {
      // Sessions from before the cookie: move the token out of localStorage once.
      const oldToken = localStorage.getItem(OLD_TOKEN_KEY);
      if (oldToken) {
        localStorage.removeItem(OLD_TOKEN_KEY);
        await startCookieSession(oldToken).then(
          () => localStorage.setItem(SIGNED_IN_KEY, '1'),
          () => {}
        );
      }
      if (localStorage.getItem(SIGNED_IN_KEY)) {
        setToken(COOKIE_SESSION);
        await refreshUser();
      }
      setLoading(false);
    }
    restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleBookmark = async (series: SeriesItem) => {
    if (!user || savingBookmark.current) return;
    savingBookmark.current = true;
    const before = user.bookmarks || [];
    const saved = before.some((b) => b._id === series._id);
    const next = saved ? before.filter((b) => b._id !== series._id) : [...before, series];
    setUser((u) => u && { ...u, bookmarks: next });
    try {
      await apiFetch(`/api/series/${series._id}/bookmark`, { method: 'POST', token });
    } catch (err) {
      setUser((u) => u && { ...u, bookmarks: before });
      throw err;
    } finally {
      savingBookmark.current = false;
    }
  };

  const queuePendingAction = (action: PendingWebAction) => {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(action));
  };

  const setSession = async (newToken: string, newUser: User): Promise<string | null> => {
    await startCookieSession(newToken);
    localStorage.setItem(SIGNED_IN_KEY, '1');
    setToken(COOKIE_SESSION);
    setUser(newUser);

    const raw = sessionStorage.getItem(PENDING_KEY);
    if (raw) {
      sessionStorage.removeItem(PENDING_KEY);
      try {
        const pending = JSON.parse(raw) as PendingWebAction;
        if (pending.type === 'bookmark' && pending.seriesId) {
          await apiFetch(`/api/series/${pending.seriesId}/bookmark`, {
            method: 'POST',
            token: COOKIE_SESSION,
          });
        }
        await refreshUser();
        return pending.returnTo || '/';
      } catch {
        // Ignore invalid pending action
      }
    }
    await refreshUser();
    return null;
  };

  const logout = () => {
    sessionStorage.removeItem(PENDING_KEY);
    forgetSession();
    // Only the server can remove an HttpOnly cookie.
    apiFetch('/api/auth/session', { method: 'DELETE', token: COOKIE_SESSION }).catch(() => {});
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
        toggleBookmark,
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
