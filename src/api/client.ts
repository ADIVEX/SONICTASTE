import { handleFallbackRequest } from './fallback';

const TOKEN_KEY = 'sonicwave_token';
const CLIENT_ID_KEY = 'sonicwave_client_id';

export function getClientId(): string {
  let cid = localStorage.getItem(CLIENT_ID_KEY);
  if (!cid) {
    cid = `cli-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_ID_KEY, cid);
  }
  return cid;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Client-Id', getClientId());
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const res = await fetch(path, { ...options, headers });
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    // If static host (e.g., Vercel/GitHub Pages/Netlify) returns 404/405 or HTML, use browser engine
    if (res.status === 404 || res.status === 405 || !isJson) {
      return await handleFallbackRequest<T>(path, options, headers);
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err: any) {
    // If backend is unreachable (e.g. static preview), fall back to browser engine
    if (err instanceof TypeError || err?.name === 'TypeError') {
      return await handleFallbackRequest<T>(path, options, headers);
    }
    throw err;
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatListeners(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
  return String(count);
}
