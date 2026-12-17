'use strict';

// The set as an energy line (DEC-209, D-02). Pure: no I/O, no clock, no heart rate.
// - start: the song energy of the first track, from the taps and the context only (DEC-208);
// - end: from the start and the direction chosen in music words (planDir);
// - a steer shifts the rest of the line from the next track (or the one after, inside the late cutoff).

const P = require('./params');
const { isVocab } = require('../../contracts/wire');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const round2 = (v) => Math.round(v * 100) / 100;

// How a chosen context moves the start (placeholder values, OPEN-09).
const CONTEXT_OFFSET = Object.freeze({
  resting: -0.12,
  walking: 0.04,
  commuting: 0,
  running: 0.2,
  workout: 0.22,
});

function centroid(taps) {
  const pts = Array.isArray(taps) ? taps.filter((t) => Number.isFinite(t?.x) && Number.isFinite(t?.y)) : [];
  if (pts.length === 0) return { x: 0, y: 0 };
  const sum = pts.reduce((a, t) => ({ x: a.x + t.x, y: a.y + t.y }), { x: 0, y: 0 });
  return { x: sum.x / pts.length, y: sum.y / pts.length };
}

/** Song energy of the first track, in [0,1], from the taps' arousal and the chosen context. */
function startEnergy(taps, contextKey) {
  const { y } = centroid(taps);
  const ctx = contextKey && isVocab('contextKey', contextKey) ? CONTEXT_OFFSET[contextKey] : 0;
  return round2(clamp01(0.5 + 0.35 * y + ctx));
}

/** The planned line for a start and a direction. Throws on a direction outside the closed list. */
function planLine(start, dir) {
  if (!isVocab('planDir', dir)) throw new Error('planLine: unknown direction');
  const s = round2(clamp01(start));
  if (dir === 'down') return { start: s, end: round2(clamp01(s - P.DIR_DELTA)), shape: 'ease_down' };
  if (dir === 'up') return { start: s, end: round2(clamp01(s + P.DIR_DELTA)), shape: 'ease_up' };
  return { start: s, end: s, shape: dir === 'stay' ? 'flat' : 'auto' };
}

/** Energy asked of track `i` of `n`, plus a shift, clamped to [0,1]. */
function energyAt(l, i, n, shift = 0) {
  const t = n > 1 ? Math.min(1, Math.max(0, i / (n - 1))) : 0;
  return clamp01(l.start + (l.end - l.start) * t + shift);
}

/** One steer press on a cumulative shift; refused past STEER_MAX_CUM from the planned line. */
function applySteer(shift, dir, step = P.STEER_STEP) {
  if (!isVocab('steerDir', dir)) return { ok: false, code: 'BAD_PAYLOAD' };
  const d = dir === 'softer' ? -1 : 1;
  const next = round2(shift + d * step);
  if (Math.abs(next) > P.STEER_MAX_CUM + 1e-9) return { ok: false, code: 'STEER_LIMIT' };
  return { ok: true, shift: next, d };
}

/** A change asked `msToTrackEnd` before the end of the playing track lands on the next one, or the one after. */
function appliesFrom(msToTrackEnd) {
  if (!Number.isFinite(msToTrackEnd)) return 'next';
  return msToTrackEnd < P.LATE_CHANGE_CUTOFF_S * 1000 ? 'after_next' : 'next';
}

module.exports = { startEnergy, planLine, energyAt, applySteer, appliesFrom, centroid, CONTEXT_OFFSET };
