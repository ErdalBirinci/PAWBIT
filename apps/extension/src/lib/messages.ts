// Typed messages between the extension UI pages (popup, side panel, content
// script) and the background service worker.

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
  try {
    const res = (await chrome.runtime.sendMessage(message)) as BackgroundResponse<T> | undefined;
    if (!res) return { ok: false, error: 'The PAWBIT background worker did not respond.', code: 'no_response' };
    return res;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Extension background is unavailable.', code: 'no_receiver' };
  }
}
