'use strict';

const MedicalProfile = require('../models/MedicalProfile');
const VitalSample = require('../models/VitalSample');
const baselinesService = require('../services/biosonic/baselines');
const { logBiometricAccess } = require('../utils/biometricAudit');
const {
  consolidate, REFERENCE_DAYS, RECENT_DAYS,
} = require('../agents/runtime/physiology/dailyAnalysis');
const { existingAccountIds } = require('../services/privacy/accountExistence');
const { generationVitalQuery } = require('../services/wearable/garminMusicFence');
const { healthWriteFence } = require('../services/privacy/healthWriteFence');
const { getRedis } = require('../config/redis');
const { USER_KEY_NAMESPACES } = require('../utils/userRedisPurge');

// SEC-BP-1: the one key this job writes, from the registry erasure uses (one definition of its name).
const BASELINE_KEY = USER_KEY_NAMESPACES.find((ns) => ns.name === 'bio-baseline');

// A run whose grant did not hold to its end takes back the baseline it cached. Never throws; one closed-token line.
async function undoBaseline(userId, reason) {
  let outcome;
  try {
    const redis = getRedis();
    outcome = redis && (await redis.del(BASELINE_KEY.pattern(String(userId)))) > 0 ? 'undone' : 'nothing';
  } catch (e) {
    outcome = `failed error=${errorType(e)}`;
  }
  const line = `[dailyAnalysis] compensating-undo reason=${reason} outcome=${outcome}`;
  if (outcome.startsWith('failed')) console.error(line);
  else console.warn(line);
}

// An error's class name, or 'Error': never its message (a driver message can quote values).
const errorType = (e) => (typeof e?.name === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(e.name) ? e.name : 'Error');

// A6 — daily analysis, WIRING half (W4-012). Nightly per-user consolidation: refresh baselines
// (reuse, not a second decrypt-and-fuse path — the stateVector.worker precedent), page the
// VitalSample window the CUSUM detector needs, fold in this collection's OWN recent history for
// nothing else. R-16 (DEC-212): no sleep is stored, so the MorningState row this worker used to upsert
// (readiness, sleep debt, the night, cosinor, CUSUM) has no writer any more; the existing rows age out on
// their TTL, and dropping the collection is an approved-plan step (owner (b)).
//
// ZERO-KNOWLEDGE BOUNDARY: all decryption happens HERE, worker-scope, on paged mongoose
// documents. The returned job summary is bookkeeping only — no vitals (§0.2.2).
//
// POPULATION: every user with a MedicalProfile — the same "has this user ever been analyzed"
// set `stateVector.worker` already assumes when it reads one. A user with no profile has never
// had a biometric reading accepted, so there is nothing here to consolidate.

const BATCH = Number(process.env.DAILY_ANALYSIS_BATCH) || 500;
const CUSUM_WINDOW_DAYS = REFERENCE_DAYS + RECENT_DAYS;
const PAGE_SIZE = 2000;
const MAX_PAGES = 10; // 20k rows — VitalSample writes at most a handful of rows/day/metric/user
const DAY_MS = 86400000;

// Page this user's VitalSample window, decrypted (getters run on a non-.lean() find). Mirrors
// baselines.js `_pageDecrypted`'s shape but scoped to the wider CUSUM window that module does
// not itself need. BE-245 (DEC-047): the Garmin music fence's filter applies, as it does in baselines.js, so a
// Garmin Health API row never reaches the CUSUM detector while the fence is closed (an empty object once open).
async function _pageVitals(userId, since) {
  const rows = [];
  let lastId = null;
  let decryptedCount = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = { userId, recordedAt: { $gte: since }, ...generationVitalQuery(), ...(lastId ? { _id: { $gt: lastId } } : {}) };
    const docs = await VitalSample.find(query).sort({ _id: 1 }).limit(PAGE_SIZE);
    if (!docs?.length) break;
    for (const doc of docs) {
      decryptedCount += 1;
      if (doc.value == null) continue; // Number(null) === 0 — reject before coercing
      const value = Number(doc.value);
      if (!Number.isFinite(value)) continue;
      rows.push({
        metric: doc.metric, value, recordedAt: doc.recordedAt, tzOffsetMinutes: doc.tzOffsetMinutes ?? null,
      });
    }
    lastId = docs[docs.length - 1]._id;
    if (docs.length < PAGE_SIZE) break;
  }
  return { rows, decryptedCount };
}

