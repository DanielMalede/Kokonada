// The app's named numbers that track 2 owns (docs/contracts/parameters.md). Tests read these, never a literal.

/** P-19 (DEC-217): the splash is shown until the app is ready, at least this long… */
export const SPLASH_MIN_MS = 600;
/** …and at most this long. */
export const SPLASH_MAX_MS = 1500;
/** A-02: under reduced motion the splash leaves with a crossfade of this length (tokens motion.reducedMotion). */
export const REDUCED_MOTION_CROSSFADE_MS = 200;
/** P-11: minutes paused before the phone ends the set with `pause_timeout` (placeholder, spec "[15]"). */
export const PAUSE_END_MIN = 15;
/**
 * A pause from outside is said on the screen only once it lasted this long: Spotify reports a short one of its own between
 * two songs. PROPOSED number.
 */
export const EXT_NOTE_MS = 1_500;
/** RA-B19: a pause Spotify did not answer in time is still the person's own when it is heard within this. PROPOSED number. */
export const LATE_PAUSE_MS = 15_000;
/** MB-754: a pause passed PAUSE_END_MIN and Spotify did not say whether it plays: it is asked again this long after. PROPOSED number. */
export const PAUSE_ASK_AGAIN_MS = 30_000;
/** RA-2: the waits before set_playing is sent again (same setId, S-03 is idempotent by setId); then the set failed. */
export const SET_PLAYING_RETRY_MS: readonly number[] = [1_000, 2_000, 4_000, 8_000];
/** RA-17: a build with no playlist_ready or playlist_error by then has failed as a timeout (the points are kept). */
export const BUILD_WATCHDOG_MS = 90_000;
/**
 * MB-790: a server that says it is still building (`playlist_building`) is waited for longer, up to this long from the press:
 * its own limit for an account whose music profile is new (biometricHandler.js GENERATION_WARMUP_CEILING_MS).
 */
export const BUILD_CEILING_MS = 180_000;
/**
 * The build says "this is taking longer than usual" after a stage took this long. The prototype's 2.2 s belongs to a demo
 * whose build takes 4.2 s; the real one may spend 18 s on choosing the music and is cut by the server at 30 s
 * (biometricHandler.js GENERATION_AI_BUDGET_MS, GENERATION_TIMEOUT_MS). PROPOSED number.
 */
export const GEN_SLOW_MS = 12_000;
/** A socket that is down this long during a build is a lost connection, not a blink (the phone's own "offline" is at once). */
export const GEN_OFF_GRACE_MS = 8_000;
/** MB-792 (prototype L972): the build's second step comes no earlier than this after the press. */
export const GEN_STEP_2_MS = 1_100;
/** MB-793: a set the server could not build yet (no music profile) is asked for again after this. PROPOSED number. */
export const GEN_ASK_AGAIN_MS = 5_000;
/**
 * MB-770: a build asked for again as the same request brings its result, or the server's word that it still works (every 30 s),
 * by then; else a new one is asked for. PROPOSED number.
 */
export const GEN_REPEAT_MS = 35_000;
/** The build a busy server refused is sent again after these waits, then it has failed. */
export const GEN_BUSY_RETRY_MS: readonly number[] = [15_000, 45_000];
/** MB-1010: a set in the way of a new one is looked at this often after the first look, while its page is in front. PROPOSED number. */
export const OTHER_SET_LOOK_MS = 60_000;
/** MB-1010 (RA-2): a set that a retry builds this long after the press waits for a press before it plays. PROPOSED number. */
export const AUTO_PLAY_MS = 180_000;
/** RA-11: an old set's music is paused this long after the new one failed, and no later: by then the person may have put it on. */
export const OLD_MUSIC_MS = 60_000;
/** Socket ack deadline for the v3 set events (client side). */
export const ACK_TIMEOUT_MS = 10_000;
/** A-03: every hit box is at least this many dp. */
export const HIT_MIN_DP = 48;
