'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminFetch, ApiError } from './adminApi';
import type { Overview } from './types';

export interface Notice {
  text: string;
  bad: boolean;
}

interface Admin {
  overview: Overview | null;
  overviewError: string;
  refreshOverview: () => void;
  onSignedOut: () => void;
  /** Loads something. The result is null when it failed; the reason is then on screen. */
  load: <T>(path: string) => Promise<T | null>;
  /** Sends a change. True when the server accepted it; otherwise the reason is on screen. */
  change: (path: string, method: string, body: object | null, done: string) => Promise<boolean>;
  /** Shows the new row at once and puts the old one back if the server refuses. */
  changeRow: <T extends { _id: string }>(
    list: { setItems: React.Dispatch<React.SetStateAction<T[]>> },
    row: T,
    patch: Partial<T>,
    path: string,
    body: object,
    done: string,
  ) => Promise<boolean>;
}

const AdminContext = createContext<Admin | null>(null);

export function useAdmin() {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error('useAdmin needs an AdminProvider');
  return admin;
}

export function AdminProvider({
  onSignedOut,
  notify,
  children,
}: {
  onSignedOut: () => void;
  notify: (notice: Notice) => void;
  children: React.ReactNode;
}) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [overviewError, setOverviewError] = useState('');

  const failed = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) onSignedOut();
      return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
    },
    [onSignedOut],
  );

  const refreshOverview = useCallback(() => {
    adminFetch<{ analytics: Overview }>('/api/admin/analytics/overview').then(
      (res) => {
        setOverview(res.analytics);
        setOverviewError('');
      },
      (err) => setOverviewError(failed(err)),
    );
  }, [failed]);

  useEffect(refreshOverview, [refreshOverview]);

  const load = useCallback(
    async <T,>(path: string) => {
      try {
        return await adminFetch<T>(path);
      } catch (err) {
        notify({ text: failed(err), bad: true });
        return null;
      }
    },
    [failed, notify],
  );

  const change = useCallback(
    async (path: string, method: string, body: object | null, done: string) => {
      try {
        await adminFetch(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
        notify({ text: done, bad: false });
        refreshOverview(); // the counts in the menu
        return true;
      } catch (err) {
        notify({ text: failed(err), bad: true });
        return false;
      }
    },
    [failed, notify, refreshOverview],
  );

  const changeRow = useCallback<Admin['changeRow']>(
    async (list, row, patch, path, body, done) => {
      const put = (next: typeof row) =>
        list.setItems((prev) => prev.map((r) => (r._id === row._id ? next : r)));
      put({ ...row, ...patch });
      const ok = await change(path, 'PATCH', body, done);
      if (!ok) put(row);
      return ok;
    },
    [change],
  );

  const value = useMemo(
    () => ({
      overview,
      overviewError,
      refreshOverview,
      onSignedOut,
      load,
      change,
      changeRow,
    }),
    [overview, overviewError, refreshOverview, onSignedOut, load, change, changeRow],
  );
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
