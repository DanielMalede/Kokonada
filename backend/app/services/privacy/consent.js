'use strict';

// Consent service (audit H-9, GDPR Art.9). The single place the app grants / withdraws / reads
// explicit consent for processing special-category health/biometric data. Writes are append-only
// rows on ConsentRecord — the user's CURRENT state is always the LATEST row (never "any grant").

const mongoose = require('mongoose');
const ConsentRecord = require('../../models/ConsentRecord');
const User = require('../../models/User');
const BiometricLog = require('../../models/BiometricLog');
const VitalSample = require('../../models/VitalSample');
const HealthSample = require('../../models/HealthSample');
const momentPort = require('../offers/momentPort');
const setPort = require('../offers/setPort');
const { eraseAffect, eraseHrPools } = require('./hrCacheErasure');
const offerChannel = require('../offers/consentChannel');

const { publishConsentWithdrawn } = offerChannel;
const { captureException } = require('../../config/sentry');
const { userLogId: withdrawalLogId, closedErrorType } = require('./logId');
const { eraseHrLearning } = require('./hrLearningPort');
const { WEARABLE_PROVIDERS, eraseWearableProvider } = require('./wearableErasure');
const { purgeLearnedPersonalization } = require('./learningErasure');
const { purgeUserJobs } = require('../../queues/userJobPurge');
const { eraseSessionHealthOnWithdrawal } = require('./sessionHealthErasure');
// The version, the purpose and the status read live in the import-light consentState.js (J2 round 1, M1);
// they are re-exported below as the same objects.
const {
  CURRENT_CONSENT_VERSION, HEALTH_CONSENT_PURPOSE, getConsentState, getConsentStatus,
} = require('./consentState');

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

// Records a granted consent at the current version. `dataCategories` is the special-category
// data the user agreed to; kept as sent so the record reflects exactly what was shown.
//
// `clientVersion` (resilience-audit finding) is the contract version the CLIENT's own consent
// copy/dataCategories were built against — optional for back-compat (an older client that
// doesn't send it is recorded as before), but when present it MUST equal CURRENT_CONSENT_VERSION.
// Without this check, a server-only version bump would let an un-updated app's grant silently
// record as "current" even though the user was shown the OLD terms — the exact gap this closes.
// A mismatch in EITHER direction (client behind OR client ahead, e.g. a server rollback behind a
// newer client) is rejected — never silently trusted — and no row is written.
async function recordConsent(userId, { purpose, dataCategories, appVersion, locale, clientVersion } = {}) {
  if (clientVersion !== undefined && clientVersion !== CURRENT_CONSENT_VERSION) {
    return { ok: false, reason: 'stale_client', currentVersion: CURRENT_CONSENT_VERSION };
  }
  const record = await ConsentRecord.create({
    userId,
    purpose,
    consentVersion: CURRENT_CONSENT_VERSION,
    dataCategories: Array.isArray(dataCategories) ? dataCategories : [],
    status: 'granted',
    grantedAt: new Date(),
    ...grantProvenance({ appVersion, locale }),
  });
  return { ok: true, record };
}

// MB-062 (REG-034): the build a grant was given in, which names the rendered consent screen, and the
// device's language setting at that moment (not the screen's language: the consent text
// has no translation yet). Both arrive from the client, so each is kept only when it
// is a short, plain value of the expected shape: a build label such as "1.0 (1)", and a lower-case ISO 639
// language code such as "he" (never a region). Anything else is dropped and the grant still stands: it is the
// user's act, and both fields are optional for older clients. A drop is logged by field name, never
// by value, so a client bug that strips every grant's provenance cannot go unseen.
const APP_VERSION_SHAPE = /^[0-9]{1,4}(\.[0-9]{1,4}){0,3} \([0-9]{1,9}\)$/;
const LOCALE_SHAPE = /^[a-z]{2,3}$/;

function grantProvenance({ appVersion, locale }) {
  const kept = {};
  const dropped = [];
  for (const [field, value, shape] of [['appVersion', appVersion, APP_VERSION_SHAPE], ['locale', locale, LOCALE_SHAPE]]) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && shape.test(value)) kept[field] = value;
    else dropped.push(field);
  }
  if (dropped.length) console.warn(`[consent] grant provenance dropped fields=${dropped.join(',')}`);
  return kept;
}

