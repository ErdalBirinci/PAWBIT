import type { Locale, LocaleBundle } from '../i18n';
import type { InfoContent } from './info';
import { ABOUT_HELP } from './aboutHelp';
import { CONTACT_ACC } from './contactAcc';
import { LEGAL_PAGES } from './legalContent';

export const INFO_CONTENT: Record<Locale, InfoContent> = Object.fromEntries(
  (['en', 'fi', 'tr', 'de', 'fr', 'es'] as Locale[]).map((loc) => [
    loc,
    {
      about: ABOUT_HELP[loc].about,
      help: ABOUT_HELP[loc].help,
      accessibility: CONTACT_ACC[loc].accessibility,
      contact: CONTACT_ACC[loc].contact,
      ...LEGAL_PAGES[loc],
    },
  ]),
) as Record<Locale, InfoContent>;

export default {} as LocaleBundle;
