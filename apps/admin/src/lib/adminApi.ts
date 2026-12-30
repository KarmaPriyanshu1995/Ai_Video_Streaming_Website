const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';
const TIMEOUT_MS = 15_000;

export function resolveMediaUrl(pathOrUrl?: string) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function send<T>(url: string, opts: RequestInit): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, TIMEOUT_MS);
  opts.signal?.addEventListener('abort', cancel, { once: true });
  try {
    const res = await fetch(url, { ...opts, cache: 'no-store', signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || 'Request failed', res.status);
    return data as T;
  } catch (err) {
    if (err instanceof ApiError || opts.signal?.aborted) throw err;
    throw new ApiError('Could not reach the server. Please try again.', 0);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', cancel);
  }
}

/** Goes through this site's own address, so the browser adds the HttpOnly session cookie. */
export function adminFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  return send<T>(path, {
    ...opts,
    credentials: 'same-origin',
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      'X-Requested-With': 'storyloom',
      ...(opts.headers || {}),
    },
  });
}

export async function signIn(email: string, password: string) {
  const { token, user } = await send<{ token: string; user: { role: string } }>(
    `${API_BASE}/api/auth/login`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    },
  );
  if (user.role !== 'admin') throw new ApiError('Admin privileges required', 403);
  await adminFetch('/api/auth/session', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export const signOut = () => adminFetch('/api/auth/session', { method: 'DELETE' });