// Records a withdrawal AND erases the wearable footprint. JUDGMENT CALL: a consent "purpose"
// (health_biometric_processing) spans EVERY wearable provider, whereas the reused primitive
// eraseWearableProvider(user, provider) is scoped to ONE provider. Withdrawing the purpose must
// leave no residual special-category data behind — including samples from a previously-connected
// wearable still sitting in BiometricLog — so we erase across ALL providers rather than just the
// currently-active one. Redundant no-op erasures on unconnected providers are acceptable for a
// rare, user-initiated action. We reuse the existing per-provider primitive (no new erasure
// machinery); MedicalProfile drops once the last provider's samples are gone.
//
// It ALSO erases the learned personalization (BE-015 / ADR-0015) and the heart-rate snapshot and
// the values derived from it on every session and serve event (BE-016, DEC-111) — see the blocks below.

async function withdrawConsent(userId, purpose, bound) {
  // H-25 (DEC-214): a body that names its grant is bound to it (withdrawBoundGrant); a legacy body without one
  // withdraws the latest grant, exactly as before.
  if (bound && bound.grantId !== undefined) return withdrawBoundGrant(userId, purpose, bound);

  // Read the grant state BEFORE the withdrawal row is written. ORDER IS LOAD-BEARING: after the
  // create() below, `latestFor` IS the withdrawal we just wrote, so this would read 'withdrawn'
  // every time and the learning purge would never run for anyone. The integration test's main
  // assertion fails outright if this read is moved down.
  const priorConsent = await ConsentRecord.latestFor(userId, purpose);
  const hadGrantOnFile = priorConsent?.status === 'granted';

  const record = await ConsentRecord.create({
    userId,
    purpose,
    consentVersion: CURRENT_CONSENT_VERSION,
    status: 'withdrawn',
    withdrawnAt: new Date(),
  });

  const erasureFailures = await eraseOnWithdrawal(userId, purpose, {
    hadGrantOnFile, grantId: hadGrantOnFile ? priorConsent._id : null, record,
  });
  return { record, erasureFailures };
}

