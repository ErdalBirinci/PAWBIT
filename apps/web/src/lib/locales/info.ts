import type { LocaleBundle } from '../i18n';

export type InfoKind = 'about' | 'help' | 'privacy' | 'terms' | 'cookies' | 'accessibility' | 'contact';

export interface InfoSection {
  id?: string;
  heading: string;
  body: string[];
}

export interface InfoPage {
  title: string;
  intro: string;
  notice?: string;
  sections: InfoSection[];
}

export type InfoContent = Record<InfoKind, InfoPage>;

const bundle: LocaleBundle = {
  en: {
    'info.operator': 'Operator: {operator}',
    'info.contact': 'Contact:',
    'info.lastUpdated': 'Last updated {date}',
    'info.readyTitle': 'Ready to adopt a companion?',
    'info.readySub': 'Your first one is free.',
    'info.adoptCompanion': 'Adopt a companion',
    'info.cookies': 'Cookie Policy',
    'info.accessibility': 'Accessibility',
  },
  fi: {
    'info.operator': 'Ylläpitäjä: {operator}',
    'info.contact': 'Yhteystiedot:',
    'info.lastUpdated': 'Päivitetty viimeksi {date}',
    'info.readyTitle': 'Valmis adoptoimaan kumppanin?',
    'info.readySub': 'Ensimmäinen on ilmainen.',
    'info.adoptCompanion': 'Adoptoi kumppani',
    'info.cookies': 'Evästekäytäntö',
    'info.accessibility': 'Saavutettavuus',
  },
  tr: {
    'info.operator': 'İşletmeci: {operator}',
    'info.contact': 'İletişim:',
    'info.lastUpdated': 'Son güncelleme {date}',
    'info.readyTitle': 'Bir dost sahiplenmeye hazır mısın?',
    'info.readySub': 'İlki ücretsiz.',
    'info.adoptCompanion': 'Bir dost sahiplen',
    'info.cookies': 'Çerez Politikası',
    'info.accessibility': 'Erişilebilirlik',
  },
  de: {
    'info.operator': 'Betreiber: {operator}',
    'info.contact': 'Kontakt:',
    'info.lastUpdated': 'Zuletzt aktualisiert am {date}',
    'info.readyTitle': 'Bereit, einen Gefährten zu adoptieren?',
    'info.readySub': 'Der erste ist kostenlos.',
    'info.adoptCompanion': 'Gefährten adoptieren',
    'info.cookies': 'Cookie-Richtlinie',
    'info.accessibility': 'Barrierefreiheit',
  },
  fr: {
    'info.operator': 'Exploitant : {operator}',
    'info.contact': 'Contact :',
    'info.lastUpdated': 'Dernière mise à jour : {date}',
    'info.readyTitle': 'Prêt à adopter un compagnon ?',
    'info.readySub': 'Le premier est gratuit.',
    'info.adoptCompanion': 'Adopter un compagnon',
    'info.cookies': 'Politique de cookies',
    'info.accessibility': 'Accessibilité',
  },
  es: {
    'info.operator': 'Operador: {operator}',
    'info.contact': 'Contacto:',
    'info.lastUpdated': 'Última actualización: {date}',
    'info.readyTitle': '¿Listo para adoptar un compañero?',
    'info.readySub': 'El primero es gratis.',
    'info.adoptCompanion': 'Adoptar un compañero',
    'info.cookies': 'Política de cookies',
    'info.accessibility': 'Accesibilidad',
  },
};

export default bundle;
