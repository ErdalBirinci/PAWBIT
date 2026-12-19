// Engine locale context and locale-aware collection helpers.
export type EngineLocale = 'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es';

export const ENGINE_LOCALES: EngineLocale[] = ['en', 'fi', 'tr', 'de', 'fr', 'es'];

export function normalizeEngineLocale(input: string | null | undefined): EngineLocale {
  const code = (input || 'en').trim().slice(0, 2).toLowerCase();
  return (ENGINE_LOCALES as string[]).includes(code) ? (code as EngineLocale) : 'en';
}

let currentLocale: EngineLocale = 'en';

/** Set the process-wide UI locale. Servers must not call this; pass an explicit locale to localizers instead. */
export function setEngineLocale(input: string | null | undefined): void {
  currentLocale = normalizeEngineLocale(input);
}

export function getEngineLocale(): EngineLocale {
  return currentLocale;
}

/** Array proxy that returns localized copies for reads/iteration while keeping the raw source untouched. */
export function localizedArray<T>(source: T[], localize: (item: T, locale: EngineLocale) => T): T[] {
  return new Proxy(source, {
    get(target, prop, receiver) {
      const locale = getEngineLocale();
      if (locale !== 'en' && typeof prop === 'string' && /^\d+$/.test(prop)) {
        const index = Number(prop);
        if (index < target.length) return localize(target[index], locale);
      }
      if (locale !== 'en' && prop === Symbol.iterator) {
        return function* localizedIterator() {
          for (let i = 0; i < target.length; i++) yield localize(target[i], locale);
        };
      }
      const value = Reflect.get(target, prop, target);
      if (typeof value === 'function') return value.bind(receiver);
      return value;
    },
  });
}

/** Record proxy that localizes values on lookup (including Object.entries/values and spread). */
export function localizedRecord<T>(source: Record<string, T>, localize: (item: T, locale: EngineLocale) => T): Record<string, T> {
  return new Proxy(source, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(target, prop)) {
        const locale = getEngineLocale();
        return locale === 'en' ? target[prop] : localize(target[prop], locale);
      }
      return Reflect.get(target, prop, receiver);
    },
    getOwnPropertyDescriptor(target, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(target, prop);
      if (!desc || typeof prop !== 'string' || !Object.prototype.hasOwnProperty.call(target, prop)) return desc;
      const locale = getEngineLocale();
      return { ...desc, value: locale === 'en' ? target[prop] : localize(target[prop], locale) };
    },
  });
}
