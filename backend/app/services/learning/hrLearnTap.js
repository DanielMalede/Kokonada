'use strict';

// BE-583 T3 · the heart-rate learning tap (owner 2026-12-22: B1, A2, C2). setBus subscribers, in process only.
//
// While a learnable set plays — a `down` or `up` direction, no context or `resting`, not noLearn, built under a
// health grant — it holds the current track's heart-rate samples in this process (owner A2: the raw window never
// leaves it: no store, no log, no report). At the track's boundary it turns the window into one follow value
// (hrResponse.trackFollow), drops the window, and hands the value to setEngine.recordHrFollow, which folds it into
// the live state's hrLearn {sum, n} only while the user's current grant is the one the set was built with (the same
// rule as an accepted offer's shift, BE-579). It learns from nothing else: never a skip, never a boundary's cause
// (DEC-213), and it never touches the playing set's line, its tracks or the LLM (DEC-208 as refined).
//
// Off unless HR_LEARNING_ENABLED is "true" (config/features), read at every event. A paused stretch drops its
// samples. The window goes at the set's end, at a withdrawal (setEngine.eraseHrShifts calls forgetUser) and at a
// biometric_push refused for lack of consent (SEC-379-T3-12). It opens only while the set's grant is the user's
// current one, and never holds a sample dated before that grant was given (SEC-379-T3-11).

const setBus = require('../set/setBus');
const features = require('../../config/features');
const hrResponse = require('./hrResponse');
const P = require('../set/params');

// One strap at 1 Hz for a 30-minute track. The oldest sample goes first past it.
const MAX_SAMPLES = 1800;

// The most arrival − sampleAt lags kept to estimate a phone's clock offset (RA-23): a few minutes of a 1 Hz strap.
const MAX_LAGS = 120;
// RA-27: how often the tap's own sweep frees windows past their deadline (an unref'd timer, alive only while a
// window is).
const SWEEP_MS = 60 * 1000;

// userId -> { setId, grantId, dir, contextKey, paused, index, cutoff, deadline, lags, samples: [{ bpm, at, arr, strap }] }
//  - grantId: the set's own grant (plan.consentGrantId, lower-case), so a withdrawal of one grant frees only its
//    windows (RA-42, architect Gap B);
//  - index: the track the window is on; only a boundary to a later track folds it (RA-12);
//  - cutoff (server time): a sample at or before it is late and dropped (RA-11): the boundary time for a later
//    track, for the first the later of the opening minus HR_LEARN_OPEN_LAG_S and the grant's grantedAt (T3-11);
//  - lags: the last MAX_LAGS (arrival − sampleAt) in ms of live `ble_strap` samples only (architect ruling 2). A
//    strap sample's time is the phone's: its offset is the SECOND-least lag once there are two (one sample dated
//    ahead cannot set it, RA-28), and the sample counts at sampleAt + offset on the server's clock (RA-23). A
//    `health_connect` sample carries the record's own time, which another device's clock may have stamped, so it
//    is judged at offset 0 always (RA-26). One dated over HR_LEARN_MAX_SKEW_S ahead is refused;
//  - each sample keeps its arrival (`arr`): one whose server-clock time is more than HR_LEARN_LEAD_S after it
//    arrived is an outlier and goes (RA-28);
//  - deadline: the set's own end plus its grace (setLenMin · 60 + LIVE_SET_GRACE_S from set_playing); past it the
//    window is gone, at the user's next event or the sweep, whichever is first (RA-9, RA-27).
const windows = new Map();
let sweepTimer = null;
// userId -> the open token of the set_playing whose read is in flight (RA-20). A window is built only while its
// token is still the user's: a set_ended, a forgetUser (RA-10) or a newer set_playing replaces or removes it; a
// forgetUser of one grant marks the token instead, and a plan built under that grant then opens nothing (RA-42). The
// entry lives only while that read does (RA-25 / SEC-379-T3-7).
const opening = new Map();

const inflight = new Set();
function track(p) {
  inflight.add(p);
  // SEC-379-T3-3: the setBus wrapper reports the rejection; this chain only keeps count, and must not raise it again.
  p.finally(() => inflight.delete(p)).catch(() => {});
  return p;
}

// Lazy: the set engine requires this module to install it.
const engine = () => require('../set/setEngine');
const momentRepo = () => require('../../repositories/momentRepo');

