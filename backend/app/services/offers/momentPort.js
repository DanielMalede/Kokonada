'use strict';

// Track 3's momentRepo (docs/contracts/README.md "track 3 → track 4"): every `src:'hr'` MomentRow is written,
// mirrored and erased through it, never by this track directly.
//   appendRow({ userId, momentId, src:'hr', kind, d, atTrack, bodyState })
//   eraseHrRows({ userId, before }) → { deleted }
//   mirrorOffers(momentId, { shownCount, declinedDirs, lastShownAtTrack })
// Until track 3's file exists on this branch, the port is ABSENT: a row write throws (the engine reports it and
// the offer still stands), erasure finds nothing to erase (there is no momentrows collection to hold a row), and
// mirroring is skipped. Literal require only (the YouTube seal guard follows every module).

function load() {
  try {
    // eslint-disable-next-line global-require
    return require('../../repositories/momentRepo');
  } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND' && String(err.message).includes('momentRepo')) return null;
    throw err;
  }
}

const repo = load();

module.exports = {
  present: !!repo,
  async appendRow(row) {
    if (!repo) throw new Error('momentRepo is not available');
    return repo.appendRow(row);
  },
  async eraseHrRows(args) {
    if (!repo) return { deleted: 0 };
    return repo.eraseHrRows(args);
  },
  async mirrorOffers(momentId, offers) {
    if (!repo) return undefined;
    return repo.mirrorOffers(momentId, offers);
  },
};
