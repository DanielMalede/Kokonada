'use strict';

// The consent READ, and H3a's ONE definition of "a CURRENT Art.9 grant", in a module that requires nothing but
// the ConsentRecord model (J2 round 1, M1). The consent service (consent.js) also erases on a withdrawal, so it
// loads the wearable, learning and session-health erasures, and with them ServeEvent; a caller that only needs
// to know whether consent stands (the state-recompute job's fence, healthWriteFence.js) reads it here, without
// that weight. consent.js and healthConsentGate.js re-export these as the same objects: one definition each
// (pinned in tests/consentState.identity.test.js).

const ConsentRecord = require('../../models/ConsentRecord');

// CROSS-PACKAGE CONTRACT: the mobile client reads this to decide whether an on-file grant is
// still current (a bump re-prompts before the OS health sheet). Bump this — and update the
// consent copy / dataCategories it stands for — whenever the terms materially change.
// Version 2 (owner ruling 2026-12-22, one bump with BE-566): the record names the two categories the app reads, and
// the wording says so. A grant held at version 1 reads as granted but stale ("the wording was updated"): it is not
// a current grant until the person agrees again, and the bump alone erases nothing. The phone's
// CONSENT_SCREEN_VERSION is the same number (backend/tests/consentVersionLockstep.test.js reads it).
const CURRENT_CONSENT_VERSION = 2;

// The special-category categories a grant at this version names: the two Health Connect read permissions in the
// manifest (READ_HEART_RATE, READ_RESTING_HEART_RATE). The phone sends exactly these (mobile consentApi.ts
// CONSENT_DATA_CATEGORIES); the record keeps what the client sent, so this list is the one the lockstep test compares.
const CONSENT_DATA_CATEGORIES = Object.freeze(['heart_rate', 'resting_heart_rate']);

// The one purpose enum value in use today (ConsentRecord.js schema). Exported so every call
// site (routes/integrations.js's requireConsent mounts, watchHrIngest's inline gate, the mobile
// CONSENT_PURPOSE contract) shares ONE literal instead of drifting copies.
const HEALTH_CONSENT_PURPOSE = 'health_biometric_processing';

// The status a latest row stands for. staleVersion means the user IS granted but at an older
// contract version — the client should re-prompt, and the server treats it as not-current
// (distinct from a first-time "no record" case).
// BE-863 (H-24, MB-799): `record` is the status of the latest row whatever its version, 'none' with no row: the one thing
// `granted: false` cannot say (never gave consent, or withdrew). It is a label of the row already on file: no date, no
// version of the row, no id, nothing stored. Every gate reads `granted` and `staleVersion` only (isCurrentGrant), so the
// field moves none. A withdrawal whose erasure is still owed is 'withdrawn': the row is written before the erasure runs.
const RECORDS = Object.freeze(['granted', 'withdrawn']);
function statusOf(latest) {
  const granted = !!latest && latest.status === 'granted';
  return {
    granted,
    currentVersion: CURRENT_CONSENT_VERSION,
    staleVersion: granted && latest.consentVersion < CURRENT_CONSENT_VERSION,
    record: latest && RECORDS.includes(latest.status) ? latest.status : 'none',
  };
}

// J2 (BE-087): the same read and the same rule as getConsentStatus, together with the latest row the
// status was decided from. A caller that asks twice around a write (healthWriteFence.js) compares the
// rows' _ids: every new row changes it — a withdrawal, a re-grant — even when the status reads the same
// again.
async function getConsentState(userId, purpose) {
  const latest = await ConsentRecord.latestFor(userId, purpose);
  return { status: statusOf(latest), latest };
}

// The read the server gate and the client both consume.
async function getConsentStatus(userId, purpose) {
  return (await getConsentState(userId, purpose)).status;
}

// H3a — ONE definition of "a CURRENT Art.9 grant" for every server boundary that admits or persists
// a biometric value: the requireConsent middleware, the inline REST gates (device-token and
// server-to-server routes have no req.user for the middleware), the socket events and the state-recompute
// job. The rule used to be copied by hand in five places; the P5 consent-version transition window edits
// only this.

/** THE definition. Fails closed on anything unshaped (mirrors the mobile healthLane.isCurrentGrant). */
function isCurrentGrant(status) {
  return !!status && status.granted === true && status.staleVersion === false;
}

/** A status the store answered with, as a verdict: the one mapping every socket-side gate shares. */
function verdictOf(status) {
  return isCurrentGrant(status)
    ? { admitted: true, reason: null }
    : { admitted: false, reason: 'consent_not_current' };
}

// H-23 / H-24 (DEC-214): the status plus the id of the CURRENT grant (the latest row, when it is a current
// grant), or null. The id a later withdrawal names; offers in a set require it still current (D-02).
async function getConsentStatusWithGrant(userId, purpose) {
  const { status, latest } = await getConsentState(userId, purpose);
  return { ...status, grantId: isCurrentGrant(status) && latest?._id ? String(latest._id) : null };
}

module.exports = {
  getConsentStatusWithGrant,
  CURRENT_CONSENT_VERSION,
  CONSENT_DATA_CATEGORIES,
  HEALTH_CONSENT_PURPOSE,
  statusOf,
  getConsentState,
  getConsentStatus,
  isCurrentGrant,
  verdictOf,
};
