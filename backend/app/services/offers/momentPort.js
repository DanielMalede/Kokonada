'use strict';

// Track 3's momentRepo (docs/contracts/README.md "track 3 → track 4"): every `src:'hr'` MomentRow is written,
// mirrored and erased through it, never by this track directly.
//   appendRow({ userId, momentId, src:'hr', kind, d, atTrack, bodyState })
//   eraseHrRows({ userId, before }) → { deleted }
//   mirrorOffers({ userId, momentId }, { shownCount, declinedDirs, lastShownAtTrack }), scoped to the owner (SEC-379-3)
// Until track 3's file exists on this branch, the port is ABSENT: a row write throws (the engine reports it and
// the offer still stands), erasure finds nothing to erase (there is no momentrows collection to hold a row), and
// mirroring is skipped. Literal require only (the YouTube seal guard follows every module).

function load() {
  try {
    return require('../../repositories/momentRepo');
  } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND' && String(err.message).includes('momentRepo')) return null;
    throw err;
  }
}

// Loaded on first use, never at require time: momentRepo → healthConsentGate → privacy/consent → this port is a
// require cycle, and a port that loaded the repo at its own require time handed consent.js (or the gate) a
// half-built module, so a withdrawal's `src:'hr'` erasure threw and was recorded 'pending' (build-plan integration).
let cached;
function repo() {
  if (cached === undefined) cached = load();
  return cached;
}

module.exports = {
  get present() { return !!repo(); },
  async appendRow(row) {
    const r = repo();
    if (!r) throw new Error('momentRepo is not available');
    return r.appendRow(row);
  },
  async eraseHrRows(args) {
    const r = repo();
    if (!r) return { deleted: 0 };
    return r.eraseHrRows(args);
  },
  async mirrorOffers(owner, offers) {
    const r = repo();
    if (!r) return undefined;
    return r.mirrorOffers(owner, offers);
  },
};
