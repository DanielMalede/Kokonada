'use strict';

// The body word (DEC-207, OPEN-05). Before any tap, body data only sets the pebble colour and one of five closed
// physical words, always labelled an estimate. A pure server function of the live heart rate, the personal
// resting heart rate and the context. It never reads or yields an emotion, a stress level, a taxonomy state id,
// a domain or a confidence (R-07), and never reads Garmin Connect (DEC-211). The bands are placeholders
// (OPEN-09): `designer` and the owner confirm them after the tester round.

const { isVocab, WIRE_VERSION } = require('../../contracts/wire');
const { FRESH_S_BY_SOURCE } = require('../offers/params');
const { validBpm } = require('../offers/hrTrigger');

// bpm above the personal resting rate. Below `slowedBelow` (a negative number) reads "slowed".
const BODY_BANDS = Object.freeze({ slowedBelow: -5, quietUpTo: 10, steadyUpTo: 25, briskUpTo: 45 });
// Stands in when the user has no resting heart rate on file (placeholder).
const DEFAULT_RESTING_BPM = 62;
// While moving, a heart rate near resting is "steady", never "quiet".
const MOVING_CONTEXTS = Object.freeze(['walking', 'running', 'workout', 'commuting']);

function bodyStateOf({ bpm, restingBpm = null, contextKey = null } = {}) {
  if (!validBpm(bpm)) return null;
  const resting = validBpm(restingBpm) ? restingBpm : DEFAULT_RESTING_BPM;
  const delta = bpm - resting;
  const moving = MOVING_CONTEXTS.includes(contextKey);
  if (delta < BODY_BANDS.slowedBelow) return 'slowed';
  if (delta <= BODY_BANDS.quietUpTo) return moving ? 'steady' : 'quiet';
  if (delta <= BODY_BANDS.steadyUpTo) return 'steady';
  if (delta <= BODY_BANDS.briskUpTo) return 'brisk';
  return 'active';
}

/**
 * H-26 `baseline.compare` (MB-601): the live rate against the person's OWN baseline, on the body word's bands. Null
 * without a baseline: DEFAULT_RESTING_BPM never stands in here.
 */
function baselineCompareOf({ bpm, baselineBpm = null } = {}) {
  if (!validBpm(bpm) || !validBpm(baselineBpm)) return null;
  const delta = bpm - baselineBpm;
  if (delta < BODY_BANDS.slowedBelow) return 'below';
  if (delta <= BODY_BANDS.steadyUpTo) return 'near';
  if (delta <= BODY_BANDS.briskUpTo) return 'slightly_above';
  return 'above';
}

/** True when the sample is from an allowed live source and inside that source's freshness window. */
function isFresh(sample, now = Date.now()) {
  if (!sample || !isVocab('hrSource', sample.source)) return false;
  const at = Date.parse(sample.sampleAt);
  if (!Number.isFinite(at)) return false;
  const age = (now - at) / 1000;
  return age >= -FRESH_S_BY_SOURCE[sample.source] && age <= FRESH_S_BY_SOURCE[sample.source];
}

/**
 * The S-15 `body_state` payload. `bodyState` is null when there is no fresh sample from an allowed source or no
 * current grant. Carries no bpm.
 */
function bodyStatePayload({ sample, restingBpm = null, contextKey = null, grantCurrent, now = Date.now() }) {
  const word = grantCurrent === true && isFresh(sample, now)
    ? bodyStateOf({ bpm: sample.bpm, restingBpm, contextKey })
    : null;
  return wordPayload({ sample, word, grantCurrent, now });
}

/**
 * The same payload from a word computed earlier (the shared live sample keeps the word, never the bpm:
 * SEC-380-1). The word stands only while the sample is fresh and the grant is current.
 */
function wordPayload({ sample, word, grantCurrent, now = Date.now() }) {
  const allowedSource = !!sample && isVocab('hrSource', sample.source);
  const live = grantCurrent === true && isFresh(sample, now) && isVocab('bodyState', word) ? word : null;
  return {
    v: WIRE_VERSION,
    bodyState: live,
    estimate: true,
    source: allowedSource ? sample.source : null,
    sampleAt: allowedSource && live ? sample.sampleAt : null,
  };
}

module.exports = { bodyStateOf, baselineCompareOf, bodyStatePayload, wordPayload, isFresh, BODY_BANDS, DEFAULT_RESTING_BPM, MOVING_CONTEXTS };
