// The app's named numbers that track 2 owns (docs/contracts/parameters.md). Tests read these, never a literal.

/** P-19 (DEC-217): the splash is shown until the app is ready, at least this long… */
export const SPLASH_MIN_MS = 600;
/** …and at most this long. */
export const SPLASH_MAX_MS = 1500;
/** A-02: under reduced motion the splash leaves with a crossfade of this length (tokens motion.reducedMotion). */
export const REDUCED_MOTION_CROSSFADE_MS = 200;
/** P-11: minutes paused before the phone ends the set with `pause_timeout` (placeholder, spec "[15]"). */
export const PAUSE_END_MIN = 15;
/** RA-2: the waits before set_playing is sent again (same setId, S-03 is idempotent by setId); then the set failed. */
export const SET_PLAYING_RETRY_MS: readonly number[] = [1_000, 2_000, 4_000, 8_000];
/** RA-17: a build with no playlist_ready or playlist_error by then has failed as a timeout (the points are kept). */
export const BUILD_WATCHDOG_MS = 90_000;
/** Socket ack deadline for the v3 set events (client side). */
export const ACK_TIMEOUT_MS = 10_000;
/** A-03: every hit box is at least this many dp. */
export const HIT_MIN_DP = 48;
