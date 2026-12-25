'use strict';

// Track 3's set engine, for the one thing a health-consent withdrawal needs from it (BE-567, owner ruling
// 2026-12-22): the heart-rate offer shifts of the user's playing set are erased, the pending ones (`src:'hr'` in
// `pendingShifts`) and the ones already folded into `lineShift`.
//   eraseHrShifts({ userId, grantId? }) → { erased }
//
// RA-31: the engine module exports eraseHrShifts and nothing calls bind() on it, so this port resolves the engine itself
// on first use (services/privacy/optionalModule; loaded at call time, never at require time, so the engine's closure
// never loads with consent.js). Nothing is ever skipped in silence:
//   - an engine passed to bind() (a test stand-in) runs first;
//   - the engine module itself is not on the build: no live set can hold a shift, so there is nothing to erase;
//   - the engine is there but fails to load, or exports no eraseHrShifts: the erasure is owed, so this throws and the
//     withdrawal records it ('set-hr-shifts').
// Never logs.

const { loadOptional } = require('../privacy/optionalModule');

const ENGINE_SPECIFIER = '../set/setEngine';

let impl = null;
function bind(engine) {
  impl = engine && typeof engine.eraseHrShifts === 'function' ? engine : null;
}

// BE-672 / ARCH-2: `grantId` (a replaced grant withdrawn) limits the engine to a set built under it; it is forwarded
// only when given, as the stored grant's id, and the engine refuses one that is not an id (the step is then owed).
async function eraseHrShifts({ userId, grantId = null }) {
  const args = { userId: String(userId) };
  if (grantId !== null && grantId !== undefined) args.grantId = String(grantId);
  if (impl) return impl.eraseHrShifts(args);
  const engine = loadOptional(() => require('../set/setEngine'), ENGINE_SPECIFIER);
  if (!engine) return { erased: 0 };
  if (typeof engine.eraseHrShifts !== 'function') throw new Error('the set engine exports no eraseHrShifts: the heart-rate shift erasure is owed');
  return engine.eraseHrShifts(args);
}

// RA-305: an accepted heart-rate change, handed to the set engine directly (not on setBus, whose emit answers nothing), so
// the offer engine learns whether the set holds it: { ok: true, ... } or { ok: false, code }. Throws when it could not
// be tried, and the change stays owed.
async function applyHrShift(shift) {
  const engine = loadOptional(() => require('../set/setEngine'), ENGINE_SPECIFIER);
  if (!engine) throw new Error('the set engine is not on this build');
  return engine.applyHrShift(shift);
}

module.exports = { bind, eraseHrShifts, applyHrShift };
