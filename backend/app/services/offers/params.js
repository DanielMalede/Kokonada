'use strict';

// Offer engine constants (docs/contracts/parameters.md). Tests read these, never a literal. "placeholder" values
// are OPEN-09: built and tested with these until the owner or `designer` confirms them after the tester round.

// P-01 · fixed (DEC-210): at most this many offers SHOWN per set. Only `shown` moves the count (ADR-0021).
const OFFER_MAX_PER_SET = 2;

// P-02 · placeholder (spec r18): track boundaries between two shown offers.
const OFFER_MIN_GAP_TRACKS = 2;

// P-04 / P-05 · placeholder (architect F9): a sample is fresh while now - sampleAt is at most this, by source.
const STRAP_FRESH_S = 10;
const HC_FRESH_S = 120;
const FRESH_S_BY_SOURCE = Object.freeze({ ble_strap: STRAP_FRESH_S, health_connect: HC_FRESH_S });

// P-10 · placeholder (ideas doc): one-sided CUSUM each way on bpm vs the set's rolling median from `settled`.
// k = slack (bpm), h = alarm threshold (bpm·samples). `window` bounds the median's history; `minSamples` settled
// samples are needed before the sums move. `window` and `minSamples` are this build's own placeholders.
const HR_TRIGGER = Object.freeze({ k: 3, h: 25, window: 60, minSamples: 10 });

// The plausible bpm range a sample must fall in to be read at all (any other value is ignored, never clamped).
const BPM_MIN = 25;
const BPM_MAX = 240;

// Which offer a CUSUM alarm proposes. The music MATCHES the body: a sustained rise offers livelier songs, a
// sustained fall softer ones. No source rules the direction (see docs/build-plan/progress/bp-t4-offers-privacy.md
// OPEN-T4-1); one table, so the owner's ruling is a one-line change.
const TRIGGER_DIR = Object.freeze({ up: 'livelier', down: 'softer' });

// The start offer ("לעלות לאט יותר", slower_rise): offered on the first track only, only when the plan rises
// (`dir:'up'`) and the body word at that moment is one of these (the body is already quiet).
const START_OFFER_PLAN_DIR = 'up';
const START_OFFER_BODY_STATES = Object.freeze(['quiet', 'slowed']);

// Redis TTL for `offer:set:<setId>` and `offer:user:<userId>` (D-07): setLenMin + 2 h.
const OFFER_STATE_EXTRA_S = 2 * 3600;
const DEFAULT_SET_LEN_MIN = 60;

// "Match my body now" (BE-414): the bpm difference from the reference below which the body reads "as the set
// is" and the tap changes nothing.
const BODY_MATCH_DEADBAND_BPM = HR_TRIGGER.k * 2;

// The server-side source-loss sweep on this instance (seconds). A server timer is allowed (socket.md rule 4 is
// about phone timers): it only withdraws a shown offer whose source went stale; it never issues one.
const SOURCE_SWEEP_S = 5;

module.exports = Object.freeze({
  OFFER_MAX_PER_SET,
  OFFER_MIN_GAP_TRACKS,
  STRAP_FRESH_S,
  HC_FRESH_S,
  FRESH_S_BY_SOURCE,
  HR_TRIGGER,
  BPM_MIN,
  BPM_MAX,
  TRIGGER_DIR,
  START_OFFER_PLAN_DIR,
  START_OFFER_BODY_STATES,
  OFFER_STATE_EXTRA_S,
  DEFAULT_SET_LEN_MIN,
  BODY_MATCH_DEADBAND_BPM,
  SOURCE_SWEEP_S,
});
