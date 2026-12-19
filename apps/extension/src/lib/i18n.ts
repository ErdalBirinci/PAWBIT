// Extension i18n: flat key dictionaries for the sign-in flow, popup, side panel,
// options page, floating companion and background notifications.
import common from './locales/common';
import popup from './locales/popup';
import sidepanel from './locales/sidepanel';
import options from './locales/options';
import content from './locales/content';
import background from './locales/background';

export type Locale = 'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es';

export const LOCALES: { code: Locale; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: 'EN' },
  { code: 'fi', label: 'Suomi', flag: 'FI' },
  { code: 'tr', label: 'Türkçe', flag: 'TR' },
  { code: 'de', label: 'Deutsch', flag: 'DE' },
  { code: 'fr', label: 'Français', flag: 'FR' },
  { code: 'es', label: 'Español', flag: 'ES' },
];

export type LocaleBundle = Partial<Record<Locale, Record<string, string>>>;

function buildDicts(): Record<Locale, Record<string, string>> {
  const dicts: Record<Locale, Record<string, string>> = { en: {}, fi: {}, tr: {}, de: {}, fr: {}, es: {} };
  for (const bundle of [common, popup, sidepanel, options, content, background] as LocaleBundle[]) {
    for (const loc of Object.keys(dicts) as Locale[]) {
      if (bundle[loc]) Object.assign(dicts[loc], bundle[loc]);
    }
  }
  return dicts;
}

const DICTS = buildDicts();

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

export type TFunction = (key: string, vars?: Record<string, string | number>) => string;

export function makeT(locale: Locale): TFunction {
  return (key, vars) => translate(locale, key, vars);
}
