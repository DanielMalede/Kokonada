'use strict';

const { translate } = require('../biosonic/translate');
const { resolveHourContext } = require('../biosonic/affectService');
const { LINE_TARGET_HALF_WIDTH } = require('../set/params');

const round3 = (n) => Math.round(n * 1000) / 1000;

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
// BE-584: a set's track choice reads its plan's line. `energyCenter` (a finite number; the caller passes the
// line's start) replaces the energy window with centre ± LINE_TARGET_HALF_WIDTH, clamped to [0, 1]. Anything
// else leaves the targets exactly as before. It is a selection input only: it never reaches the LLM.

// eslint-disable-next-line no-unused-vars
async function buildTargets({ userId, live = {}, moodKey = null, taps = null, now = Date.now(), energyCenter = null } = {}) {
  // The server's own offset: a listener's declared offset lived in the baselines blob, which is health data.
  const { hourOfDay } = resolveHourContext(now, null);
  const activity = typeof live?.activity === 'string' ? live.activity : null;
  const targets = {
    ...translate({ live: { activity }, baselines: {}, sleep: {}, state: {}, hourOfDay, moodKey }),
    hourOfDay,
  };
  if (typeof energyCenter === 'number' && Number.isFinite(energyCenter)) {
    const c = Math.max(0, Math.min(1, energyCenter));
    targets.energyFloor = round3(Math.max(0, c - LINE_TARGET_HALF_WIDTH));
    targets.energyCeiling = round3(Math.min(1, c + LINE_TARGET_HALF_WIDTH));
  }
  targets.healthInputs = false;
  targets.healthShaped = false;
  return targets;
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

module.exports = { buildTargets, resolveHourContext, confidenceWordOf };
