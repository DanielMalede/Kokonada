'use strict';

// BE-583 T2 · did the body follow the set's chosen direction? Pure: no clock, no store, no network, no log.
// Input is the set's direction, its context and ONE track's in-process window of heart-rate samples; nothing else
// (skips and their cause are never learned, DEC-213; owner B1, 2026-12-22). The raw window never leaves the
// process: only the follow value, folded into {sum, n}, does (owner A2).

const P = require('../set/params');

const BPM_MIN = 30;
const BPM_MAX = 230;
const round3 = (n) => Math.round(n * 1000) / 1000;
const clamp1 = (v) => Math.max(-1, Math.min(1, v));

/** Is this set's heart rate ever learned from? Only a `down` / `up` set with no context or `resting`. */
function admits({ dir, contextKey } = {}) {
  return P.HR_LEARN_DIRS.includes(dir) && P.HR_LEARN_CONTEXTS.includes(contextKey ?? null);
}

function msOf(at) {
  const ms = typeof at === 'number' ? at : typeof at === 'string' ? Date.parse(at) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/**
 * One track's follow in [-1, 1]: the least-squares slope of its samples in bpm/min, signed by the direction
 * (a falling heart rate follows `down`), over HR_SLOPE_REF and capped. Null when the track tells nothing.
 */
function trackFollow({ dir, contextKey, samples }) {
  if (!admits({ dir, contextKey })) return null;
  const pts = [];
  for (const s of Array.isArray(samples) ? samples : []) {
    if (!s || typeof s.bpm !== 'number' || !Number.isFinite(s.bpm) || s.bpm < BPM_MIN || s.bpm > BPM_MAX) continue;
    const t = msOf(s.at);
    if (t == null) continue;
    pts.push([t / 60000, s.bpm]);
  }
  if (pts.length < P.HR_LEARN_MIN_SAMPLES) return null;
  let tMin = Infinity;
  let tMax = -Infinity;
  for (const [t] of pts) { if (t < tMin) tMin = t; if (t > tMax) tMax = t; }
  if ((tMax - tMin) * 60 < P.HR_LEARN_MIN_SPAN_S) return null;
  const mt = pts.reduce((a, [t]) => a + t, 0) / pts.length;
  const mb = pts.reduce((a, [, b]) => a + b, 0) / pts.length;
  let num = 0;
  let den = 0;
  for (const [t, b] of pts) { num += (t - mt) * (b - mb); den += (t - mt) ** 2; }
  if (!(den > 0)) return null;
  const slope = num / den; // bpm per minute
  const sign = dir === 'down' ? -1 : 1;
  return round3(clamp1((sign * slope) / P.HR_SLOPE_REF)) + 0; // + 0: never -0
}

/** Fold one track's follow into the set's {sum, n}; a null follow changes nothing. */
function add(acc, follow) {
  const a = acc && Number.isFinite(acc.sum) && Number.isInteger(acc.n) ? acc : { sum: 0, n: 0 };
  if (typeof follow !== 'number' || !Number.isFinite(follow)) return { sum: a.sum, n: a.n };
  return { sum: round3(a.sum + clamp1(follow)), n: a.n + 1 };
}

/** The set's value: the mean follow of its tracks, from HR_LEARN_MIN_TRACKS tracks on; else null. */
function setValue(acc) {
  if (!acc || typeof acc.sum !== 'number' || !Number.isFinite(acc.sum) || !Number.isInteger(acc.n)) return null;
  if (acc.n < P.HR_LEARN_MIN_TRACKS) return null;
  return round3(clamp1(acc.sum / acc.n)) + 0;
}

module.exports = { admits, trackFollow, add, setValue };