const idOf = (v) => (v == null ? '' : String(v).toLowerCase());

const msOf = (at) => {
  const ms = typeof at === 'string' ? Date.parse(at) : typeof at === 'number' ? at : NaN;
  return Number.isFinite(ms) ? ms : null;
};

// The user's live window, or null; one past its deadline is dropped here.
function windowOf(userId) {
  const w = windows.get(userId);
  if (!w) return null;
  if (Date.now() > w.deadline) {
    windows.delete(userId);
    stopSweepIfIdle();
    return null;
  }
  return w;
}

function onPlaying(e) {
  if (!e || typeof e.userId !== 'string' || typeof e.setId !== 'string') return undefined;
  windows.delete(e.userId);
  if (!features.hrLearningEnabled()) {
    opening.delete(e.userId);
    stopSweepIfIdle();
    return undefined;
  }
  const token = { setId: e.setId, forgot: new Set() };
  opening.set(e.userId, token);
  const openedAt = Date.now();
  return track((async () => {
    let m;
    let grant = null;
    try {
      m = await momentRepo().findOwned(e.userId, e.setId);
      // SEC-379-T3-11: the grant's own time bounds the first cutoff; a set whose grant is no longer the current one
      // opens no window (it could hold samples it may never fold)
      if (m && m.plan && m.plan.consentGrantId) grant = await engine().currentGrant(e.userId);
    } finally {
      // ended, erased or replaced by a newer set_playing while the moment was read: no window
      if (opening.get(e.userId) === token) opening.delete(e.userId);
      else m = null;
    }
    const plan = m && m.plan ? m.plan : null;
    if (!plan || plan.noLearn || !plan.consentGrantId) return;
    const grantId = idOf(plan.consentGrantId);
    if (!grant || grant.id !== grantId || token.forgot.has(grantId)) return;
    if (!hrResponse.admits({ dir: plan.dir, contextKey: m.contextKey ?? null })) return;
    const setLenMin = Number.isFinite(plan.setLenMin) ? plan.setLenMin : 0;
    const grantedAt = msOf(grant.grantedAt instanceof Date ? grant.grantedAt.getTime() : grant.grantedAt);
    windows.set(e.userId, {
      setId: e.setId,
      grantId,
      dir: plan.dir,
      contextKey: m.contextKey ?? null,
      paused: false,
      index: 0,
      // a sample dated at the grant's own instant counts (the cutoff itself is excluded)
      cutoff: Math.max(openedAt - P.HR_LEARN_OPEN_LAG_S * 1000, grantedAt == null ? -Infinity : grantedAt - 1),
      deadline: openedAt + (setLenMin * 60 + P.LIVE_SET_GRACE_S) * 1000,
      lags: [],
      samples: [],
    });
    startSweep();
  })());
}

// The phone's strap offset to the server's clock, in ms: the second-least lag once there are two (RA-28), the one
// lag before that, 0 with none.
function offsetOf(w) {
  if (!w.lags.length) return 0;
  if (w.lags.length === 1) return w.lags[0];
  let a = Infinity;
  let b = Infinity;
  for (const l of w.lags) {
    if (l < a) { b = a; a = l; } else if (l < b) b = l;
  }
  return b;
}

// Does a held sample count? On the server's clock it falls after the cutoff, and no more than HR_LEARN_LEAD_S after
// its own arrival.
function counts(w, x, offset) {
  const t = x.at + (x.strap ? offset : 0);
  return t > w.cutoff && t <= x.arr + P.HR_LEARN_LEAD_S * 1000;
}

function onSample(e) {
  if (!e || typeof e.userId !== 'string' || !features.hrLearningEnabled()) return;
  const w = windowOf(e.userId);
  if (!w || w.paused) return;
  const at = msOf(e.sampleAt);
  if (at == null) return;
  const arr = Date.now();
  const strap = e.source === 'ble_strap';
  if (at - arr > P.HR_LEARN_MAX_SKEW_S * 1000) return; // dated too far ahead: no clock to trust
  if (strap) {
    const before = offsetOf(w);
    w.lags.push(arr - at);
    if (w.lags.length > MAX_LAGS) w.lags.shift();
    const offset = offsetOf(w);
    // a new offset judges the held strap samples again (RA-11 on the server's clock)
    if (offset !== before) w.samples = w.samples.filter((x) => !x.strap || counts(w, x, offset));
  }
  const x = { bpm: e.bpm, at, arr, strap };
  if (!counts(w, x, offsetOf(w))) return;
  w.samples.push(x);
  if (w.samples.length > MAX_SAMPLES) w.samples.shift();
}

