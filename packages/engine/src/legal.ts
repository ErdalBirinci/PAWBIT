/**
 * Shared legal/operator details. Update the version dates whenever the Privacy Policy,
 * Terms of Service or Cookie Policy text changes; the server stores the accepted version.
 */
export const LEGAL = {
  productName: 'PAWBIT',
  operatorName: 'Erdal Birinci',
  contactEmail: 'erdalbirinci@gmail.com',
  /** Human-readable date of the last policy update. */
  updatedAt: '2026-12-18',
  termsVersion: '2026-12-18',
  privacyVersion: '2026-12-18',
  cookiesVersion: '2026-12-18',
  /** Minimum age for an account without parental consent. */
  minimumAge: 13,
  /** Age under which a parent or guardian must consent (EU/UK/COPPA-style rules). */
  parentalConsentUnder: 16,
  /** Legal procedures start when the visitor is at least this old. */
  adultAge: 18,
} as const;

export type AgeBand = 'adult' | 'teen' | 'underage';

/** Adult = 18+, teen = 13–15 (needs guardian consent) or 16–17 (adult band with minor protections). */
export type RegistrationAgeBand = 'adult' | 'minor16' | 'minor13';
