'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch, PageInfo } from './api';

/** The value, once it has stopped changing for a moment. Use it for search boxes. */
export function useDebounced<T>(value: T, delayMs = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

export interface FirstPage<T> {
  items: T[];
  pagination: PageInfo;
}

/**
 * Loads a list one page at a time. `path` is the endpoint with its filters; changing it
 * starts again from page 1 and cancels the request that is no longer needed.
 */
export function usePagedList<T extends { _id: string }>(
  path: string,
  field: string,
  token?: string | null,
  /** Page 1 of the first `path`, when the server already read it. */
  initial?: FirstPage<T> | null
) {
  const [items, setItems] = useState<T[]>(initial?.items || []);
  const [response, setResponse] = useState<Record<string, unknown> | null>(null);
  const [info, setInfo] = useState<PageInfo | null>(initial?.pagination || null);
  const [loading, setLoading] = useState(!initial);
  const skipFirstLoad = useRef(Boolean(initial));
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(
    async (page: number) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      (page === 1 ? setLoading : setLoadingMore)(true);
      setError('');
      try {
        const url = `${path}${path.includes('?') ? '&' : '?'}page=${page}`;
        const res = await apiFetch<Record<string, unknown>>(url, {
          token,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const fresh = (res[field] as T[]) || [];
        setResponse(res);
        setInfo((res.pagination as PageInfo) || null);
        setItems((prev) => {
          if (page === 1) return fresh;
          // Something new at the top of the list can push an item onto the next page too.
          const known = new Set(prev.map((i) => i._id));
          return [...prev, ...fresh.filter((i) => !known.has(i._id))];
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Could not load this list');
      } finally {
        if (request.current === controller) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [path, field, token]
  );

  useEffect(() => {
    if (skipFirstLoad.current) {
      skipFirstLoad.current = false;
      return;
    }
    load(1);
    return () => request.current?.abort();
  }, [load]);

  return {
    items,
    setItems,
    /** The whole last answer, for endpoints that send more than the list. */
    response,
    total: info?.total ?? items.length,
    hasMore: Boolean(info?.hasMore),
    loading,
    loadingMore,
    error,
    reload: () => load(1),
    loadMore: () => load((info?.page || 1) + 1),
  };
}

/**
 * One Idempotency-Key per intent: the same key while a request keeps failing on the
 * network, a new one after the server has answered or the request itself has changed.
 */
export function useIdempotencyKey() {
  const current = useRef<{ intent: string; key: string } | null>(null);
  return {
    keyFor(intent: string) {
      if (current.current?.intent !== intent) {
        current.current = { intent, key: crypto.randomUUID() };
      }
      return current.current.key;
    },
    settle() {
      current.current = null;
    },
    /** After a timeout or lost connection the server may still have done the work: keep the key. */
    settleUnlessUnanswered(err: unknown) {
      if (err instanceof ApiError && err.status > 0 && err.status < 500) current.current = null;
    },
  };
}
