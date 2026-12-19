// Typed messages between the extension UI pages (popup, side panel, content
// script) and the background service worker.
import { makeT, normalizeLocale } from './i18n';
import { getPrefs } from './storage';

export type BackgroundMessage =
  | { type: 'LOGIN'; email: string; password: string; apiBase?: string }
  | {
      type: 'REGISTER';
      email: string;
      password: string;
      displayName?: string;
      apiBase?: string;
      acceptTerms: boolean;
      acceptPrivacy: boolean;
      ageBand: 'adult' | 'minor16' | 'minor13' | 'underage';
      parentalConsent?: boolean;
    }
  | { type: 'LOGOUT' }
  | { type: 'SYNC'; force?: boolean }
  | { type: 'CARE_ACTION'; action: string; foodId?: string; itemId?: string }
  | { type: 'SET_ACTIVE_PET'; petId: string }
  | { type: 'OPEN_WEB'; path: string }
  | { type: 'OPEN_SIDE_PANEL'; tab?: string }
  | { type: 'OPEN_OPTIONS' }
  | { type: 'REFRESH_OVERLAY' };

export interface BackgroundResponse<T = any> {
  ok: boolean;
  error?: string;
  code?: string;
  data?: T;
}

export async function sendToBackground<T = any>(message: BackgroundMessage): Promise<BackgroundResponse<T>> {
  let t = makeT('en');
  try {
    const prefs = await getPrefs();
    t = makeT(normalizeLocale(prefs.locale));
  } catch {
    /* storage unavailable: keep English fallback */
  }
  try {
    const res = (await chrome.runtime.sendMessage(message)) as BackgroundResponse<T> | undefined;
    if (!res) return { ok: false, error: t('bg.msg.noResponse'), code: 'no_response' };
    return res;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : t('bg.msg.unavailable'), code: 'no_receiver' };
  }
}
