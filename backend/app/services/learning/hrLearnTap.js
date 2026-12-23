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
// samples. The window goes at the set's end and at a withdrawal (setEngine.eraseHrShifts calls forgetUser).

const setBus = require('../set/setBus');
const features = require('../../config/features');
const hrResponse = require('./hrResponse');
const P = require('../set/params');

// One strap at 1 Hz for a 30-minute track. The oldest sample goes first past it.
const MAX_SAMPLES = 1800;

// The most arrival − sampleAt lags kept to estimate a device's clock offset (RA-23): a few minutes of a 1 Hz strap.
const MAX_LAGS = 120;

// userId -> { setId, dir, contextKey, paused, index, cutoff, deadline, lags, samples: [{ bpm, at }] }
//  - index: the track the window is on; only a boundary to a later track folds it (RA-12);
//  - cutoff (server time): a sample at or before it is late and dropped (RA-11): the boundary time for a later
//    track, the opening minus HR_LEARN_OPEN_LAG_S for the first;
//  - lags: the last MAX_LAGS (arrival − sampleAt) in ms. A sample's time is the device's; its least lag is the
//    device's offset plus the least delay, so a sample counts at sampleAt + that offset on the server's clock
//    (RA-23). A late sample has a larger lag and cannot lower it; one dated over HR_LEARN_MAX_SKEW_S ahead is
//    refused before it can;
//  - deadline: the set's own end plus its grace (setLenMin · 60 + LIVE_SET_GRACE_S from set_playing); past it the
//    window is gone (RA-9).
const windows = new Map();
// userId -> the open token of the set_playing whose read is in flight (RA-20). A window is built only while its
// token is still the user's: a set_ended, a forgetUser (RA-10) or a newer set_playing replaces or removes it. The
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
    return null;
  }
  return w;
}

function onPlaying(e) {
  if (!e || typeof e.userId !== 'string' || typeof e.setId !== 'string') return undefined;
  windows.delete(e.userId);
  if (!features.hrLearningEnabled()) {
    opening.delete(e.userId);
    return undefined;
  }
  const token = { setId: e.setId };
  opening.set(e.userId, token);
  const openedAt = Date.now();
  return track((async () => {
    let m;
    try {
      m = await momentRepo().findOwned(e.userId, e.setId);
    } finally {
      // ended, erased or replaced by a newer set_playing while the moment was read: no window
      if (opening.get(e.userId) === token) opening.delete(e.userId);
      else m = null;
    }
    const plan = m && m.plan ? m.plan : null;
    if (!plan || plan.noLearn || !plan.consentGrantId) return;
    if (!hrResponse.admits({ dir: plan.dir, contextKey: m.contextKey ?? null })) return;
    const setLenMin = Number.isFinite(plan.setLenMin) ? plan.setLenMin : 0;
    windows.set(e.userId, {
      setId: e.setId,
      dir: plan.dir,
      contextKey: m.contextKey ?? null,
      paused: false,
      index: 0,
      cutoff: openedAt - P.HR_LEARN_OPEN_LAG_S * 1000,
      deadline: openedAt + (setLenMin * 60 + P.LIVE_SET_GRACE_S) * 1000,
      lags: [],
      samples: [],
    });
  })());
}

// The device's offset to the server's clock, in ms (RA-23): the least lag seen.
const offsetOf = (w) => (w.lags.length ? Math.min(...w.lags) : 0);

function onSample(e) {
  if (!e || typeof e.userId !== 'string' || !features.hrLearningEnabled()) return;
  const w = windowOf(e.userId);
  if (!w || w.paused) return;
  const at = msOf(e.sampleAt);
  if (at == null) return;
  const lag = Date.now() - at;
  if (lag < -P.HR_LEARN_MAX_SKEW_S * 1000) return; // dated too far ahead: no clock to trust
  const before = offsetOf(w);
  w.lags.push(lag);
  if (w.lags.length > MAX_LAGS) w.lags.shift();
  const offset = offsetOf(w);
  // a fresher sample shows held ones late: they go now (RA-11 on the server's clock)
  if (w.lags.length > 1 && offset < before) w.samples = w.samples.filter((x) => x.at + offset > w.cutoff);
  if (at + offset <= w.cutoff) return;
  w.samples.push({ bpm: e.bpm, at });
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
  const samples = w.samples;
  w.samples = [];
  w.index = e.toIndex;
  w.cutoff = Date.now();
  if (!features.hrLearningEnabled()) return undefined;
  const follow = hrResponse.trackFollow({ dir: w.dir, contextKey: w.contextKey, samples });
  if (follow == null) return undefined;
  return track(engine().recordHrFollow({ userId: e.userId, setId: e.setId, follow }));
}

function onEnded(e) {
  if (!e) return;
  const w = windows.get(e.userId);
  if (w && w.setId === e.setId) windows.delete(e.userId);
  const t = opening.get(e.userId);
  if (t && t.setId === e.setId) opening.delete(e.userId); // RA-20: its set_playing read builds nothing
}

/** A withdrawal (or an account's erasure): the user's in-process window goes now, and one being opened never opens. */
function forgetUser(userId) {
  const uid = String(userId);
  windows.delete(uid);
  opening.delete(uid);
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
  _reset: () => { windows.clear(); opening.clear(); },
};
