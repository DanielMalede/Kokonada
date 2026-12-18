'use strict';

const { getOfferEngine } = require('../services/offers');
const { restingHrDisplay } = require('../services/body/restingDisplay');
const { isVocab } = require('../contracts/wire');

// GET /api/pulse/state — H-26 (DEC-207, R-07, DEC-211, R-16).
//
// Before any tap, body data only names the pebble's body word, labelled an estimate. So this endpoint
// carries exactly two blocks:
//   body      — the closed body word (S-15's five words, or null), `estimate: true`, its live source and
//               sample time. Never a heart-rate number, never a taxonomy state, domain, band or confidence.
//   restingHr — the resting tile: display only, the one place Garmin Connect appears (DEC-211).
// The old blocks (stateVector, vitals, sleep, affect, morning) left with R-07 and R-16: they carried an
// inferred state, sleep and Garmin readings that the rulings no longer allow on any wire. A client below wire 3
// still gets the old keys, EMPTY, so the shipped parser reads the answer (RA-1, below).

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

// RA-1: the shipped client's parser (pulseApi.ts parsePulseState) calls an answer without stateVector, vitals and
// sleep.lastNight malformed. A client below wire 3 therefore also gets those keys, EMPTY (R-07, R-16: nothing
// inferred, nothing read, no Garmin link claimed), until track 2's H-26 parser reads the body block. A client
// declares wire 3 in `X-Wire: 3` (the HTTP twin of the socket handshake's `auth.wire`); none, or anything but a
// small positive integer, is wire 2, what every shipping client is today.
const LEGACY_WIRE = 2;
const NEW_WIRE = 3;
function requestWire(req) {
  const raw = req?.headers?.['x-wire'];
  const n = typeof raw === 'string' && /^\d{1,4}$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : LEGACY_WIRE;
}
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
  return { body: toBodyDTO(body), restingHr: toRestingDTO(restingHr) };
}

exports.getPulseState = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const [body, restingHr] = await Promise.all([
      getOfferEngine().bodyNow(userId),
      restingHrDisplay(userId),
    ]);
    const dto = toPulseStateDTO(null, { body, restingHr });
    res.json(requestWire(req) >= NEW_WIRE ? dto : { ...emptyLegacyBlocks(), ...dto });
  } catch (err) {
    next(err);
  }
};

exports.toPulseStateDTO = toPulseStateDTO;
