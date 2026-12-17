'use strict';

const { getOfferEngine } = require('../services/offers');
const { restingHrDisplay } = require('../services/body/restingDisplay');
const { BODY_BANDS } = require('../services/body/bodyState');
const { isVocab } = require('../contracts/wire');

// GET /api/pulse/state — H-26 (DEC-207, R-07, DEC-211, R-16).
//
// Before any tap, body data only names the pebble's body word, labelled an estimate. So this endpoint
// carries exactly two blocks:
//   body      — the closed body word (S-15's five words, or null), `estimate: true`, its live source and
//               sample time. Never a heart-rate number, never a taxonomy state, domain, band or confidence.
//   restingHr — the resting tile: display only, the one place Garmin Connect appears (DEC-211).
// The old blocks (stateVector, vitals, sleep, affect, morning) left with R-07 and R-16: they carried an
// inferred state, sleep and Garmin readings that the rulings no longer allow on any wire.

const BODY_WORDS = new Set(Object.keys(BODY_BANDS));
const NULL_BODY = () => ({ bodyState: null, estimate: true, source: null, sampleAt: null });

function toBodyDTO(body) {
  if (!body || typeof body !== 'object' || !BODY_WORDS.has(body.bodyState)) return NULL_BODY();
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
    res.json(toPulseStateDTO(null, { body, restingHr }));
  } catch (err) {
    next(err);
  }
};

exports.toPulseStateDTO = toPulseStateDTO;
