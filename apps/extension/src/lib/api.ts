// Bearer-token API client for the PAWBIT server. The extension never holds AI or
// payment keys — it only talks to the user's configured PAWBIT API server.
import { DEFAULT_API_BASE, getPrefs, normalizeBase, rawGet, rawSet } from './storage';
import type {
  ActionResponse,
  ChatResponse,
  ChatThread,
  InventoryData,
  MeData,
  NotificationsData,
  PetDetail,
  PetsResponse,
  QuestsData,
} from './types';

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

export function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

async function baseUrl(override?: string): Promise<string> {
  if (override && normalizeBase(override)) return normalizeBase(override);
  const prefs = await getPrefs();
  return normalizeBase(prefs.apiBase) || DEFAULT_API_BASE;
}

export async function publicRequest<T = any>(apiBase: string, method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const base = normalizeBase(apiBase) || DEFAULT_API_BASE;
  let res: Response;
  try {
    res = await fetch(`${base}/api${path}`, {
      method,
      headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, `Cannot reach the PAWBIT server at ${base}. Check that it is running and the server URL is correct.`, 'network');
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
    const message = (data && (data.error || data.message)) || `Request failed (${res.status})`;
    throw new ApiError(res.status, message, data?.code || 'error', data);
  }
  return data as T;
}

export async function apiRequest<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string; apiBase?: string; signal?: AbortSignal } = {},
): Promise<T> {
  let token = opts.token;
  if (!token) {
    const data = await rawGet(['token']);
    token = data.token || undefined;
  }
  if (!token) throw new ApiError(401, 'Not signed in.', 'no_token');
  const base = await baseUrl(opts.apiBase);
  let res: Response;
  try {
    res = await fetch(`${base}/api${path}`, {
      method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, `Cannot reach the PAWBIT server at ${base}. Check your connection and server URL.`, 'network');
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
  if (res.status === 401) {
    // Session expired or revoked: drop the cached credentials and let the UI ask to sign in again.
    await rawSet({ token: null, me: null, lastSyncError: 'Your session ended. Please sign in again.' });
    const message = (data && (data.error || data.message)) || 'Your session ended. Please sign in again.';
    throw new ApiError(401, message, data?.code || 'unauthorized', data);
  }
  if (!res.ok) {
    const message = (data && (data.error || data.message)) || `Request failed (${res.status})`;
    throw new ApiError(res.status, message, data?.code || 'error', data);
  }
  return data as T;
}

// ── Typed endpoint helpers ──────────────────────────────────────────────

export interface AuthResult extends MeData {
  token: string;
}

export async function apiLogin(apiBase: string, email: string, password: string): Promise<AuthResult> {
  return publicRequest<AuthResult>(apiBase, 'POST', '/auth/login', {
    email: email.trim().toLowerCase(),
    password,
    deviceKind: 'extension',
    deviceName: 'Chrome Extension',
    timezone: timezone(),
  });
}

export async function apiRegister(
  apiBase: string,
  email: string,
  password: string,
  displayName?: string,
  consent?: { acceptTerms: boolean; acceptPrivacy: boolean; ageBand: 'adult' | 'minor16' | 'minor13' | 'underage'; parentalConsent?: boolean },
): Promise<AuthResult> {
  return publicRequest<AuthResult & { emailVerification?: { devVerificationUrl?: string } }>(apiBase, 'POST', '/auth/register', {
    email: email.trim().toLowerCase(),
    password,
    displayName: displayName?.trim() || undefined,
    deviceKind: 'extension',
    deviceName: 'Chrome Extension',
    timezone: timezone(),
    acceptTerms: consent?.acceptTerms === true,
    acceptPrivacy: consent?.acceptPrivacy === true,
    ageBand: consent?.ageBand,
    parentalConsent: consent?.ageBand === 'minor13' ? consent?.parentalConsent === true : undefined,
  });
}

export async function apiLogout(token: string, apiBase: string): Promise<void> {
  if (!token) return;
  try {
    // Send the bearer token so the server revokes this exact session, not only the local cache.
    const base = normalizeBase(apiBase) || DEFAULT_API_BASE;
    await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
  } catch {
    /* the local session is cleared regardless */
  }
}

export const apiMe = () => apiRequest<MeData>('/auth/me');
export const apiPets = () => apiRequest<PetsResponse>('/pets');
export const apiPet = (petId: string) => apiRequest<Omit<PetDetail, 'fetchedAt'>>(`/pets/${encodeURIComponent(petId)}`);
export const apiInventory = () => apiRequest<InventoryData>('/inventory');
export const apiQuests = () => apiRequest<Omit<QuestsData, 'fetchedAt'>>('/quests');
export const apiNotifications = () => apiRequest<Omit<NotificationsData, 'fetchedAt'>>('/notifications');
export const apiClaimQuest = (questId: string) => apiRequest(`/quests/${encodeURIComponent(questId)}/claim`, { method: 'POST', body: {} });
export const apiMarkNotificationRead = (id: number) => apiRequest(`/notifications/${id}/read`, { method: 'POST', body: {} });
export const apiMarkAllNotificationsRead = () => apiRequest('/notifications/read-all', { method: 'POST', body: {} });

export function apiCareAction(petId: string, action: string, extra: { foodId?: string; itemId?: string } = {}) {
  return apiRequest<ActionResponse>(`/pets/${encodeURIComponent(petId)}/actions`, { method: 'POST', body: { action, ...extra } });
}

export const apiChatThread = (petId: string) => apiRequest<ChatThread>(`/pets/${encodeURIComponent(petId)}/chat`);
export const apiChatSend = (petId: string, message: string) => apiRequest<ChatResponse>(`/pets/${encodeURIComponent(petId)}/chat`, { method: 'POST', body: { message } });
export const apiChatClear = (petId: string) => apiRequest(`/pets/${encodeURIComponent(petId)}/chat`, { method: 'DELETE' });

export function errorText(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
