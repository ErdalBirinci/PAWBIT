// PAWBIT web API client. All state is server-authoritative; this module only
// transports requests and turns error payloads into typed ApiError instances.

export class ApiError extends Error {
  status: number;
  code: string;
  data: any;

  constructor(status: number, message: string, code = 'error', data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

import { normalizeLocale, translate, type Locale } from './i18n';

export const API_BASE: string = (import.meta as any).env?.VITE_API_BASE || '';
const BASE = API_BASE;
const TOKEN_KEY = 'pawbit-session-token';

/** Stored bearer token used as a fallback when third-party cookies are blocked (cross-site builds only). */
export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage can be unavailable in private mode */
  }
}

export function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function uiLocale(): Locale {
  try {
    const raw = (typeof localStorage !== 'undefined' && localStorage.getItem('pawbit-locale')) || (typeof navigator !== 'undefined' ? navigator.language : '') || 'en';
    return normalizeLocale(raw);
  } catch {
    return 'en';
  }
}

export interface ApiOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** Explicit bearer token (used by tests/tools; the web app relies on the httpOnly cookie). */
  token?: string;
  headers?: Record<string, string>;
}

export async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers || {}) };
  const locale = uiLocale();
  headers['X-Pawbit-Locale'] = locale;
  headers['Accept-Language'] = locale;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  // Login and register start a fresh session, so never send a stale stored token with them.
  const stored = path === '/auth/login' || path === '/auth/register' ? null : getAuthToken();
  const token = opts.token || stored;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'include',
      signal: opts.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err;
    const offline: Record<string, string> = {
      en: 'Cannot reach the PAWBIT server. Check your connection and try again.',
      fi: 'PAWBIT-palvelimeen ei saada yhteyttä. Tarkista verkkoyhteytesi ja yritä uudelleen.',
      tr: 'PAWBIT sunucusuna ulaşılamıyor. Bağlantınızı kontrol edip tekrar deneyin.',
      de: 'Der PAWBIT-Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.',
      fr: 'Impossible de joindre le serveur PAWBIT. Vérifiez votre connexion et réessayez.',
      es: 'No se puede conectar con el servidor de PAWBIT. Comprueba tu conexión e inténtalo de nuevo.',
    };
    throw new ApiError(0, offline[locale] || offline.en, 'network');
  }

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    const message = (data && (data.error || data.message)) || translate(uiLocale(), 'api.requestFailed', { status: res.status });
    throw new ApiError(res.status, message, data?.code || 'error', data);
  }
  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return translate(uiLocale(), 'api.genericError');
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}
