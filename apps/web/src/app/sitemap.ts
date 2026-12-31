import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import type { StorePack } from '@/components/PromptStore';
import { API_BASE, PageInfo, SeriesItem } from '@/lib/api';
import { promptPath, seriesPath, videoPath } from '@/lib/paths';
import { siteUrl } from '@/lib/site';

const PAGES = ['/', '/browse', '/prompts', '/reels', '/rewards'];
const MAX_URLS = 50_000; // The most one sitemap may hold.

// Throws when the API can't answer, so a search engine keeps the list it already has
// instead of reading a short one.
async function readAll<T>(path: string, field: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= 200; page++) {
    const res = await fetch(`${API_BASE}${path}&page=${page}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Sitemap: ${path} answered ${res.status}`);
    const body = (await res.json()) as Record<string, unknown> & { pagination: PageInfo };
    items.push(...(body[field] as T[]));
    if (!body.pagination.hasMore) break;
  }
  return items;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // Made on request: the API may not be running while the site is built.
  const [series, packs] = await Promise.all([
    readAll<SeriesItem>('/api/series?limit=50&sort=title', 'series'),
    readAll<StorePack>('/api/prompts?limit=100', 'packs'),
  ]);
  const severalVideos = new Set(series.filter((s) => (s.episodeCount || 0) > 1).map((s) => s.slug));
  const studios = new Set(series.flatMap((s) => (s.creatorId ? [`/studios/${s.creatorId._id}`] : [])));

  const paths = new Set([
    ...PAGES,
    ...series.map((s) => seriesPath(s.slug)),
    ...packs.map((p) => promptPath(p.seriesId.slug, p.episodeId)),
    // Uploading a video needs a prompt, so the prompts name the videos too.
    ...packs
      .filter((p) => severalVideos.has(p.seriesId.slug))
      .map((p) => videoPath(p.seriesId.slug, p.episodeId)),
    ...studios,
  ]);
  return [...paths].slice(0, MAX_URLS).map((path) => ({ url: `${siteUrl()}${path}` }));
}
