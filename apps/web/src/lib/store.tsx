import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setEngineLocale } from '@pawbit/engine';
import { API_BASE, api, ApiError, errorMessage, setAuthToken } from './api';
import { normalizeLocale, translate, type Locale } from './i18n';

export interface Me {
  user: { id: string; email: string; displayName: string; role: string; emailVerified: boolean; createdAt?: number };
  profile: { bio: string; timezone: string; locale: string; theme: string; discoverable: number };
  settings: Record<string, any>;
  wallet: { coins: number; gems: number };
  tier: 'free' | 'premium';
  entitlements: Record<string, any>;
  unreadNotifications?: any[];
  features?: { aiConfigured?: boolean; stripeConfigured?: boolean; devBilling?: boolean; emailMode?: string };
}

export interface ToastItem {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error' | 'achievement';
  title?: string;
}

interface AppContextValue {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<Me | null>;
  setMe: (me: Me | null) => void;
  login: (email: string, password: string) => Promise<Me>;
  register: (input: {
    email: string;
    password: string;
    displayName?: string;
    acceptTerms: boolean;
    acceptPrivacy: boolean;
    ageBand: 'adult' | 'minor16' | 'minor13';
    parentalConsent?: boolean;
  }) => Promise<{ me: Me; raw: any }>;
  logout: () => Promise<void>;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  toasts: ToastItem[];
  toast: (message: string, kind?: ToastItem['kind'], title?: string) => void;
  dismissToast: (id: number) => void;
  track: (name: string, props?: Record<string, unknown>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMeState] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('pawbit-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [locale, setLocaleState] = useState<Locale>(() => normalizeLocale(localStorage.getItem('pawbit-locale') || (navigator.language || 'en')));
  setEngineLocale(locale);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(1);

  const setMe = useCallback((next: Me | null) => {
    setMeState(next);
    if (!next) setAuthToken(null);
    if (next?.profile?.theme === 'light' || next?.profile?.theme === 'dark') {
      const saved = localStorage.getItem('pawbit-theme');
      if (!saved) setThemeState(next.profile.theme);
    }
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((list) => list.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastItem['kind'] = 'info', title?: string) => {
      const id = toastId.current++;
      setToasts((list) => [...list.slice(-3), { id, message, kind, title }]);
      window.setTimeout(() => dismissToast(id), kind === 'error' ? 6500 : 4800);
    },
    [dismissToast],
  );

  const refresh = useCallback(async () => {
    try {
      const data = await api<Me>('/auth/me');
      setMe(data);
      return data;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setMeState(null);
        return null;
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [setMe]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#120E2B' : '#FFF8EE');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    setEngineLocale(locale);
  }, [locale]);

  const setTheme = useCallback(
    (next: 'dark' | 'light') => {
      setThemeState(next);
      localStorage.setItem('pawbit-theme', next);
      if (me) {
        api('/auth/account/profile', { method: 'PATCH', body: { theme: next } }).catch(() => undefined);
      }
    },
    [me],
  );

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [setTheme, theme]);

  const login = useCallback(
    async (email: string, password: string) => {
      const raw = await api<any>('/auth/login', {
        body: {
          email,
          password,
          timezone: timezone(),
          deviceName: navigator.userAgent.includes('Chrome') ? 'Chrome browser' : 'Web browser',
          // Cross-site builds ask for a bearer token so sign-in also works when third-party cookies are blocked.
          ...(API_BASE ? { sessionTransport: 'bearer' } : {}),
        },
      });
      const { token: sessionToken, ...payload } = raw || {};
      if (sessionToken) setAuthToken(sessionToken);
      const next: Me = { ...payload };
      setMe(next);
      if (next.profile?.locale) setLocaleState(normalizeLocale(next.profile.locale));
      return next;
    },
    [setMe],
  );

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName?: string;
      acceptTerms: boolean;
      acceptPrivacy: boolean;
      ageBand: 'adult' | 'minor16' | 'minor13';
      parentalConsent?: boolean;
    }) => {
      const raw = await api<any>('/auth/register', {
        body: {
          ...input,
          timezone: timezone(),
          ...(API_BASE ? { sessionTransport: 'bearer' } : {}),
        },
      });
      const { token: sessionToken, ...payload } = raw || {};
      if (sessionToken) setAuthToken(sessionToken);
      const next: Me = { ...payload };
      // The caller navigates to the verify-email page before setting the session user.
      // Setting `me` here lets the PublicOnly guard redirect /register to /dashboard first.
      return { me: next, raw: payload };
    },
    [setMe],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { body: {} });
    } catch {
      /* session may already be gone */
    }
    setAuthToken(null);
    setMeState(null);
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      localStorage.setItem('pawbit-locale', next);
      if (me) {
        api('/auth/account/profile', { method: 'PATCH', body: { locale: next } }).catch(() => undefined);
      }
    },
    [me],
  );

  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);

  const track = useCallback((name: string, props?: Record<string, unknown>) => {
    // Optional analytics are opt-in only. Nothing is sent unless the account has switched it on.
    if (!me || Number(me.settings?.analytics_opt_in) !== 1) return;
    api('/analytics/events', { body: { name, props: props || {} } }).catch(() => undefined);
  }, [me]);

  const value = useMemo<AppContextValue>(
    () => ({
      me,
      loading,
      refresh,
      setMe,
      login,
      register,
      logout,
      theme,
      setTheme,
      toggleTheme,
      locale,
      setLocale,
      t,
      toasts,
      toast,
      dismissToast,
      track,
    }),
    [me, loading, refresh, setMe, login, register, logout, theme, setTheme, toggleTheme, locale, setLocale, t, toasts, toast, dismissToast, track],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

/** Small helper for pages that load async data: exposes data, error, loading and reload(). */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    loaderRef
      .current()
      .then((res) => {
        if (alive) setData(res);
      })
      .catch((err) => {
        if (alive) setError(errorMessage(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((x) => x + 1), []);
  const setDataOptimistic = useCallback((next: React.SetStateAction<T | null>) => setData(next), []);
  return { data, error, loading, reload, setData: setDataOptimistic };
}