// W4-D68: delegated to the repository, which is now also the serving lane's reader — the same
// nights, read one way, rather than a private copy here and a second one there.
//
// The repository also widens the projection from `'night'` to `'userId night'`. That is a LATENT
// fix, not a live one, and the distinction is measured: this collection's rows are written by
// `findOneAndUpdate($set)` below, whose setter runs with a Query as `this`, so the stage minutes
// are encrypted UNBOUND and the narrow projection has always decrypted them fine. A row written
// through a DOCUMENT instead (a backfill, a migration, a future `.save()`) is AAD-bound, and the
// narrow projection would read every stage as null — silently zeroing this accumulator's history
// while logging a crypto alarm per field. See the repository header for the side-by-side.
// J2 (BE-094, S1): only profiles whose account still exists. A profile under an id with no User doc is a
// deleted account's leftover (a recompute or a health-data sync that wrote it after the deletion); left in,
// it would have its baseline re-written, a MorningState row added and a [biometric-access] line logged
// under the deleted ID every night. Removing it is the daily sweep's job, not this one's. A failed account
// read fails the run: nobody is processed rather than a leftover being processed (the error's type only).
async function _eligibleUserIds(limit) {
  const rows = await MedicalProfile.find({}).sort({ _id: 1 }).limit(limit).select('userId');
  let existing;
  try {
    existing = await existingAccountIds(rows.map((r) => r.userId));
  } catch (e) {
    throw new Error(`[dailyAnalysis] account read failed (${errorType(e)})`);
  }
  return rows.map((r) => r.userId).filter((id) => existing.has(String(id)));
}

async function _processUser(userId, now) {
  const baselines = await baselinesService.computeBaselines(userId);
  await baselinesService.cacheBaselines(userId, baselines);

  const tzOffsetMinutes = baselines?.tzOffsetMinutes ?? 0;
  const since = new Date(now - CUSUM_WINDOW_DAYS * DAY_MS);
  const { rows: vitalSamples, decryptedCount } = await _pageVitals(userId, since);

  const profileDoc = await MedicalProfile.findOne({ userId }); // getters decrypt here only
  const profile = profileDoc ? profileDoc.toObject() : {};

  // R-16 (DEC-212): no sleep is stored or read back. The night, the prior nights and the stage baseline
  // no longer enter the consolidation, and its result is not persisted: MorningState has no writer.

  // ONE audit line for the whole bulk decryption (userId + purpose + count), never a reading.
  const decryptedTotal = decryptedCount + (profileDoc ? 1 : 0);
  if (decryptedTotal > 0) logBiometricAccess(userId, 'daily-analysis', { count: decryptedTotal });

  const out = consolidate({
    vitalSamples,
    priorNights: [],
    profile: {
      lastNightSleep: null,
      hrv: profile?.hrv,
      bodyBattery: profile?.bodyBattery,
      dailyReadiness: profile?.dailyReadiness,
    },
    baselines,
    tzOffsetMinutes,
  });

  return { flagged: Boolean(out.cusum.rhr.flagged || out.cusum.hrv.flagged) };
}

async function processJob(job) {
  // `now` is Date.now() by default; injectable for the replay/soak harness and for tests that
  // need to advance "tonight" without faking global timers (which would also stall the Mongo
  // driver's own connection-keepalive timers).
  const injected = Number(job?.data?.now);
  const now = Number.isFinite(injected) ? injected : Date.now();
  const limit = job?.data?.limit ?? BATCH;
  const userIds = await _eligibleUserIds(limit);

  let processed = 0;
  let flagged = 0;
  let failed = 0;
  for (const userId of userIds) {
    // SEC-BP-1: the stateVector.worker fence. Nothing is read or decrypted for a user without a current grant (none,
    // withdrawn, or a version-1 grant after the bump to version 2), and a run whose grant changed by the time it
    // wrote takes its write back and is not counted as processed.
    const start = await healthWriteFence(userId);
    if (!start.admitted) continue;
    let result = null;
    try {
      result = await _processUser(userId, now);
    } catch (e) {
      failed += 1;
      // Type only — a validation message on these fields would quote the vital it rejected.
      console.error(`[dailyAnalysis] user consolidation failed: ${e?.name || 'Error'}`);
    }
    const after = await healthWriteFence(userId);
    const reason = !after.admitted ? after.reason : after.fence !== start.fence ? 'consent_changed' : null;
    if (reason) { await undoBaseline(userId, reason); continue; }
    if (!result) continue;
    processed += 1;
    if (result.flagged) flagged += 1;
  }

  // Bookkeeping-only summary (§0.2.2, R10) — counts, never a vital or a state label.
  return { processed, flagged, failed, eligible: userIds.length };
}

module.exports = { process: processJob, BATCH, CUSUM_WINDOW_DAYS };
