'use strict';

// Track 3's set engine, for the one thing a health-consent withdrawal needs from it (BE-567, owner ruling
// 2026-12-22): the heart-rate offer shifts of the user's playing set are erased, the pending ones (`src:'hr'` in
// `pendingShifts`) and the ones already folded into `lineShift`.
//   eraseHrShifts({ userId }) → { erased }
//
// The engine BINDS itself here when it loads (`bind({ eraseHrShifts })`), rather than this module requiring it:
// the privacy services reach this file, and requiring the set engine would pull its whole closure (the learning
// ledger, the plan repository, the token signer) into every module that reaches consent.js — the same reason
// consentChannel.bindEngine exists. Nothing is ever skipped in silence:
//   - bound: the engine's eraser runs, and its failure is the caller's to record ('set-hr-shifts');
//   - not bound, and no set engine ships on this build: no live set can hold a shift, so there is nothing to erase;
//   - not bound, but a set engine ships: the erasure is owed, so this throws and the withdrawal records it.
// Never logs.

let impl = null;
function bind(engine) {
  impl = engine && typeof engine.eraseHrShifts === 'function' ? engine : null;
}

const defaultShippedProbe = () => {
  try {
    require.resolve('../set/setEngine');
    return true;
  } catch {
    return false;
  }
};
let shippedProbe = defaultShippedProbe;
/** Test seam: replace the "does a set engine ship on this build" probe (null restores it). */
function _setShippedProbe(probe) { shippedProbe = typeof probe === 'function' ? probe : defaultShippedProbe; }

async function eraseHrShifts({ userId }) {
  if (impl) return impl.eraseHrShifts({ userId: String(userId) });
  if (!shippedProbe()) return { erased: 0 };
  throw new Error('the set engine has not bound its heart-rate shift eraser');
}

module.exports = { bind, eraseHrShifts, _setShippedProbe };
