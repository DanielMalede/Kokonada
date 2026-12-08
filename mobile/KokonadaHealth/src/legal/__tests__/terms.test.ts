// The terms and age-consent switches (B1 P11 charter §1 SHARED BASE, §2 C7 "The adapter sends ageAttestation and
// termsVersion only when their switches are on"; DEC-194 item 69: off until M4). The sign-in adapter builds the
// exchange's extra fields only through exchangeSendsFor(), so with every constant at its default the exchange body is
// exactly today's { idToken, platform, client }, and the server (no LG-B1-1 yet) is asked for nothing it cannot answer.

import {
  AGE_ATTESTATION_RECORDING,
  AGE_CONSENT_TEXT_HASHES,
  AGE_CONSENT_VERSION,
  TERMS_VERSION,
  exchangeSendsFor,
  type TermsSwitches,
} from '../terms.ts';

const HASH = 'a'.repeat(64);
const ON: TermsSwitches = {
  termsVersion: '1',
  ageConsentVersion: '1',
  ageConsentTextHashes: { en: HASH, he: 'b'.repeat(64) },
  ageAttestationRecording: true,
};

describe('src/legal/terms.ts', () => {
  it('every switch is off until M4', () => {
    expect(TERMS_VERSION).toBeNull();
    expect(AGE_CONSENT_VERSION).toBeNull();
    expect(AGE_CONSENT_TEXT_HASHES).toEqual({});
    expect(AGE_ATTESTATION_RECORDING).toBe(false);
  });

  it('off: the exchange carries nothing beyond today', () => {
    expect(exchangeSendsFor('en')).toEqual({});
    expect(exchangeSendsFor('he')).toEqual({});
  });

  it('terms on: termsVersion travels with its termsLanguage, the catalog rendered (item 93)', () => {
    expect(exchangeSendsFor('he', { ...ON, ageAttestationRecording: false })).toEqual({ terms: { version: '1', language: 'he' } });
  });

  it('recording on: the attestation with the consent triple for the rendered language (RA-154)', () => {
    expect(exchangeSendsFor('en', { ...ON, termsVersion: null })).toEqual({
      ageAttestation: { over16: true },
      ageConsent: { version: '1', language: 'en', hash: HASH },
    });
  });

  it('recording on without a version or a hash for the language: no attestation at all, never half a record', () => {
    expect(exchangeSendsFor('en', { ...ON, termsVersion: null, ageConsentVersion: null })).toEqual({});
    expect(exchangeSendsFor('he', { ...ON, termsVersion: null, ageConsentTextHashes: { en: HASH } })).toEqual({});
  });

  it('never a month, a year or a client time', () => {
    const body = JSON.stringify(exchangeSendsFor('en', ON));
    expect(body).not.toMatch(/month|year|time|at"/i);
  });
});
