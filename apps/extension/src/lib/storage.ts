import { normalizeLocale, type Locale } from './i18n';
import type { InventoryData, MeData, NotificationsData, PetDetail, PetsResponse, QuestsData } from './types';

// Store builds inject these at bundle time; local development builds keep the localhost defaults.
declare const __PAWBIT_DEFAULT_API_BASE__: string | undefined;
declare const __PAWBIT_DEFAULT_APP_BASE__: string | undefined;

const BUILD_DEFAULT_API_BASE =
  typeof __PAWBIT_DEFAULT_API_BASE__ === 'string' && __PAWBIT_DEFAULT_API_BASE__
    ? __PAWBIT_DEFAULT_API_BASE__
    : 'http://localhost:8787';
const BUILD_DEFAULT_APP_BASE =
  typeof __PAWBIT_DEFAULT_APP_BASE__ === 'string' && __PAWBIT_DEFAULT_APP_BASE__
    ? __PAWBIT_DEFAULT_APP_BASE__
    : 'http://localhost:5173';

export const DEFAULT_API_BASE = BUILD_DEFAULT_API_BASE;
export const DEFAULT_APP_BASE = BUILD_DEFAULT_APP_BASE;

export type OverlaySize = 'small' | 'medium' | 'large';
export type AnimRate = 'calm' | 'normal' | 'lively';

export interface NotifPrefs {
  reminders: boolean;
  achievements: boolean;
  events: boolean;
  social: boolean;
  browserGreeting: boolean;
}

export interface Prefs {
  apiBase: string;
  appBase: string;
  locale: Locale;
  overlayEnabled: boolean;
  excludedSites: string[];
  size: OverlaySize;
  opacity: number;
  animRate: AnimRate;
  pageAware: boolean;
  /** Last dragged position in viewport coordinates (right/bottom anchored). */
  position: { right: number; bottom: number } | null;
  notif: NotifPrefs;
}

/** Sites where the floating companion is never injected: Chrome pages, webmail, banking, wallets and password managers. */
export const SENSITIVE_SITES: string[] = [
  'chrome.google.com', 'chromewebstore.google.com',
  'accounts.google.com', 'mail.google.com', 'outlook.live.com', 'outlook.office.com', 'login.microsoftonline.com', 'proton.me', 'mail.yahoo.com', 'icloud.com',
  'paypal.com', 'wise.com', 'revolut.com', 'coinbase.com', 'binance.com',
  '1password.com', 'lastpass.com', 'bitwarden.com', 'dashlane.com',
];

export const DEFAULT_PREFS: Prefs = {
  apiBase: DEFAULT_API_BASE,
  appBase: DEFAULT_APP_BASE,
  locale: 'en',
  overlayEnabled: false,
  excludedSites: [...SENSITIVE_SITES],
  size: 'medium',
  opacity: 0.95,
  animRate: 'normal',
  pageAware: true,
  position: null,
  notif: { reminders: true, achievements: true, events: true, social: true, browserGreeting: true },
};

export interface ExtSnapshot {
  token: string | null;
  prefs: Prefs;
  me: MeData | null;
  pets: PetsResponse['pets'];
  activePetId: string | null;
  activePet: PetDetail | null;
  inventory: InventoryData | null;
  quests: QuestsData | null;
  notifications: NotificationsData | null;
  lastSyncAt: number | null;
  lastSyncError: string | null;
  panelTab: string | null;
}

const SNAPSHOT_KEYS: (keyof ExtSnapshot)[] = [
  'token',
  'prefs',
  'me',
  'pets',
  'activePetId',
  'activePet',
  'inventory',
  'quests',
  'notifications',
  'lastSyncAt',
  'lastSyncError',
  'panelTab',
];

export function normalizeBase(url: string): string {
  const trimmed = (url || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (u.username || u.password) return '';
    // Never send the bearer token over plaintext HTTP to a remote host; HTTP is allowed only for local development.
    const localHost = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (u.protocol === 'http:' && !localHost) return '';
    if (u.pathname && u.pathname !== '/' && u.pathname !== '') return '';
    if (u.search || u.hash) return '';
    return u.origin;
  } catch {
    return '';
  }
}

