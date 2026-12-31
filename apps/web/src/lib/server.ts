import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { API_BASE, EpisodeItem, PageInfo, PromptPackItem, SeriesItem } from './api';

/** Reads public data while a page is being built. Null when the API can't answer in time. */
export async function readPublic<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * For a page about one thing. Null means it doesn't exist, which the page answers with 404.
 * An API that can't answer throws instead, so a search engine tries again later rather than
 * dropping the page.
 */
async function readOne<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error('This page could not be loaded. Please try again.');
  return (await res.json()) as T;
}

// unstable_cache and not fetch's own cache: that one never stores a 404, so a series taken
// down by an admin would stay readable here from the old copy.
const remembered = <T>(name: string, load: (id: string) => Promise<T>) =>
  cache(unstable_cache(load, [name], { revalidate: 60 }));

export interface SeriesPageData {
  series: SeriesItem;
  episodes: EpisodeItem[];
  seasons: number[];
  packs: PromptPackItem[];
}

/** A series as a signed-out visitor sees it. Paid prompt text is never part of this. */
export const loadSeriesPage = remembered('series-page', async (slug): Promise<SeriesPageData | null> => {
  const detail = await readOne<Omit<SeriesPageData, 'packs'>>(`/api/series/${encodeURIComponent(slug)}`);
  if (!detail) return null;
  const prompts = await readOne<{ packs: PromptPackItem[] }>(`/api/prompts/series/${detail.series._id}`);
  return {
    series: detail.series,
    // Video links expire within hours, so they never go into a stored page. The browser asks for one.
    episodes: detail.episodes.map(({ videoUrl: _videoUrl, ...ep }) => ep),
    seasons: detail.seasons?.length ? detail.seasons : [1],
    packs: prompts?.packs || [],
  };
});

export interface StudioProfile {
  _id: string;
  name: string;
  creatorChannelName?: string;
  creatorBio?: string;
}

export interface StudioPageData {
  creator: StudioProfile;
  series: SeriesItem[];
  pagination: PageInfo;
}

export const loadStudio = remembered('studio', (id) =>
  readOne<StudioPageData>(`/api/series/creator/${encodeURIComponent(id)}/public?page=1`)
);

export interface PolicyData {
  title: string;
  contentMarkdown: string;
  version: number;
}

export const loadPolicy = remembered('policy', async (slug) => {
  const res = await readOne<{ policy: PolicyData }>(`/api/public/policies/${encodeURIComponent(slug)}`);
  return res?.policy || null;
});
