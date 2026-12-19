import type { LocaleBundle } from '../i18n';

const bundle: LocaleBundle = {
  en: {
    'app.loadingPets': 'Waking up your pets…',
    'ui.characterShort': '{name} the {species}',
    'api.requestFailed': 'Request failed ({status})',
    'api.genericError': 'Something went wrong. Please try again.',
  },
  fi: {
    'app.loadingPets': 'Herätetään lemmikkejäsi…',
    'ui.characterShort': '{name} ({species})',
    'api.requestFailed': 'Pyyntö epäonnistui ({status})',
    'api.genericError': 'Jokin meni pieleen. Yritä uudelleen.',
  },
  tr: {
    'app.loadingPets': 'Dostların uyandırılıyor…',
    'ui.characterShort': '{name} ({species})',
    'api.requestFailed': 'İstek başarısız ({status})',
    'api.genericError': 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  de: {
    'app.loadingPets': 'Deine Tiere werden geweckt…',
    'ui.characterShort': '{name} ({species})',
    'api.requestFailed': 'Anfrage fehlgeschlagen ({status})',
    'api.genericError': 'Etwas ist schiefgelaufen. Bitte versuche es erneut.',
  },
  fr: {
    'app.loadingPets': 'Réveil de vos compagnons…',
    'ui.characterShort': '{name} ({species})',
    'api.requestFailed': 'La requête a échoué ({status})',
    'api.genericError': 'Un problème est survenu. Veuillez réessayer.',
  },
  es: {
    'app.loadingPets': 'Despertando a tus mascotas…',
    'ui.characterShort': '{name} ({species})',
    'api.requestFailed': 'La solicitud falló ({status})',
    'api.genericError': 'Algo salió mal. Inténtalo de nuevo.',
  },
};

export default bundle;
