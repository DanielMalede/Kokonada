// The terms and age-consent constants (B1 P11 charter §1 SHARED BASE, §2 C7; RA-120, RA-154; DEC-194 items 69, 80, 83,
// 87 and 93). Every one is off until M4: the M4 PR flips them with the approved copy, under the owner's (c), together
// with backend/app/config/terms.js (LG-B1-1), and shadow.termsVersionParity then keeps the two sides equal.
//
// While they are off the sign-in exchange carries nothing beyond today's { idToken, platform, client }, so it signs in
// against a server that has no LG-B1-1. The sign-in adapter builds the extra fields only through exchangeSendsFor().
// Imports nothing: pure constants and one pure function.

export type TermsLanguage = 'en' | 'he';

/** The terms of use version the person accepts by the tick; null until M4. */
export const TERMS_VERSION: string | null = null;

/** The age consent's version (DEC-194 item 80); null until M4. */
export const AGE_CONSENT_VERSION: string | null = null;

/**
 * SHA-256, lowercase hex, of the NFC age.notice, age.controller and age.consent.label joined by U+000A, per rendered
 * language (DEC-194 item 87), computed at build time; empty until M4.
 */
export const AGE_CONSENT_TEXT_HASHES: Readonly<Partial<Record<TermsLanguage, string>>> = {};

/** Whether the age attestation and its consent record travel in the exchange (item 69); off until M4. */
export const AGE_ATTESTATION_RECORDING: boolean = false;

export interface TermsSwitches {
  readonly termsVersion: string | null;
  readonly ageConsentVersion: string | null;
  readonly ageConsentTextHashes: Readonly<Partial<Record<TermsLanguage, string>>>;
  readonly ageAttestationRecording: boolean;
}

const BUILT: TermsSwitches = {
  termsVersion: TERMS_VERSION,
  ageConsentVersion: AGE_CONSENT_VERSION,
  ageConsentTextHashes: AGE_CONSENT_TEXT_HASHES,
  ageAttestationRecording: AGE_ATTESTATION_RECORDING,
};

/** What the exchange carries beside the idToken (src/auth/auth.ts ExchangeSends, structurally). */
export interface TermsSends {
  readonly ageAttestation?: { readonly over16: true };
  readonly ageConsent?: { readonly version: string; readonly language: TermsLanguage; readonly hash: string };
  readonly terms?: { readonly version: string; readonly language: TermsLanguage };
}

/**
 * The exchange's extra fields for the catalog language the page rendered (item 93): termsVersion with its language only
 * while TERMS_VERSION is set; the attestation with its consent triple only while recording is on and a version and that
 * language's hash exist (never half a record). Never a month, a year or a client time.
 */
export function exchangeSendsFor(language: TermsLanguage, switches: TermsSwitches = BUILT): TermsSends {
  const out: { -readonly [K in keyof TermsSends]: TermsSends[K] } = {};
  if (switches.termsVersion !== null) out.terms = { version: switches.termsVersion, language };
  const hash = switches.ageConsentTextHashes[language];
  if (switches.ageAttestationRecording && switches.ageConsentVersion !== null && typeof hash === 'string') {
    out.ageAttestation = { over16: true };
    out.ageConsent = { version: switches.ageConsentVersion, language, hash };
  }
  return out;
}
