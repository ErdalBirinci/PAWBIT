// Lightweight i18n: flat key dictionaries with English fallback, locale-aware
// number/date formatting helpers and a persisted language selector.

export type Locale = 'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es';

export const LOCALES: { code: Locale; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: 'EN' },
  { code: 'fi', label: 'Suomi', flag: 'FI' },
  { code: 'tr', label: 'Türkçe', flag: 'TR' },
  { code: 'de', label: 'Deutsch', flag: 'DE' },
  { code: 'fr', label: 'Français', flag: 'FR' },
  { code: 'es', label: 'Español', flag: 'ES' },
];

type LocaleBundle = Partial<Record<Locale, Record<string, string>>>;
const localeModules = import.meta.glob<{ default: LocaleBundle }>('./locales/*.ts', { eager: true });
const DICTS: Record<Locale, Record<string, string>> = { en: {}, fi: {}, tr: {}, de: {}, fr: {}, es: {} };
for (const mod of Object.values(localeModules)) {
  const bundle = mod.default || {};
  for (const loc of Object.keys(DICTS) as Locale[]) {
    if (bundle[loc]) Object.assign(DICTS[loc], bundle[loc]);
  }
}

export type { LocaleBundle };

export function normalizeLocale(input: string | null | undefined): Locale {
  const code = (input || 'en').slice(0, 2).toLowerCase();
  return (['en', 'fi', 'tr', 'de', 'fr', 'es'] as string[]).includes(code) ? (code as Locale) : 'en';
}

export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  let str = DICTS[locale]?.[key] ?? DICTS.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

const INTL_LOCALE: Record<Locale, string> = { en: 'en-US', fi: 'fi-FI', tr: 'tr-TR', de: 'de-DE', fr: 'fr-FR', es: 'es-ES' };

export function formatDate(ts: number | string | Date, locale: Locale = 'en', opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }): string {
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[locale] || 'en-US', opts).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleDateString();
  }
}

export function formatRelative(ts: number, locale: Locale = 'en', now = Date.now()): string {
  const diffSec = Math.round((ts - now) / 1000);
  const abs = Math.abs(diffSec);
  try {
    const rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[locale] || 'en-US', { numeric: 'auto' });
    if (abs < 60) return rtf.format(diffSec, 'second');
    if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
    return rtf.format(Math.round(diffSec / 86400), 'day');
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
