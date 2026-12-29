import * as SecureStore from 'expo-secure-store';
import { ApiResponse } from '@smart-school/contracts';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/v1';
const WS_BASE = process.env.EXPO_PUBLIC_WS_URL ?? 'ws://localhost:4000/ws';

const KEY_ACCESS = 'smart_school_access';
const KEY_REFRESH = 'smart_school_refresh';

export function getMobileWsUrl(token: string): string {
  const sep = WS_BASE.includes('?') ? '&' : '?';
  return `${WS_BASE}${sep}token=${encodeURIComponent(token)}`;
}

export async function saveTokens(access: string, refresh: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_ACCESS, access);
  await SecureStore.setItemAsync(KEY_REFRESH, refresh);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY_ACCESS);
}

export async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_ACCESS);
  await SecureStore.deleteItemAsync(KEY_REFRESH);
}

export async function mobileApiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string>; skipAuth?: boolean } = {}
): Promise<T> {
  const access = options.skipAuth ? null : await SecureStore.getItemAsync(KEY_ACCESS);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {})
  };
  if (access) headers.Authorization = `Bearer ${access}`;

  let res = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  if (res.status === 401 && !options.skipAuth) {
    const refresh = await SecureStore.getItemAsync(KEY_REFRESH);
    if (refresh) {
      const refRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh })
      });
      if (refRes.ok) {
        const refJson = (await refRes.json()) as ApiResponse<{
          access_token: string;
          refresh_token: string;
        }>;
        if (refJson.data) {
          await saveTokens(refJson.data.access_token, refJson.data.refresh_token);
          headers.Authorization = `Bearer ${refJson.data.access_token}`;
          res = await fetch(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`, {
            method: options.method ?? 'GET',
            headers,
            body: options.body !== undefined ? JSON.stringify(options.body) : undefined
          });
        }
      } else {
        await clearTokens();
      }
    }
  }

  const json = (await res.json()) as ApiResponse<T>;
  if (!res.ok || (json.errors && json.errors.length > 0)) {
    throw new Error(json.errors?.[0]?.message ?? `Request failed (${res.status})`);
  }
  return json.data as T;
}
