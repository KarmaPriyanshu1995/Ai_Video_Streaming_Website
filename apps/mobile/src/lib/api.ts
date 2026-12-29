import { Platform } from 'react-native';

// Android emulator uses 10.0.2.2 to reach host localhost; iOS simulator & web use localhost
export const API_BASE =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:5001' : 'http://localhost:5001');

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

export interface BookmarkSeriesItem {
  _id: string;
  title: string;
  slug: string;
  coverUrl?: string;
  genre?: string;
  aspectRatio?: AspectRatio;
}

export interface UnlockedEpisodeItem {
  _id: string;
  unlockedAt: string;
  seriesId?: { _id: string; title: string; slug: string };
  episodeId?: { _id: string; title: string; episodeNumber: number; seasonNumber?: number };
}

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  role: 'viewer' | 'creator' | 'admin';
  isCreatorEnrolled?: boolean;
  creatorStatus: 'none' | 'pending' | 'approved' | 'rejected';
  creatorChannelName?: string;
  creatorBio?: string;
  continueWatching?: ContinueWatchingItem[];
  bookmarks?: BookmarkSeriesItem[];
  unlockedEpisodes?: UnlockedEpisodeItem[];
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
  totalViews: number;
  episodeCount?: number;
  totalAdUnlocks?: number;
  creatorId?: { name: string; creatorChannelName?: string };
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
  aspectRatio?: AspectRatio;
  accessType: 'free' | 'ad_locked' | 'timer_locked';
  timerHours: number;
  isUnlocked?: boolean;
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
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...rest,
    headers: finalHeaders,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}