// Everything a withdrawal of the CURRENT grant erases, after its row is written. Shared by the legacy door and
// the bound one (withdrawBoundGrant). Returns the closed failure tokens; never throws for a failed step.
async function eraseOnWithdrawal(userId, purpose, { hadGrantOnFile, grantId, record }) {
  // The withdrawal row is written FIRST and stands regardless of what follows — consent is
  // revoked (the server gate re-checks the record, not erasure completeness) even if an
  // erasure attempt below fails. Each provider is isolated so a mid-loop throw (e.g. a
  // transient Mongo timeout) does not abort erasure of the REMAINING providers (resilience-
  // audit finding: a bare sequential loop would silently leave residual data on providers
  // after the one that threw). Failures are collected, not swallowed, so an operator can see
  // an incomplete erasure and retry — they do not fail withdrawConsent itself.
  const erasureFailures = [];
  // GUARDED. This lookup was the one unguarded await in the erasure block, and it failed in the
  // UNSAFE direction: the per-provider loop below is carefully isolated, but a transient Mongo
  // error here (a replica-set step-down, a redeploy mid-request) rejected withdrawConsent AFTER
  // the withdrawal row was committed and BEFORE the learning purge — so consent was revoked, the
  // learned personalization survived, and the Art.5(2) accountability line never emitted, leaving
  // no record anywhere that the promised erasure had not happened. The comment above says the
  // withdrawal row "stands regardless of what follows"; that was true of the row and false of the
  // erasure. Now the purge and the log still run, and the operator sees WHICH step failed.
  let user = null;
  try {
    user = await User.findById(userId);
  } catch {
    erasureFailures.push('user-lookup');
  }
  if (user) {
    for (const provider of WEARABLE_PROVIDERS) {
      try {
        await eraseWearableProvider(user, provider);
      } catch {
        erasureFailures.push(provider);
      }
    }
  }

  // Everything collected so far is a PROVIDER failure; captured before the learning block so the
  // two are never conflated in the count below.
  const providerErasureFailures = erasureFailures.length;

  // The learned personalization (BE-015 / ADR-0015). OUTSIDE the provider loop, deliberately:
  // `RewardEvent` / `PersonalWeights` are addressed by the USER alone — there is no provider in a
  // taste profile — so running this per-provider would repeat a whole-user delete four times. It
  // also runs whether or not a User doc was found: these rows are keyed by userId and need no
  // credential to erase. Its own try/catch, contributing a DISTINCT 'learning' entry rather than
  // a provider name, so an operator reading `erasureFailures` sees WHICH promise went unkept —
  // a learning failure misfiled as a provider failure would send them to retry the wrong thing.
  //
  // GUARDED on an actual grant. POST /api/consent/withdraw is directly callable by any
  // authenticated client and the UI only HIDES the button, so a mood-only listener who never
  // granted health consent can reach this path. For them the erasure was never promised and the
  // data was never covered by the consent being withdrawn — destroying their taste model would
  // be over-erasure of exactly the kind wearableErasure.js's exclusion rationale argues against.
  let learning = 'skipped';
  let learningPurged = { rewardEvents: 0, personalWeights: 0 };
  // J1 (BE-074): the learning jobs waiting in the job queue (`bull:reward-ingest:`) carry values
  // derived from the heart rate and are what would write the learned preferences next, so they go
  // under the same gate and FIRST. Best-effort with its own token, like the learning purge: a job
  // queue that cannot be reached is reported (`learningJobs=failed`, 'learning-jobs'), never thrown.
  // A job a worker is already running is deleted by the queue once it has run (queues/userJobPurge.js).
  let learningJobs = 'skipped';
  // J2 (BE-087, DT-8 L3): the same purge removes the state-recompute jobs (`bull:state-vector-recompute:`),
  // which would read the health data and write the baseline, the state estimate and the profile again. Each
  // queue's own count goes on the line, so `learningJobs=` never counts a state job; `stateJobs=` ends the
  // line. One call, so a failure is still the one 'learning-jobs' entry.
  let stateJobs = 'skipped';
  if (hadGrantOnFile) {
    try {
      const { byQueue } = await purgeUserJobs(userId);
      learningJobs = String(byQueue['reward-ingest'].removed);
      stateJobs = String(byQueue['state-vector-recompute'].removed);
    } catch {
      learningJobs = 'failed';
      stateJobs = 'failed';
      erasureFailures.push('learning-jobs');
    }
    try {
      learningPurged = await purgeLearnedPersonalization(userId);
      learning = 'purged';
    } catch {
      learning = 'failed';
      erasureFailures.push('learning');
    }
  }

  // The session heart-rate snapshot and the values derived from it (BE-016, DEC-111; the scope is
  // DEC-118, in sessionHealthPolicy.js). AFTER the withdrawal row, on purpose: a generation write that
  // lands after this erasure re-reads consent, sees that row and undoes itself (sockets/
  // biometricHandler.js, R-A). Its own try/catch and its own failure token, like the learning block.
  // NOT gated on hadGrantOnFile: the module reads the whole consent history and erases for anyone who
  // granted before this withdrawal, so a repeat withdrawal is the retry for one that failed or that
  // was made before this code existed. A user who never granted is not erased (sessionHealth=skipped).
  // A partial failure leaves an owed-erasure record that the daily sweep finishes; the withdrawal
  // itself still succeeds (Art.7(3)).
  let sessionHealth = 'skipped';
  let sessionCounts = { sessions: 0, sessionTargets: 0, serveEvents: 0, redisKeys: 0 };
  // Which steps failed, as the module's closed `step:Type` tokens, so an operator can tell a Redis
  // failure from a Mongo one (BE-016 round 1, N6). Never an error message: a driver message can quote values.
  let sessionHealthFailed = 'none';
  if (purpose === HEALTH_CONSENT_PURPOSE) {
    try {
      const erased = await eraseSessionHealthOnWithdrawal(userId);
      sessionHealth = erased.status;
      sessionCounts = erased.counts;
    } catch (err) {
      sessionHealth = 'failed';
      if (err?.counts) sessionCounts = err.counts;
      sessionHealthFailed = Array.isArray(err?.failedSteps) && err.failedSteps.length
        ? err.failedSteps.join(',')
        : `unknown:${closedErrorType(err)}`;
      erasureFailures.push('session-health');
    }
  }

  // ADR-0021 / ADR-0020 (track 4): every instance drops this user's live offer state and held vitals and tells
  // the user's sockets (kokonada:consent, S-16), then the `src:'hr'` MomentRows go in EVERY moment, through
  // track 3's momentRepo. Steer rows and the learning ledger stay (DEC-213, R-18), except the ledger's kind 'hr'
  // rows (the owner-approved heart-rate learning plan, 'hr-learning' below). Their own failure tokens;
  // their record is the withdrawal row's `erasure` field below, so the line after this stays as pinned.
  if (purpose === HEALTH_CONSENT_PURPOSE) {
    try {
      await publishConsentWithdrawn({ userId, grantId, scope: 'current' });
    } catch {
      erasureFailures.push('live-state');
    }
    try {
      await momentPort.eraseHrRows({ userId, before: null });
    } catch {
      erasureFailures.push('hr-rows');
    }
    // BE-567 (owner ruling 2026-12-22): every other heart-rate-derived trace goes too, each step under its own
    // token: the HR offer shifts of the playing set (pending and folded), the offer state of every set (counters,
    // answers, body-match words, samples), the durable offer counters of every moment, the affect posterior and
    // the band-named candidate pools (round 2; the Live mark is the session-health step's, sessionHealthPolicy).
    for (const [token, run] of [
      ['set-hr-shifts', () => setPort.eraseHrShifts({ userId })],
      ['offer-state', () => offerChannel.scrubOfferState(userId)],
      ['moment-offers', () => momentPort.eraseOffers({ userId, before: null })],
      ['bio-affect', () => eraseAffect(userId)],
      ['hr-pools', () => eraseHrPools(userId)],
      ['hr-learning', () => eraseHrLearning({ userId })],
    ]) {
      try {
        await run();
      } catch {
        erasureFailures.push(token);
      }
    }
  }

  // GDPR Art.5(2) accountability: the controller must be able to DEMONSTRATE the erasure ran.
  // consentController.withdraw discards this function's return value, so without this line the
  // `erasureFailures` list an operator is meant to act on reaches nobody, and there is no record
  // anywhere that the promised erasure happened. ONE line, COUNTS ONLY — never a value, never a
  // bucket coordinate (ADR-0005: biometrics are never logged), on the same footing as
  // utils/biometricAudit's values-free access record. The user is named by a keyed pseudonym (owner ruling
  // 2026-12-22), never the id: see ./logId.
  console.info(
    `[consent-withdrawal] user=${withdrawalLogId(userId)} purpose=${purpose} `
    + `providerErasureFailures=${providerErasureFailures} learningJobs=${learningJobs} learning=${learning} `
    + `rewardEvents=${learningPurged.rewardEvents} personalWeights=${learningPurged.personalWeights} `
    + `sessionHealth=${sessionHealth} sessions=${sessionCounts.sessions} sessionTargets=${sessionCounts.sessionTargets} `
    + `serveEvents=${sessionCounts.serveEvents} redisKeys=${sessionCounts.redisKeys} sessionHealthFailed=${sessionHealthFailed} `
    + `stateJobs=${stateJobs}`,
  );

  await recordErasureState(record, erasureFailures);
  return erasureFailures;
}

