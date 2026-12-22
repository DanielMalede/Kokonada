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

// One strap at 1 Hz for a 30-minute track. The oldest sample goes first past it.
const MAX_SAMPLES = 1800;

// userId -> { setId, dir, contextKey, paused, samples: [{ bpm, at }] }
const windows = new Map();

const inflight = new Set();
function track(p) {
  inflight.add(p);
  p.finally(() => inflight.delete(p));
  return p;
}

// Lazy: the set engine requires this module to install it.
const engine = () => require('../set/setEngine');
const momentRepo = () => require('../../repositories/momentRepo');

function onPlaying(e) {
  if (!e || typeof e.userId !== 'string' || typeof e.setId !== 'string') return undefined;
  windows.delete(e.userId);
  if (!features.hrLearningEnabled()) return undefined;
  return track((async () => {
    const m = await momentRepo().findOwned(e.userId, e.setId);
    const plan = m && m.plan ? m.plan : null;
    if (!plan || plan.noLearn || !plan.consentGrantId) return;
    if (!hrResponse.admits({ dir: plan.dir, contextKey: m.contextKey ?? null })) return;
    windows.set(e.userId, { setId: e.setId, dir: plan.dir, contextKey: m.contextKey ?? null, paused: false, samples: [] });
  })());
}

function onSample(e) {
  if (!e || typeof e.userId !== 'string' || !features.hrLearningEnabled()) return;
  const w = windows.get(e.userId);
  if (!w || w.paused) return;
  w.samples.push({ bpm: e.bpm, at: e.sampleAt });
  if (w.samples.length > MAX_SAMPLES) w.samples.shift();
}

function onPlayback(e) {
  const w = e && windows.get(e.userId);
  if (!w || w.setId !== e.setId) return;
  w.paused = e.state !== 'playing';
  if (w.paused) w.samples = [];
}

function onBoundary(e) {
  const w = e && windows.get(e.userId);
  if (!w || w.setId !== e.setId) return undefined;
  const samples = w.samples;
  w.samples = [];
  if (!features.hrLearningEnabled()) return undefined;
  const follow = hrResponse.trackFollow({ dir: w.dir, contextKey: w.contextKey, samples });
  if (follow == null) return undefined;
  return track(engine().recordHrFollow({ userId: e.userId, setId: e.setId, follow }));
}

function onEnded(e) {
  const w = e && windows.get(e.userId);
  if (w && w.setId === e.setId) windows.delete(e.userId);
}

/** A withdrawal (or an account's erasure): the user's in-process window goes now. */
function forgetUser(userId) {
  windows.delete(String(userId));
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
  _reset: () => windows.clear(),
};
