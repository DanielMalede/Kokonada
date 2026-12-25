'use strict';

const { translate } = require('../biosonic/translate');
const { resolveHourContext } = require('../biosonic/affectService');
const { LINE_TARGET_HALF_WIDTH } = require('../set/params');

const round3 = (n) => Math.round(n * 1000) / 1000;
const unit = (v) => round3(Math.max(0, Math.min(1, v)));

// A line both of whose ends are finite numbers, moved inside [0, 1] whole so its fall or rise is kept (RA-25: an
// hrBias that pushes both ends past one edge must not flatten it); a line wider than [0, 1] is clamped. Its shape
// (line.js planLine: 'flat' for a chosen stay) rides along when it is a string (ARCH-1). Else null.
function lineOf(l) {
  if (!l || typeof l !== 'object') return null;
  let { start, end } = l;
  if (typeof start !== 'number' || !Number.isFinite(start) || typeof end !== 'number' || !Number.isFinite(end)) return null;
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  if (hi - lo <= 1) {
    const by = lo < 0 ? -lo : hi > 1 ? 1 - hi : 0;
    start += by;
    end += by;
  }
  return { start: unit(start), end: unit(end), shape: typeof l.shape === 'string' ? l.shape : null };
}

// RA-21: the planner orders a set by its archetype, and only the `ease` ones follow trajectory.start/end. A line
// that falls is a wind-down, one that rises a lift; a level line names none (the band's own shape stands).
// ARCH-1: a line the user chose to keep level (shape 'flat') is steady, not the band's arc (a workout band would
// otherwise climb to its ceiling); on a cadence-locked run it names none, so the `cadence-locked` arc applies.
function archetypeOf(line, cadenceLocked) {
  if (line.shape === 'flat') return cadenceLocked ? null : 'steady';
  return line.start > line.end ? 'monotone-wind-down' : line.start < line.end ? 'gentle-lift' : null;
}

// The biosonic targets of a set, from the user's own choices only (DEC-208, R-04): the mood the taps resolve to,
// the context the user chose, and the clock. Nothing else is read.
//
// What this no longer reads, by ruling: a live heart rate, the cached personal baselines, the stored health
// profile (sleep, HRV, body battery, readiness), the stored nights, and the affect estimate with the wellbeing
// regulator that decorated the targets from it. Heart rate may only OFFER a change, which the user accepts or
// declines (DEC-210, track 4); it never shapes a set. Only the chosen context reaches translate() — a `live`
// object from an older caller may still carry a heart rate, and it is dropped here unread.
//
// The energy-line planner and the feature store stay (architect F7); the set's line is the user's (DEC-209).
// `healthInputs` and `healthShaped` stay on the targets, always false, for the consumers that fail closed on them
// (the discovery captions, the receipt's aims).
//
// BE-584: a set's track choice reads its plan's line. `energyLine` ({ start, end }, both finite numbers; the caller
// passes the plan's line) replaces the energy window with one that spans the line, [min − hw, max + hw], where hw is
// LINE_TARGET_HALF_WIDTH or half the plain window, whichever is wider, so the line never narrows the pool the band
// lets through (RA-14); a window that leaves [0, 1] is moved back inside whole, keeping its width. The targets carry
// trajectory.start/end.energy = the line's ends, which the trajectory planner reads to order the set (RA-13), and
// the archetype that makes it follow them (RA-21).
// Anything else leaves the targets exactly as before. A selection input only: it never reaches the LLM.

// Nothing here waits: the song pick after a press calls it inside a compare-and-set (BE-417).
function buildTargetsSync({ live = {}, moodKey = null, now = Date.now(), energyLine = null } = {}) {
  // The server's own offset: a listener's declared offset lived in the baselines blob, which is health data.
  const { hourOfDay } = resolveHourContext(now, null);
  const activity = typeof live?.activity === 'string' ? live.activity : null;
  const targets = {
    ...translate({ live: { activity }, baselines: {}, sleep: {}, state: {}, hourOfDay, moodKey }),
    hourOfDay,
  };
  const line = lineOf(energyLine);
  if (line) {
    const hw = Math.max(LINE_TARGET_HALF_WIDTH, (targets.energyCeiling - targets.energyFloor) / 2);
    let floor = Math.min(line.start, line.end) - hw;
    let ceil = Math.max(line.start, line.end) + hw;
    if (ceil - floor >= 1) {
      floor = 0;
      ceil = 1;
    } else {
      if (floor < 0) { ceil -= floor; floor = 0; }
      if (ceil > 1) { floor -= ceil - 1; ceil = 1; }
    }
    targets.energyFloor = round3(floor);
    targets.energyCeiling = round3(ceil);
    const archetype = archetypeOf(line, targets.cadenceLocked === true);
    targets.trajectory = { ...(archetype ? { archetype } : {}), start: { energy: line.start }, end: { energy: line.end } };
  }
  targets.healthInputs = false;
  targets.healthShaped = false;
  return targets;
}

// eslint-disable-next-line no-unused-vars
async function buildTargets({ userId, live = {}, moodKey = null, taps = null, now = Date.now(), energyLine = null } = {}) {
  return buildTargetsSync({ live, moodKey, now, energyLine });
}

/**
 * The estimate's confidence as a word (low | medium | high), or null for a value that is not a finite number in
 * [0, 1]. Kept for the receipt's callers; a set's targets no longer carry an estimate.
 */
function confidenceWordOf(confidence) {
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) return null;
  if (confidence < 0.5) return 'low';
  if (confidence < 0.75) return 'medium';
  return 'high';
}

module.exports = { buildTargets, buildTargetsSync, resolveHourContext, confidenceWordOf };