// D-08: the withdrawal row carries the erasure it triggered ('done', or 'pending' with the failed step tokens), so
// an owed erasure is demonstrable on the record itself. Best-effort: the withdrawal stands either way.
async function recordErasureState(record, erasureFailures) {
  if (!record?._id) return;
  try {
    await ConsentRecord.updateOne({ _id: record._id }, {
      $set: {
        erasure: {
          state: erasureFailures.length ? 'pending' : 'done',
          at: new Date(),
          failed: erasureFailures.length ? [...erasureFailures] : undefined,
        },
      },
    });
  } catch (err) {
    captureException(err instanceof Error ? err : new Error('erasure state write failed'), { scope: 'consent.erasureState' });
  }
}

// Body data, `src:'hr'` rows and the offer counters of the moments created before `before` (a newer grant's
// grantedAt), for a withdrawal of a grant a newer grant already replaced (OPEN-07; BE-567). T6, owner (b).
// BE-672 / ARCH-2: a set still playing or pending may have been built under the WITHDRAWN grant, before the re-grant;
// it does not run under the newer one. So its heart-rate shifts, learned response and tap window (track 3's
// eraseHrShifts) and its offer state (scrubOfferState) go too, both limited to the sets whose plan names `grantId`,
// the STORED grant's id (never the request's string, SEC-379-T3-10). A set built under the newer grant keeps its own.
// `set-hr-shifts` runs before `hr-learning` (the architect's contract at 849ff75).
async function eraseBefore(userId, before, grantId) {
  const failures = [];
  const steps = [
    ['set-hr-shifts', () => setPort.eraseHrShifts({ userId, grantId })],
    ['offer-state', () => offerChannel.scrubOfferState(userId, { grantId })],
    ['hr-rows', () => momentPort.eraseHrRows({ userId, before })],
    ['moment-offers', () => momentPort.eraseOffers({ userId, before })],
    ['biometric-logs', () => BiometricLog.deleteMany({ userId, recordedAt: { $lt: before } })],
    ['vital-samples', () => VitalSample.deleteMany({ userId, recordedAt: { $lt: before } })],
    ['health-samples', () => HealthSample.deleteMany({ userId, createdAt: { $lt: before } })],
    // RA-35 / security S2: that era's heart-rate learning rows (owed on a deleteHr that cannot take the bound).
    ['hr-learning', () => eraseHrLearning({ userId, before })],
  ];
  for (const [token, run] of steps) {
    try {
      await run();
    } catch {
      failures.push(token);
    }
  }
  return failures;
}

