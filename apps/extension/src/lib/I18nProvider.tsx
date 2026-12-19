import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { makeT, type Locale, type TFunction } from './i18n';

const I18nContext = createContext<TFunction>(makeT('en'));

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = useMemo(() => makeT(locale), [locale]);
  return <I18nContext.Provider value={t}>{children}</I18nContext.Provider>;
}

export function useT(): TFunction {
  return useContext(I18nContext);
}
