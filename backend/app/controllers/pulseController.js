'use strict';

const { getOfferEngine } = require('../services/offers');
const { restingHrDisplay } = require('../services/body/restingDisplay');
const { isVocab } = require('../contracts/wire');

// GET /api/pulse/state — H-26 (DEC-207, R-07, DEC-211, R-16).
//
// Before any tap, body data only names the pebble's body word, labelled an estimate. So this endpoint
// carries exactly three blocks:
//   body      — the closed body word (S-15's five words, or null), `estimate: true`, its live source and
//               sample time. Never a heart-rate number, never a taxonomy state, domain, band or confidence.
//   restingHr — the resting tile: display only, the one place Garmin Connect appears (DEC-211).
//   baseline  — the person's own resting baseline and where the live rate stands against it, as a word; null until
//               there are enough days of readings (MB-601). The live rate itself is never here.
// The old blocks (stateVector, vitals, sleep, affect, morning) left with R-07 and R-16: they carried an
// inferred state, sleep and Garmin readings that the rulings no longer allow on any wire. Every answer
// still carries the old keys, EMPTY, so the shipped parser reads it (RA-1, RA-21, below).

const NULL_BODY = () => ({ bodyState: null, estimate: true, source: null, sampleAt: null });

function toBodyDTO(body) {
  if (!body || typeof body !== 'object' || !isVocab('bodyState', body.bodyState)) return NULL_BODY();
  return {
    bodyState: body.bodyState,
    estimate: true,
    source: isVocab('hrSource', body.source) ? body.source : null,
    sampleAt: typeof body.sampleAt === 'string' ? body.sampleAt : null,
  };
}

const RESTING_SOURCES = new Set(['garmin_connect', 'health_connect']);
function toRestingDTO(r) {
  if (!r || typeof r !== 'object' || !RESTING_SOURCES.has(r.source)) return null;
  if (typeof r.bpm !== 'number' || !Number.isFinite(r.bpm)) return null;
  return { bpm: r.bpm, source: r.source, at: typeof r.at === 'string' ? r.at : null };
}

function toBaselineDTO(b) {
  if (!b || typeof b !== 'object' || !Number.isFinite(b.bpm) || !Number.isInteger(b.days)) return null;
  return { bpm: b.bpm, days: b.days, compare: isVocab('baselineCompare', b.compare) ? b.compare : null };
}

// RA-1: the shipped client's parser (pulseApi.ts parsePulseState) calls an answer without stateVector, vitals and
// sleep.lastNight malformed. Every answer therefore also carries those keys, EMPTY (R-07, R-16: nothing inferred,
// nothing read, no Garmin link claimed), until the new parser has shipped and one release has passed; BE-451 then
// removes them (the contracts README rule). RA-21: the superset is additive, so it is served to every client
// unconditionally and no request header is read.
const emptyLegacyBlocks = () => ({
  stateVector: { status: null, confidence: null, computedAt: null },
  vitals: { hrv: null, bodyBattery: null, dailyReadiness: null, restingHeartRate: null },
  sleep: { lastNight: { deep: null, light: null, rem: null, date: null }, updatedAt: null },
  lastAnalyzed: null,
  sampleCount: 0,
  affect: null,
  morning: null,
  sources: { garminLinked: false },
});

// `_profile` is kept for call-site stability; nothing of it reaches the wire any more.
function toPulseStateDTO(_profile, { body = null, restingHr = null } = {}) {
  return { body: toBodyDTO(body), restingHr: toRestingDTO(restingHr), baseline: toBaselineDTO(body?.baseline) };
}

exports.getPulseState = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const [body, restingHr] = await Promise.all([
      getOfferEngine().bodyNow(userId),
      restingHrDisplay(userId),
    ]);
    const dto = toPulseStateDTO(null, { body, restingHr });
    res.json({ ...emptyLegacyBlocks(), ...dto });
  } catch (err) {
    next(err);
  }
};

exports.toPulseStateDTO = toPulseStateDTO;
