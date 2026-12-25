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

// "Match my body now" (BE-414): the direction a user's tap moves the set to, from the body word at that moment.
// The music follows the body; "steady" changes nothing. Placeholder with TRIGGER_DIR (OPEN-T4-1).
const BODY_MATCH_DIR = Object.freeze({ quiet: 'softer', slowed: 'softer', steady: null, brisk: 'livelier', active: 'livelier' });
// The MomentRow kind a "match my body now" shift is recorded under. wire.js (track 3, frozen) has no
// `body_match` kind yet; until a contract bump adds it, the row reads as an accepted HR change (addendum A-T4-2).
const BODY_MATCH_ROW_KIND = 'offer_accepted';

// How long the sample path may reuse a read of the current grant (ms). Answers and taps always read it fresh;
// a withdrawal clears it on every instance at once (kokonada:consent).
const GRANT_CACHE_MS = 5000;

// P-06 is track 3's (services/set/params.js LATE_CHANGE_CUTOFF_S); this is the contract value, used until it is
// injected.
const LATE_CHANGE_CUTOFF_S_FALLBACK = 15;

// Idempotency keys kept per set (answers and body-match taps).
const MAX_IDEM_KEYS = 32;

// The server-side source-loss sweep on this instance (seconds). A server timer is allowed (socket.md rule 4 is
// about phone timers): it only withdraws a shown offer whose source went stale; it never issues one.
const SOURCE_SWEEP_S = 5;

// SEC-380-2: a user's in-process held state (CUSUM window, last word, latest sample) is evicted by the sweep once
// no sample has arrived for this long (seconds); far past every source's freshness window. In memory only: it is
// not a retention period of any stored data.
const LOCAL_IDLE_EVICT_S = 600;

// SEC-380-4: each socket may send at most `max` offer requests (offer_shown, offer_answer, body_match together)
// per `windowMs`; a refused request is not counted (the playbackEvent limiter's rule).
const OFFER_SOCKET_RATE = Object.freeze({ max: 10, windowMs: 10_000 });

// RA-305, RA-310: the sample path runs about once a second, so what failed on it (an owed change, the baseline read)
// is tried again at most this often (ms).
const RETRY_AFTER_MS = 10_000;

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
  BODY_MATCH_DIR,
  BODY_MATCH_ROW_KIND,
  GRANT_CACHE_MS,
  LATE_CHANGE_CUTOFF_S_FALLBACK,
  MAX_IDEM_KEYS,
  SOURCE_SWEEP_S,
  LOCAL_IDLE_EVICT_S,
  OFFER_SOCKET_RATE,
  RETRY_AFTER_MS,
});