export function mergePrefs(raw: Partial<Prefs> | undefined | null): Prefs {
  const r = raw || {};
  return {
    ...DEFAULT_PREFS,
    ...r,
    apiBase: normalizeBase(r.apiBase || '') || DEFAULT_API_BASE,
    appBase: normalizeBase(r.appBase || '') || DEFAULT_APP_BASE,
    locale: normalizeLocale(r.locale),
    excludedSites: Array.isArray(r.excludedSites) ? r.excludedSites.map((s) => String(s).trim().toLowerCase()).filter(Boolean) : [...DEFAULT_PREFS.excludedSites],
    size: r.size === 'small' || r.size === 'large' ? r.size : 'medium',
    opacity: typeof r.opacity === 'number' ? Math.max(0.3, Math.min(1, r.opacity)) : DEFAULT_PREFS.opacity,
    animRate: r.animRate === 'calm' || r.animRate === 'lively' ? r.animRate : 'normal',
    position: r.position && typeof r.position.right === 'number' && typeof r.position.bottom === 'number' ? r.position : null,
    notif: { ...DEFAULT_PREFS.notif, ...(r.notif || {}) },
  };
}

export async function rawGet(keys: string[]): Promise<Record<string, any>> {
  return (await chrome.storage.local.get(keys)) as Record<string, any>;
}

export async function rawSet(values: Record<string, unknown>): Promise<void> {
  await chrome.storage.local.set(values);
}

export async function getSnapshot(): Promise<ExtSnapshot> {
  const data = await rawGet(SNAPSHOT_KEYS as string[]);
  return {
    token: data.token || null,
    prefs: mergePrefs(data.prefs),
    me: data.me || null,
    pets: Array.isArray(data.pets) ? data.pets : [],
    activePetId: data.activePetId || null,
    activePet: data.activePet || null,
    inventory: data.inventory || null,
    quests: data.quests || null,
    notifications: data.notifications || null,
    lastSyncAt: data.lastSyncAt || null,
    lastSyncError: data.lastSyncError || null,
    panelTab: data.panelTab || null,
  };
}

export async function getPrefs(): Promise<Prefs> {
  const data = await rawGet(['prefs']);
  return mergePrefs(data.prefs);
}

export async function savePrefs(patch: Partial<Prefs>): Promise<Prefs> {
  const current = await getPrefs();
  const next = mergePrefs({ ...current, ...patch, notif: { ...current.notif, ...(patch.notif || {}) } });
  await rawSet({ prefs: next });
  return next;
}

export async function ensureDefaults(): Promise<void> {
  const data = await rawGet(['prefs']);
  if (!data.prefs) {
    await rawSet({ prefs: DEFAULT_PREFS });
    return;
  }
  const merged = mergePrefs(data.prefs);
  if (JSON.stringify(merged) !== JSON.stringify(data.prefs)) await rawSet({ prefs: merged });
}

export async function clearAuthCache(): Promise<void> {
  await chrome.storage.local.remove(['token', 'me', 'pets', 'activePetId', 'activePet', 'inventory', 'quests', 'notifications', 'lastSyncAt', 'lastSyncError']);
  await rawSet({ me: null, pets: [], activePetId: null, activePet: null, inventory: null, quests: null, notifications: null });
}

export function isSnapshotKey(key: string): boolean {
  return (SNAPSHOT_KEYS as string[]).includes(key);
}

/** Hostname exclusion match: plain hostnames also cover their subdomains; `*.example.com` works too. */
export function isExcluded(hostname: string, patterns: string[]): boolean {
  const host = (hostname || '').toLowerCase();
  if (!host) return true;
  for (const s of SENSITIVE_SITES) {
    if (host === s || host.endsWith(`.${s}`)) return true;
  }
  for (const raw of patterns || []) {
    let p = raw.trim().toLowerCase();
    if (!p || p.startsWith('#')) continue;
    if (p.startsWith('*.')) p = p.slice(2);
    p = p.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!p) continue;
    if (host === p || host.endsWith(`.${p}`)) return true;
  }
  return false;
}

/** Tracks which tab-local overlay state should show. */
export function overlayActive(snapshot: Pick<ExtSnapshot, 'token' | 'prefs' | 'activePet'>, hostname: string): boolean {
  return !!(snapshot.token && snapshot.prefs.overlayEnabled && snapshot.activePet && !isExcluded(hostname, snapshot.prefs.excludedSites));
}
