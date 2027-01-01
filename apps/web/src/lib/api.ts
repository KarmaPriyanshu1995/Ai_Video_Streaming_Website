import { SITE_NAME } from './site';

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

/** A prompt on sale. The five prompt fields come only when the visitor may read them. */
export interface PromptPackItem {
  _id: string;
  episodeId: string;
  title: string;
  aiTools: string[];
  previewText: string;
  priceMinor: number;
  unlocked: boolean;
  fullPromptText?: string;
  negativePrompt?: string;
  characterSeed?: string;
  cameraSettings?: string;
  audioCue?: string;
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
  thumbnailUrl?: string;
  createdAt?: string;
  views: number;
  adUnlocks: number;
  isUnlocked?: boolean;
}

export interface PageInfo {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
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

/**
 * What `useAuth().token` holds while someone is signed in. The real token lives in an
 * HttpOnly cookie that scripts can't read; this value only says "send the cookie".
 */
export const COOKIE_SESSION = 'cookie';

const REQUEST_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 15 * 60_000;
const MAX_UPLOAD_MB = 250; // the API's own limit

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

type ApiOptions = RequestInit & {
  token?: string | null;
  /** Same key on a retry gets the first answer back instead of a second order. */
  idempotencyKey?: string;
};

export async function apiFetch<T = any>(endpoint: string, options: ApiOptions = {}): Promise<T> {
  const { token, idempotencyKey, headers, ...rest } = options;
  const isUpload = rest.body instanceof FormData;
  if (rest.body instanceof FormData) {
    // Said before the upload, not after minutes of it.
    for (const value of rest.body.values()) {
      if (value instanceof File && value.size > MAX_UPLOAD_MB * 1024 * 1024) {
        throw new ApiError(`This file is too big. The limit is ${MAX_UPLOAD_MB} MB.`, 413);
      }
    }
  }
  const finalHeaders: Record<string, string> = { ...(headers as Record<string, string>) };
  let base = API_BASE;
  let credentials: RequestCredentials = 'omit';

  if (rest.body && !isUpload && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (idempotencyKey) finalHeaders['Idempotency-Key'] = idempotencyKey;
  if (token === COOKIE_SESSION && isUpload) {
    // Large files skip this website's server and go to the API with a 15-minute upload token.
    const { uploadToken } = await apiFetch<{ uploadToken: string }>('/api/auth/upload-token', {
      method: 'POST',
      token,
    });
    finalHeaders.Authorization = `Bearer ${uploadToken}`;
  } else if (token === COOKIE_SESSION) {
    base = '';
    credentials = 'same-origin';
    finalHeaders['X-Requested-With'] = 'storyloom';
  } else if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, isUpload ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  if (rest.signal?.aborted) cancel();
  rest.signal?.addEventListener('abort', cancel, { once: true });
  let res: Response;
  let data: any;
  try {
    res = await fetch(`${base}${endpoint}`, {
      ...rest,
      headers: finalHeaders,
      credentials,
      cache: 'no-store',
      signal: controller.signal,
    });
    data = await res.json().catch((err) => {
      if (controller.signal.aborted) throw err;
      return {};
    });
  } catch (err) {
    if (rest.signal?.aborted) throw err;
    throw new ApiError(
      controller.signal.aborted
        ? 'This is taking too long. Please try again.'
        : `Could not reach ${SITE_NAME}. Check your internet connection and try again.`,
      0
    );
  } finally {
    clearTimeout(timer);
    rest.signal?.removeEventListener('abort', cancel);
  }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data as T;
}

/** Moves a token fresh from sign-in into the HttpOnly cookie. */
export async function startCookieSession(token: string) {
  await apiFetch('/api/auth/session', {
    method: 'POST',
    token: COOKIE_SESSION,
    headers: { Authorization: `Bearer ${token}` },
  });
}
