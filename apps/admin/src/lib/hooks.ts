'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminFetch, ApiError } from './adminApi';

interface PageInfo {
  page: number;
  total: number;
  hasMore: boolean;
}

/** The value, once it has stopped changing for a moment. Use it for search boxes. */
export function useDebounced<T>(value: T, delayMs = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}

/**
 * Loads a list one page at a time. `path` is the endpoint with its filters; changing it
 * starts again from page 1 and cancels the request that is no longer needed. Nothing
 * loads while `path` is null, so each tab fetches only its own lists.
 */
export function usePagedList<T extends { _id: string }>(
  path: string | null,
  field: string,
  onSignedOut: () => void,
) {
  const [items, setItems] = useState<T[]>([]);
  const [response, setResponse] = useState<Record<string, unknown> | null>(null);
  const [info, setInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(
    async (page: number) => {
      request.current?.abort();
      if (!path) return;
      const controller = new AbortController();
      request.current = controller;
      (page === 1 ? setLoading : setLoadingMore)(true);
      setError('');
      try {
        const url = `${path}${path.includes('?') ? '&' : '?'}page=${page}`;
        const res = await adminFetch<Record<string, unknown>>(url, { signal: controller.signal });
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
        if (err instanceof ApiError && err.status === 401) onSignedOut();
        setError(err instanceof Error ? err.message : 'Could not load this list');
      } finally {
        if (request.current === controller) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [path, field, onSignedOut],
  );

  useEffect(() => {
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

/** The page and its tab from an address like #videos/pending, so Back and links work. */
export function useHashRoute() {
  const [hash, setHash] = useState('');
  useEffect(() => {
    const read = () => setHash(window.location.hash.slice(1));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const [page = '', tab = ''] = hash.split('/');
  return { page, tab };
}
