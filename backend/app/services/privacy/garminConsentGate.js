'use strict';

// The Garmin lane's consent version gate, in a module that requires nothing. garminIngest.js reads it here and
// its consent state from consentState.js, never from consent.js: consent.js also runs the withdrawal, which
// loads the set engine and with it the socket layer, and the Garmin music fence (R4 of
// tests/garminMusicFence.structural.test.js) keeps every socket module out of the ingest's import closure.
// consent.js re-exports both names as the same objects.

// ENFORCED go-live gate for the Garmin server-to-server lane's special-category (GDPR Art.9)
// types — spo2 / respiratory_rate / body_battery / daily_readiness. The app does NOT read or name them any more
// (BE-566: the consent names heart rate and resting heart rate only), so the lane that would process them is
// DORMANT. This constant is the consent version at which processing those types would become lawful; garminIngest.js
// DROPS them until the user's granted version reaches it (guard test: tests/garminConsentVersionGate.test.js). It
// sits ABOVE CURRENT_CONSENT_VERSION on purpose: the 2026-12-22 bump to version 2 (heart rate and resting heart rate)
// must not open this lane, so the gate moved to 3. Flipping the lane live means a consent that names these types,
// at a bumped CURRENT_CONSENT_VERSION (and the mobile CONSENT_SCREEN_VERSION in lockstep) equal to this value. The
// tripwire test fails if the two drift into alignment without a conscious bump.
const GARMIN_CONSENT_MIN_VERSION = 3;

// TRUE once the user has re-consented at (or above) the version where the Garmin lane's
// special-category processing is lawful. A pure predicate on a version number; a non-number
// (undefined / null / "no grant" sentinel) reads below the min → fails closed.
function garminSpecialCategoryAllowed(consentVersion) {
  return Number(consentVersion) >= GARMIN_CONSENT_MIN_VERSION;
}

module.exports = { GARMIN_CONSENT_MIN_VERSION, garminSpecialCategoryAllowed };
