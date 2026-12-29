import { ApiResponse } from '@smart-school/contracts';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4000/ws';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string
  ) {
    super(message);
  }
}

export function getApiBase(): string {
  return API_BASE;
}

export function getWsUrl(token: string): string {
  const sep = WS_BASE.includes('?') ? '&' : '?';
  return `${WS_BASE}${sep}token=${encodeURIComponent(token)}`;
}

const STORAGE_ACCESS = 'smart_school_access_token';
const STORAGE_REFRESH = 'smart_school_refresh_token';

export function getStoredTokens(): { access: string | null; refresh: string | null } {
  if (typeof window === 'undefined') return { access: null, refresh: null };
  return {
    access: window.sessionStorage.getItem(STORAGE_ACCESS),
    refresh: window.sessionStorage.getItem(STORAGE_REFRESH)
  };
}

export function setStoredTokens(access: string, refresh: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(STORAGE_ACCESS, access);
  window.sessionStorage.setItem(STORAGE_REFRESH, refresh);
}

export function clearStoredTokens(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(STORAGE_ACCESS);
  window.sessionStorage.removeItem(STORAGE_REFRESH);
}

type WakeupListener = (waking: boolean) => void;
const wakeupListeners = new Set<WakeupListener>();

export function subscribeWakeupState(fn: WakeupListener): () => void {
  wakeupListeners.add(fn);
  return () => wakeupListeners.delete(fn);
}

function notifyWakeup(waking: boolean) {
  for (const fn of wakeupListeners) fn(waking);
}

async function rawFetch(path: string, init: RequestInit): Promise<Response> {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  return fetch(url, init);
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    skipAuth?: boolean;
  } = {}
): Promise<T> {
  const tokens = getStoredTokens();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {})
  };
  if (!options.skipAuth && tokens.access) {
    headers.Authorization = `Bearer ${tokens.access}`;
  }

  const reqInit: RequestInit = {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  };

  let res: Response;
  try {
    res = await rawFetch(path, reqInit);
    if (res.status === 502 || res.status === 503) {
      notifyWakeup(true);
      await new Promise((r) => setTimeout(r, 2500));
      res = await rawFetch(path, reqInit);
      notifyWakeup(false);
    }
  } catch {
    notifyWakeup(true);
    await new Promise((r) => setTimeout(r, 2000));
    try {
      res = await rawFetch(path, reqInit);
      notifyWakeup(false);
    } catch {
      notifyWakeup(false);
      throw new ApiClientError(
        0,
        'NETWORK_UNAVAILABLE',
        'Backend service is waking up or unreachable. Please retry in a few seconds.'
      );
    }
  }

  // Handle transparent refresh token rotation on 401
  if (res.status === 401 && !options.skipAuth && tokens.refresh) {
    try {
      const refreshRes = await rawFetch('/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: tokens.refresh })
      });
      if (refreshRes.ok) {
        const refEnvelope = (await refreshRes.json()) as ApiResponse<{
          access_token: string;
          refresh_token: string;
        }>;
        if (refEnvelope.data) {
          setStoredTokens(refEnvelope.data.access_token, refEnvelope.data.refresh_token);
          headers.Authorization = `Bearer ${refEnvelope.data.access_token}`;
          res = await rawFetch(path, { ...reqInit, headers });
        }
      } else {
        clearStoredTokens();
      }
    } catch {
      clearStoredTokens();
    }
  }

  const json = (await res.json()) as ApiResponse<T>;
  if (!res.ok || (json.errors && json.errors.length > 0)) {
    const firstErr = json.errors?.[0];
    throw new ApiClientError(
      res.status,
      firstErr?.code ?? 'REQUEST_FAILED',
      firstErr?.message ?? `Request failed (${res.status})`,
      json.request_id
    );
  }
  return json.data as T;
}
