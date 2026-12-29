export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';

export function resolveMediaUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  return `${API_BASE}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export type AspectRatio = '16:9' | '9:16' | '21:9' | '4:5' | '1:1';

export interface ContinueWatchingItem {
  seriesId: {
    _id: string;
    title: string;
    slug: string;
    coverUrl?: string;
    genre?: string;
  };
  episodeId: string;
  seasonNumber: number;
  episodeNumber: number;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'viewer' | 'creator' | 'admin';
  isCreatorEnrolled?: boolean;
  isAdvertiserEnrolled?: boolean;
  advertiserBusinessName?: string;
  creatorStatus: 'none' | 'pending' | 'approved' | 'rejected';
  creatorChannelName?: string;
  creatorBio?: string;
  dailyPassLastUsedAt?: string | null;
  continueWatching?: ContinueWatchingItem[];
  bookmarks?: Array<{
    _id: string;
    title: string;
    slug: string;
    coverUrl?: string;
    genre?: string;
    aspectRatio?: AspectRatio;
  }>;
}

export interface SeriesItem {
  _id: string;
  title: string;
  slug: string;
  synopsis: string;
  genre: string;
  language: string;
  aiToolUsed: string;
  aiStack?: string[];
  aspectRatio?: AspectRatio;
  posterRatio?: AspectRatio;
  behindThePrompt?: string;
  coverUrl: string;
  tags: string[];
  status: 'pending' | 'approved' | 'rejected';
  totalViews: number;
  featured: boolean;
  episodeCount?: number;
  totalAdUnlocks?: number;
  creatorId?: {
    _id: string;
    name: string;
    creatorChannelName?: string;
    creatorBio?: string;
  };
}

export interface EpisodeItem {
  _id: string;
  seriesId: string;
  seasonNumber?: number;
  episodeNumber: number;
  title: string;
  description: string;
  /** Missing while the episode is locked. */
  videoUrl?: string;
  durationSec: number;
  aspectRatio?: AspectRatio;
  accessType: 'free' | 'ad_locked' | 'timer_locked';
  timerHours: number;
  views: number;
  adUnlocks: number;
  isUnlocked?: boolean;
}

export interface AdConfig {
  adsensePublisherId: string;
  adsenseBannerSlotId: string;
  adsenseRewardedSlotId: string;
  enableRewardedAds: boolean;
  enableDailyPass: boolean;
  enableTimerUnlock: boolean;
  mvpDemoAdDurationSec: number;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (!(rest.body instanceof FormData) && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...rest,
      headers: finalHeaders,
      cache: 'no-store',
      signal: rest.signal || controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } finally {
    clearTimeout(timeout);
  }
}