function onPlayback(e) {
  const w = e && windowOf(e.userId);
  if (!w || w.setId !== e.setId) return;
  w.paused = e.state !== 'playing';
  if (w.paused) w.samples = [];
}

function onBoundary(e) {
  const w = e && windowOf(e.userId);
  if (!w || w.setId !== e.setId) return undefined;
  if (!(Number.isSafeInteger(e.toIndex) && w.index < e.toIndex)) return undefined; // a repeated or older boundary
  const offset = offsetOf(w);
  // RA-37: the slope is taken on the same (server) clock the samples were judged on
  const samples = w.samples.filter((x) => counts(w, x, offset)).map((x) => ({ bpm: x.bpm, at: x.at + (x.strap ? offset : 0) }));
  w.samples = [];
  w.index = e.toIndex;
  w.cutoff = Date.now();
  if (!features.hrLearningEnabled()) return undefined;
  const follow = hrResponse.trackFollow({ dir: w.dir, contextKey: w.contextKey, samples });
  if (follow == null) return undefined;
  return track(engine().recordHrFollow({ userId: e.userId, setId: e.setId, follow }));
}

/** RA-27: frees every window past its deadline, and every window with the switch off; the timer goes with the last. */
function sweep() {
  const off = !features.hrLearningEnabled();
  const now = Date.now();
  for (const [uid, w] of windows) if (off || now > w.deadline) windows.delete(uid);
  stopSweepIfIdle();
}

function startSweep() {
  if (sweepTimer || windows.size === 0) return;
  sweepTimer = setInterval(sweep, SWEEP_MS);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref(); // never holds the process open
}

function stopSweepIfIdle() {
  if (windows.size === 0 && sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
}

function onEnded(e) {
  if (!e) return;
  const w = windows.get(e.userId);
  if (w && w.setId === e.setId) windows.delete(e.userId);
  stopSweepIfIdle();
  const t = opening.get(e.userId);
  if (t && t.setId === e.setId) opening.delete(e.userId); // RA-20: its set_playing read builds nothing
}

/**
 * A withdrawal (or an account's erasure, or a push refused for lack of consent): the user's in-process window goes
 * now, and one being opened never opens. RA-42 / architect Gap B: one signature for both,
 * forgetUser(userId, { setId?, grantId? }): with neither, every window of the user (as before); with a setId, only
 * that set's; with a grantId, only a set built under that grant (compared lower-case), the form a grant-scoped
 * erasure and BE-612's cross-instance message use. Both given: a window must match both.
 */
function forgetUser(userId, { setId = null, grantId = null } = {}) {
  const uid = String(userId);
  const sid = setId == null ? null : String(setId);
  const gid = grantId == null ? null : idOf(grantId);
  const w = windows.get(uid);
  if (w && (sid == null || w.setId === sid) && (gid == null || w.grantId === gid)) windows.delete(uid);
  const t = opening.get(uid);
  if (t && (sid == null || t.setId === sid)) {
    if (gid == null) opening.delete(uid);
    else t.forgot.add(gid); // its plan is not read yet: the read decides
  }
  stopSweepIfIdle();
}

let installed = false;
const LISTENERS = [
  [setBus.EVENTS.SET_PLAYING, onPlaying],
  [setBus.EVENTS.HR_SAMPLE, onSample],
  [setBus.EVENTS.SET_PLAYBACK, onPlayback],
  [setBus.EVENTS.SET_BOUNDARY, onBoundary],
  [setBus.EVENTS.SET_ENDED, onEnded],
];

/** Subscribes once; the set engine calls it when it loads. */
function install() {
  if (installed) return;
  installed = true;
  for (const [event, fn] of LISTENERS) setBus.on(event, fn);
}

module.exports = {
  install,
  forgetUser,
  _drain: () => Promise.all([...inflight]),
  _held: () => [...windows.values()].reduce((a, w) => a + w.samples.length, 0), // samples held in process
  _bookkeeping: () => opening.size, // per-user entries held for in-flight set_playing reads
  _sweep: sweep,
  _sweepTimer: () => sweepTimer,
  _reset: () => { windows.clear(); opening.clear(); stopSweepIfIdle(); },
};
