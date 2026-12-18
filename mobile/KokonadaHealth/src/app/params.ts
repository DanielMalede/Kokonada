// The app's named numbers that track 2 owns (docs/contracts/parameters.md). Tests read these, never a literal.

/** P-19 (DEC-217): the splash is shown until the app is ready, at least this long… */
export const SPLASH_MIN_MS = 600;
/** …and at most this long. */
export const SPLASH_MAX_MS = 1500;
/** A-02: under reduced motion the splash leaves with a crossfade of this length (tokens motion.reducedMotion). */
export const REDUCED_MOTION_CROSSFADE_MS = 200;
/** P-11: minutes paused before the phone ends the set with `pause_timeout` (placeholder, spec "[15]"). */
export const PAUSE_END_MIN = 15;
/** Socket ack deadline for the v3 set events (client side). */
export const ACK_TIMEOUT_MS = 10_000;
/** A-03: every hit box is at least this many dp. */
export const HIT_MIN_DP = 48;