const dateOrUndefined = (v) => {
  const d = typeof v === 'string' ? new Date(v) : null;
  return d && Number.isFinite(d.getTime()) ? d : undefined;
};
const shortOrUndefined = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined);

// H-25 (DEC-214): a withdrawal bound to the grant it names. Only that grant is withdrawn, once (the unique
// `withdrawsGrantId` index makes a repeat or a race idempotent; a repeat re-runs the erasure, which is the retry
// for a 'pending' one). If that grant is still the current one, this is today's full withdrawal. If a newer grant
// replaced it (a queued withdrawal from another or an older phone), the newer grant stays current and only body
// data and HR rows from before the newer grant's grantedAt are erased (OPEN-07). Returns { notFound } for a grant
// that is not this user's granted row.
async function withdrawBoundGrant(userId, purpose, { grantId, clientAt, deviceId, idemKey }) {
  if (typeof grantId !== 'string' || !mongoose.isValidObjectId(grantId)) return { notFound: true };
  const target = await ConsentRecord.findOne({ _id: grantId, userId, purpose, status: 'granted' }).read('primary').exec();
  if (!target) return { notFound: true };

  // RA-20: a grant counts as having raced in only if it was created after this read.
  const readAt = new Date();
  const { status, latest } = await getConsentState(userId, purpose);
  const newer = status.granted && latest && String(latest._id) !== String(target._id) ? latest : null;

  let record = await ConsentRecord.findOne({ withdrawsGrantId: target._id }).read('primary').exec();
  if (!record) {
    try {
      record = await ConsentRecord.create({
        userId,
        purpose,
        consentVersion: CURRENT_CONSENT_VERSION,
        status: 'withdrawn',
        withdrawnAt: new Date(),
        withdrawsGrantId: target._id,
        clientAt: dateOrUndefined(clientAt),
        deviceId: shortOrUndefined(deviceId, 64),
        idemKey: shortOrUndefined(idemKey, 100),
        supersededTarget: newer ? true : undefined,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
      record = await ConsentRecord.findOne({ withdrawsGrantId: target._id }).read('primary').exec();
    }
  }

  // RA-5: a grant that landed between the state read above and the withdrawal row's write was not "newer" yet,
  // so the row was written as an ordinary withdrawal and became the latest row, hiding the grant the user had
  // just given. A granted row created after the target and not after the withdrawal row is that grant: the row
  // is marked superseded (it then never decides the current state) and the older-grant path below runs.
  let racedIn = null;
  if (!newer && record && !record.supersededTarget && record.createdAt) {
    // RA-20: it was created after the state was read (`readAt`), not before it, and no withdrawal row names it: a
    // grant the user has withdrawn since is not a grant that raced in.
    const withdrawn = await ConsentRecord.distinct('withdrawsGrantId', { userId, purpose, withdrawsGrantId: { $ne: null } }).read('primary').exec();
    racedIn = await ConsentRecord.findOne({
      userId, purpose, status: 'granted', _id: { $nin: [target._id, ...withdrawn] },
      createdAt: { $gte: readAt, $lte: record.createdAt },
    }).sort({ createdAt: -1, _id: -1 }).read('primary').exec();
    if (racedIn) {
      await ConsentRecord.updateOne({ _id: record._id }, { $set: { supersededTarget: true } });
      record.supersededTarget = true;
    }
  }
  const replacedBy = newer || racedIn;

  let erasureFailures;
  if (replacedBy) {
    erasureFailures = await eraseBefore(userId, replacedBy.grantedAt || replacedBy.createdAt, String(target._id));
    try {
      await publishConsentWithdrawn({ userId, grantId: target._id, scope: 'older' });
    } catch {
      erasureFailures.push('live-state');
    }
    await recordErasureState(record, erasureFailures);
  } else {
    erasureFailures = await eraseOnWithdrawal(userId, purpose, { hadGrantOnFile: true, grantId: target._id, record });
  }
  return { record, erasureFailures, grantId: String(target._id), newerGrantKept: !!replacedBy };
}

// J2 (BE-087, DT-6 M1′): account deletion's mark. Both deletion doors (services/privacy/erasure.js,
// scripts/gdpr-delete.js) call this after the job purge and before they delete anything. When the latest
// health-consent row is a grant, it appends a withdrawal row, the same "row first" rule withdrawConsent
// follows, so every step that re-checks consent (the state-recompute job's fence, the live lane's HX-1 and
// BE-016 compensations) stops processing the account's health data while it is deleted. The cascade then
// erases the row with the rest of the history; if the deletion does not finish, the account stays, with
// its consent withdrawn, until the user grants it again. Returns 'revoked' when it wrote the row, 'none'
// when the latest row is not a grant (never granted, or already withdrawn). Throws on a read or write
// error; the caller reports it and carries on.
async function revokeHealthConsentForDeletion(userId) {
  const latest = await ConsentRecord.latestFor(userId, HEALTH_CONSENT_PURPOSE);
  if (latest?.status !== 'granted') return 'none';
  await ConsentRecord.create({
    userId,
    purpose: HEALTH_CONSENT_PURPOSE,
    consentVersion: CURRENT_CONSENT_VERSION,
    status: 'withdrawn',
    withdrawnAt: new Date(),
  });
  return 'revoked';
}

// TRUE once the user has re-consented at (or above) the version where the Garmin lane's
// special-category processing is lawful. A pure predicate on a version number; a non-number
// (undefined / null / "no grant" sentinel) reads below the min → fails closed.
function garminSpecialCategoryAllowed(consentVersion) {
  return Number(consentVersion) >= GARMIN_CONSENT_MIN_VERSION;
}

// The version stamped on the user's CURRENT (latest) consent row IFF it is a grant, else 0.
// Distinct from getConsentStatus (which returns booleans) because the Garmin lane's version gate
// needs the raw number to compare against GARMIN_CONSENT_MIN_VERSION. A withdrawn/absent latest
// yields 0 — below any real version — so the gate fails closed.
async function getGrantedConsentVersion(userId, purpose) {
  const latest = await ConsentRecord.latestFor(userId, purpose);
  return latest && latest.status === 'granted' ? latest.consentVersion : 0;
}

module.exports = {
  CURRENT_CONSENT_VERSION,
  GARMIN_CONSENT_MIN_VERSION,
  HEALTH_CONSENT_PURPOSE,
  recordConsent,
  withdrawConsent,
  getConsentStatus,
  getConsentState,
  revokeHealthConsentForDeletion,
  garminSpecialCategoryAllowed,
  getGrantedConsentVersion,
  withdrawalLogId,
};
