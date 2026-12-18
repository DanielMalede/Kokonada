'use strict';

// The GDPR child-cascade used by DELETE /auth/account. scripts/gdpr-delete.js
// mirrors this collection list with per-collection count reporting — keep the
// two in lockstep. Deletes everything keyed to the user EXCEPT the User doc
// itself — the caller removes that LAST, so a mid-cascade failure leaves a
// retryable account, never an orphaned un-loginable one.

const BiometricLog = require('../../models/BiometricLog');
const HealthSample = require('../../models/HealthSample');
const VitalSample = require('../../models/VitalSample');
const MedicalProfile = require('../../models/MedicalProfile');
const MorningState = require('../../models/MorningState');
const { RewardEvent } = require('../../models/RewardEvent');
const { PersonalWeights } = require('../../models/PersonalWeights');
const MusicProfile = require('../../models/MusicProfile');
const PlaylistSession = require('../../models/PlaylistSession');
const ServeEvent = require('../../models/ServeEvent');
const Identity = require('../../models/Identity');
const RefreshToken = require('../../models/RefreshToken');
const UnclassifiedTrack = require('../../models/UnclassifiedTrack');
const ConsentRecord = require('../../models/ConsentRecord');
const Moment = require('../../models/Moment');
const MomentRow = require('../../models/MomentRow');
const MomentTracks = require('../../models/MomentTracks');
const LearningRow = require('../../models/LearningRow');
const NextPlan = require('../../models/NextPlan');
// Track 6 (SEC-382-3): the account's phones, its email-change history and its one-time codes.
const Device = require('../../models/Device');
const EmailChange = require('../../models/EmailChange');
const AuthCode = require('../../models/AuthCode');
const { purgeUserKeys } = require('../../utils/userRedisPurge');
const { purgeUserJobs } = require('../../queues/userJobPurge');
const { revokeHealthConsentForDeletion } = require('./consent');

// An error's class name, or 'Error': never its message (a driver message can quote values).
const errorType = (e) => (typeof e?.name === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(e.name) ? e.name : 'Error');

// The user's v3 sockets only (socket.md: set_ended reaches sockets whose wire >= 3). No io (a script) → nobody.
function v3Notifier(userId) {
  return (event, payload) => {
    // Lazy: the socket module drags the whole handler chain in (authController does the same).
    const io = require('../../sockets/index').getIo();
    if (!io) return undefined;
    return io.in(`user:${String(userId)}`).fetchSockets()
      .then((sockets) => { for (const s of sockets) if (Number(s?.data?.wire) >= 3) s.emit(event, payload); })
      .catch(() => {});
  };
}

async function endLiveSets(userId) {
  // Lazy: the set engine loads the set's repositories and the ledger only when an account is deleted.
  const setEngine = require('../set/setEngine');
  const notify = v3Notifier(userId);
  const pending = [];
  await setEngine.eraseUser({ userId, notify: (e, p) => { pending.push(notify(e, p)); } });
  await Promise.all(pending);
}

