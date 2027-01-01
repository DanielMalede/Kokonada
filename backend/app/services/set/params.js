'use strict';

// Track 3's named constants (docs/contracts/parameters.md). Tests read these names, never a literal.
// Placeholder values (OPEN-09) are marked; designer and the owner confirm them after the tester round.
//
// The three retention constants (P-14…P-16) belong in backend/app/config/retention.js under seam SM-5, which
// has not added them; that file is track 4's. They live here until a contract PR moves them, and each is a T5
// constant: owner (b) approval at deploy before any TTL index built from it reaches production.

const P = Object.freeze({
  // P-06 · s before the end of a track after which a shift lands one track later (placeholder, OPEN-08)
  LATE_CHANGE_CUTOFF_S: 15,
  // P-07 · song energy (0–1) per steer press, applied to the rest of the line (placeholder)
  STEER_STEP: 0.08,
  // P-08 · max total shift from the planned line, either way (placeholder)
  STEER_MAX_CUM: 0.24,
  // BE-417 · a press on songs without features: the most presses that act on one side; the reserve's songs a side and
  // the time its whole fetch may take; the songs of the scored head on the path with features (all placeholders, OPEN)
  STEER_LEVEL_MAX_PRESSES: 2,
  TAIL_RESERVE_PER_SIDE: 25,
  TAIL_RESERVE_BUDGET_MS: 20000,
  TAIL_HEAD: 12,
  // BE-815 · minutes a song takes when a sloped set's line is laid over its songs (P-43, proposed)
  LINE_SONG_MIN: 3.5,
  // P-09 · an accepted offer moves the line like one press (placeholder)
  OFFER_STEP: 0.08,
  // P-12 · probability "התאים?" is asked once answers are stable; 1 before (fixed, owner 2026-12-16)
  FIT_ASK_RATE_STABLE: 1 / 3,
  // P-13 · stable = at least this many asked answers, and a Brier score at most FIT_STABLE_BRIER over the last
  // FIT_STABLE_WINDOW asked answers (placeholder)
  FIT_STABLE_MIN_ASKED: 6,
  FIT_STABLE_BRIER: 0.2,
  FIT_STABLE_WINDOW: 10,
  // P-18 · contributing moments before a facet shows, and the row weights (placeholder)
  LEARN_MIN_N: 3,
  LEARN_WEIGHTS: Object.freeze({ plan: 0.5, steer: 1, answerAsked: 1, answerVolunteered: 0.5, hr: 0.5 }),
  // P-29 · s between set_start and set_playing (placeholder)
  PENDING_SET_TTL_S: 900,
  // How far the end of a `down` / `up` line moves from its start (placeholder, not in parameters.md yet)
  DIR_DELTA: 0.3,
  // How far the learned energy bias may move a set's start, either way (placeholder, not in parameters.md yet)
  LEARN_BIAS_MAX: 0.12,
  // BE-584 · half the width of the energy window a set's track choice reads around its line (placeholder, OPEN;
  // the discovery measurement's band uses the same 0.15)
  LINE_TARGET_HALF_WIDTH: 0.15,
  // BE-583 · heart-rate learning (owner 2026-12-22, B1/A2/C2; all placeholders, OPEN). A track's window counts
  // from HR_LEARN_MIN_SAMPLES samples over HR_LEARN_MIN_SPAN_S s; a set's value from HR_LEARN_MIN_TRACKS such
  // tracks. A heart rate moving HR_SLOPE_REF bpm/min the chosen way is a full follow. Only `down` / `up` sets,
  // only with no context or `resting`. The learned hrBias moves a later set's start by LEARN_HR_BIAS_MAX at most
  // and never takes |bias + hrBias| past LEARN_BIAS_MAX. Its rows keep HR_ROW_RETENTION_DAYS (30).
  HR_LEARN_MIN_SAMPLES: 6,
  HR_LEARN_MIN_SPAN_S: 60,
  HR_LEARN_MIN_TRACKS: 3,
  // RA-11 · how far before set_playing a first track's sample may be dated and still count (Health Connect batches
  // arrive late with their device time; placeholder, OPEN)
  HR_LEARN_OPEN_LAG_S: 30,
  // RA-23 · a sample dated more than this many seconds ahead of the server's clock is refused: the device's clock
  // offset is estimated from the freshest samples, and none that far ahead is trusted (placeholder, OPEN)
  HR_LEARN_MAX_SKEW_S: 300,
  // RA-28 (architect ruling 2) · a sample whose time on the server's clock is more than this many seconds after it
  // arrived is an outlier and never counts (placeholder, OPEN)
  HR_LEARN_LEAD_S: 5,
  HR_SLOPE_REF: 2,
  HR_LEARN_DIRS: Object.freeze(['down', 'up']),
  HR_LEARN_CONTEXTS: Object.freeze([null, 'resting']),
  LEARN_HR_BIAS_MAX: 0.06,
  // Live set state lives this long past the set's own length (D-07: setLenMin + 2 h)
  LIVE_SET_GRACE_S: 2 * 3600,
  // Idempotency replay window (D-07 idem:*)
  IDEM_TTL_S: 24 * 3600,
  // RA-3 · the claim a first delivery holds while it acts, how long a repeat waits for its record, and how often it
  // looks (not in parameters.md: engineering bounds, not product values)
  IDEM_CLAIM_TTL_S: 30,
  IDEM_WAIT_MS: 5000,
  IDEM_POLL_MS: 20,
  // SEC-379-4 · the set doors' token buckets, per socket and per user: `burst` requests at once, refilled at `perSec`
  // (socket.md: RATE_LIMITED; placeholder, not in parameters.md yet)
  SOCKET_RATE: Object.freeze({ burst: 20, perSec: 5 }),
  USER_RATE: Object.freeze({ burst: 40, perSec: 10 }),
  // P-46 (BE-624) · builds that may search Spotify, one budget per account over its sockets, counted when a build comes to its
  // search (a set_start, a request_playlist, one that waited); `burst` at once, then one a minute. PROPOSED. The phone asks again
  // by itself 15 s and 45 s after a refusal (GEN_BUSY_RETRY_MS), so one refused build is taken within that minute.
  SEARCH_BUILD_RATE: Object.freeze({ burst: 10, perSec: 1 / 60 }),
  // BE-781 (SEC-BP-6) · biometric_push's bucket, per socket and per user, kept apart from the set doors' (one user's heart-rate
  // stream must not spend that user's set_start budget). A strap sends about one reading a second and Health Connect far
  // fewer; 5 a second sustained with a burst of 30 per socket (10 and 60 per user, two sockets) is several times that.
  BIOMETRIC_PUSH_SOCKET_RATE: Object.freeze({ burst: 30, perSec: 5 }),
  BIOMETRIC_PUSH_USER_RATE: Object.freeze({ burst: 60, perSec: 10 }),
  // P-14, P-16 · T5, owner (b) at deploy. P-15 (the 16–17 window) is dropped: one 90-day window for everyone
  // (owner ruling 2026-12-22, BE-568).
  LEARN_RETENTION_DAYS: 90,
  HR_ROW_RETENTION_DAYS: 30,
  // The playlist searches and reads one discovery pass may make, on every step (P-36), and the one deadline, in ms, that all its
  // reads past the pass's own share share: they widen a pool already in hand and may never cost it (PROPOSED).
  DISCOVERY_REQUEST_CEILING: 5,
  DISCOVERY_EXTRA_READ_MS: 2500,
  // What a pass still needs after its reads, for the artists' tags: an extra read is started only while both fit (PROPOSED).
  DISCOVERY_TAGGING_MARGIN_MS: 1500,
  // And for the genre top-up (six search pages), where the reads so far hold less than a pool, so that it follows them (PROPOSED).
  DISCOVERY_TOPUP_MS: 3000,
  // What a pass still does after the artists' tags, which are cut this long before it ends (PROPOSED).
  DISCOVERY_AFTER_TAGS_MS: 500,
});

module.exports = P;
