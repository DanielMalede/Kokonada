'use strict';

// P-10: the heart-rate change that may raise an offer. A one-sided CUSUM each way on bpm against the median of
// the set's own recent settled samples. Pure and JSON-shaped, but the state is NOT shared: the offer engine holds
// it in this process (the user's held vitals, dropped at a withdrawal and after an idle spell), because it is built
// from heart rates and the shared store keeps none (SEC-380-1). A sample that lands on another instance starts a
// fresh window there. It only proposes; it never touches the music (DEC-208, ADR-0021).

const { HR_TRIGGER, BPM_MIN, BPM_MAX } = require('./params');

const emptyTrigger = () => ({ win: [], sUp: 0, sDown: 0 });

const validBpm = (bpm) => typeof bpm === 'number' && Number.isFinite(bpm) && bpm >= BPM_MIN && bpm <= BPM_MAX;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * One sample in, the next state and the alarm out.
 * @param {{win:number[], sUp:number, sDown:number}} state
 * @param {{bpm:number, settled:boolean}} sample
 * @returns {{state, fired: 'up'|'down'|null}}
 */
function stepTrigger(state, { bpm, settled }) {
  if (!settled) return { state: emptyTrigger(), fired: null };
  if (!validBpm(bpm)) return { state, fired: null };

  const prev = state && Array.isArray(state.win) ? state : emptyTrigger();
  let { sUp, sDown } = prev;
  let fired = null;
  if (prev.win.length >= HR_TRIGGER.minSamples) {
    const m = median(prev.win);
    sUp = Math.max(0, sUp + (bpm - m - HR_TRIGGER.k));
    sDown = Math.max(0, sDown + (m - bpm - HR_TRIGGER.k));
    if (sUp > HR_TRIGGER.h) fired = 'up';
    else if (sDown > HR_TRIGGER.h) fired = 'down';
    if (fired) { sUp = 0; sDown = 0; }
  }
  const win = [...prev.win, bpm].slice(-HR_TRIGGER.window);
  return { state: { win, sUp, sDown }, fired };
}

/** The reference the body is compared with: the median of the window, or null before minSamples. */
function referenceBpm(state) {
  if (!state || !Array.isArray(state.win) || state.win.length < HR_TRIGGER.minSamples) return null;
  return median(state.win);
}

module.exports = { emptyTrigger, stepTrigger, referenceBpm, validBpm, median };