// Deliberately NOT erased: AudioFeature (audiofeatures), TrackEmbedding (trackembeddings)
// and TrackCatalog (trackcatalogs) are GLOBAL, cross-user caches keyed only by recordingKey
// (a public-catalog recording's URI/MBID) — no userId, no PII. The personal association
// (which recordings a user has) lives in MusicProfile.library, which IS erased below. Adding
// these caches to a PER-USER cascade would evict every other user's rows and force costly
// re-fetches, so per-user erasure intentionally excludes them. (ADR 0008)
//
// Spotify-ToS containment reconciliation (ADR 0011): the exclusion above is about PRIVACY —
// there is no PII to erase per user. It is NOT a license to retain Spotify Content globally.
// Any spotify:-keyed rows in those caches are eliminated GLOBALLY (across all users) by the
// one-time script backend/scripts/purgeSpotifyCorpus.js — the correct axis for a ToS breach —
// while the (youtube:/mbid:) rows legitimately stay as a shared cache. The corpus write paths
// (catalog/hydration/embedding) now refuse Spotify Content, so no new spotify: rows accrue.
// `emailHash` (optional, services/auth/codes.js emailHash of the account's address): AuthCode rows of that address
// that carry no userId yet (a reset or signup code) go too.
async function eraseUserChildData(userId, { emailHash } = {}) {
  // J1 (BE-074): the account's learning jobs waiting in the job queue (`bull:reward-ingest:`) go FIRST,
  // so a waiting job cannot run after the deletes below and write learned preferences back. J2 (T4): so do
  // its state-recompute jobs (`bull:state-vector-recompute:`), which would write its health data again.
  // Best-effort, like the Redis purge at the end: a Redis outage must not block the deletion, so a
  // failure is logged as one fixed line (no id, no message) and the cascade carries on. A job a worker
  // is already running is deleted by the queue once it has run (queues/userJobPurge.js).
  try {
    await purgeUserJobs(userId);
  } catch (err) {
    console.error(`[account-deletion] learning-jobs purge failed (${errorType(err)})`);
  }
  // J2 (BE-087, DT-6 M1′): then the mark, BEFORE any delete. ConsentRecord goes in the same Promise.all as
  // MedicalProfile and the User doc goes last, so without it a step that re-checks consent mid-deletion
  // reads "granted" and keeps what it wrote. A withdrawal row first (consent.revokeHealthConsentForDeletion)
  // makes every check read withdrawn from here on. Best-effort like the purge: one fixed line, no id.
  try {
    await revokeHealthConsentForDeletion(userId);
  } catch (err) {
    console.error(`[account-deletion] consent withdrawal failed (${errorType(err)})`);
  }
  // Track 3 (S-08, SEC-379-2): the playing set ends with `account_deleted`, told to the user's v3 sockets, and
  // writes no learning; the pending set and the idempotency records go. Before the deletes, so no set writes
  // after them. Best-effort like the purge (which also covers these keys): one fixed line, no id.
  try {
    await endLiveSets(userId);
  } catch (err) {
    console.error(`[account-deletion] live set end failed (${errorType(err)})`);
  }
  await Promise.all([
    BiometricLog.deleteMany({ userId }),
    // Authoritative Apple Health / Health Connect samples and deletion tombstones.
    HealthSample.deleteMany({ userId }),
    // Per-metric physiological samples (W4-004, S5) — special-category, registered in the
    // same task that created the collection.
    VitalSample.deleteMany({ userId }),
    MedicalProfile.deleteMany({ userId }),
    // Nightly consolidated readiness/sleep-debt/cosinor/CUSUM history (W4-012, S5) — registered
    // in the same task that created the collection.
    MorningState.deleteMany({ userId }),
    // Learned context-bucket rewards (W4-011, ADR-0012 Track A, S5) — the user's OWN
    // personalization, registered in the same task that created the collection. Its sibling
    // collection `TrackPosterior` is deliberately NOT here: it is a GLOBAL, CC0-only,
    // userId-less corpus artifact on the same footing as the caches named above.
    RewardEvent.deleteMany({ userId }),
    // The listener's learned scoring overlay (W4-013 B7, S5) — four music-ranking coefficients,
    // registered in the same task that created the collection. Erasing it is also the cleanest
    // possible reset: a missing row IS the cold start, so the account comes back to exactly the
    // global weights a brand-new listener gets.
    PersonalWeights.deleteMany({ userId }),
    MusicProfile.deleteMany({ userId }),
    PlaylistSession.deleteMany({ userId }),
    ServeEvent.deleteMany({ userId }),
    Identity.deleteMany({ userId }),
    RefreshToken.deleteMany({ userId }),
    UnclassifiedTrack.deleteMany({ userId }),
    // Track 3 (DEC-209, ADR-0019): the moments with their rows and tracks, the learning ledger, the next-set draft.
    Moment.deleteMany({ userId }),
    MomentRow.deleteMany({ userId }),
    MomentTracks.deleteMany({ userId }),
    LearningRow.deleteMany({ userId }),
    NextPlan.deleteMany({ userId }),
    Device.deleteMany({ userId }),
    EmailChange.deleteMany({ userId }),
    AuthCode.deleteMany({ userId }),
    // RA-3: the address filter is its own call, so the lockstep parsers of this list see every model above.
    ...(typeof emailHash === 'string' && emailHash ? [AuthCode.deleteMany({ emailHash })] : []),
  ]);
  // Art.9 consent history is fully erased with the account (audit H-9, decision 3: no
  // anonymized retention ledger). Its lockstep with userDataExport.js's COLLECTIONS and
  // scripts/gdpr-delete.js is enforced by the shadow.qa4.crypto completeness guard.
  // J2 (P13 decision): LAST, once every other collection is gone, as in scripts/gdpr-delete.js. A deletion
  // that stops part-way then leaves the account with its whole consent history, the withdrawal row above
  // included, so it reads withdrawn; in the same Promise.all, the history could be erased while the
  // health data it covers stayed. Before the Redis purge, so the cascade still reads as one list.
  await ConsentRecord.deleteMany({ userId });
  await purgeUserKeys(userId);
  // SEC-380-2 (track 4): every instance drops the heart-rate state its offer engine holds for the user, and every
  // offer key of the user (offer:set/hr/user/lock) goes. Best-effort like the purge above: the keys self-expire
  // within the set's length plus 2 hours, and a Redis outage must not block the deletion. Required here, not at
  // the top, so the line citations of docs/PRIVACY_DECLARATIONS.md into this file stay where they point.
  try {
    await require('../offers/consentChannel').publishAccountErased(userId);
  } catch (err) {
    console.error(`[account-deletion] offer state purge failed (${errorType(err)})`);
  }
}

module.exports = { eraseUserChildData };
