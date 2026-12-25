'use strict';

// Track 3's momentRepo (docs/contracts/README.md "track 3 → track 4"): every `src:'hr'` MomentRow is written,
// mirrored and erased through it, never by this track directly.
//   appendRow({ userId, momentId, src:'hr', kind, d, atTrack, bodyState, key? })  (one row per `key` in a moment, RA-304)
//   dropHrRow({ userId, momentId, key })  takes that row back (RA-305: the set refused the change)
//   markHrChanged({ userId, momentId, keys })  notes on that row that the songs changed (BE-869)
//   eraseHrRows({ userId, before }) → { deleted }
//   mirrorOffers({ userId, momentId }, { shownCount, declinedDirs, lastShownAtTrack }), scoped to the owner (SEC-379-3)
//   list(userId, { before, limit }) → moments newest first (BE-567 reads it to zero every moment's offer counters,
//   through the same owner-scoped mirrorOffers)
// Until track 3's file exists on this branch, the port is ABSENT: a row write throws (the engine reports it and
// the offer still stands), erasure finds nothing to erase (there is no momentrows collection to hold a row), and
// mirroring is skipped. Literal require only (the YouTube seal guard follows every module).

const REPO_SPECIFIER = '../../repositories/momentRepo';

// SEC-380 re-review (S2): the repo is ABSENT only when the specifier Node could not resolve is the repo itself (the
// first line of the error names it). A repo that is there but fails to load (a dependency inside it is missing:
// MODULE_NOT_FOUND with the repo only in the require stack, or any other throw) is rethrown, so an erasure step
// that needed it is recorded as owed, never as an erasure of nothing.
function isRepoItselfMissing(err) {
  if (!err || err.code !== 'MODULE_NOT_FOUND') return false;
  const first = String(err.message).split(/\r?\n/, 1)[0];
  // Node: `Cannot find module '<specifier>'`; Jest's resolver adds ` from '<requiring file>'`.
  return first === `Cannot find module '${REPO_SPECIFIER}'` || first.startsWith(`Cannot find module '${REPO_SPECIFIER}' from '`);
}

function load() {
  try {
    return require('../../repositories/momentRepo');
  } catch (err) {
    if (isRepoItselfMissing(err)) return null;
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

const OFFERS_PAGE = 100;
// The doubled page never grows past this (resilience lead on #380): a longer run of one instant fails the step, which
// the withdrawal records as owed ('moment-offers'), instead of a read that grows without bound.
const OFFERS_PAGE_CEILING = 1600;
const zeroOffers = () => ({ shownCount: 0, declinedDirs: [], lastShownAtTrack: null });
const hasOffers = (m) => {
  const o = m && m.offers;
  return !!o && ((Number(o.shownCount) || 0) > 0
    || (Array.isArray(o.declinedDirs) && o.declinedDirs.length > 0)
    || (o.lastShownAtTrack !== null && o.lastShownAtTrack !== undefined));
};

/**
 * BE-567 (owner ruling 2026-12-22): the durable offer counters (`Moment.offers.*`, no TTL) of every moment of the
 * user, or of those created before `before` (a withdrawal of a grant a newer grant replaced), are zeroed through
 * track 3's own doors: `list` pages the user's moments newest first, `mirrorOffers` writes the zeros, owner-scoped.
 * `before` is exclusive and a page can end inside a run of equal `createdAt` values (notes take the phone's clock),
 * so the next page is read from just after the last instant seen and the moments already seen are skipped; a page
 * that brings nothing new (a run longer than the page) is read again twice as long, so no moment is ever passed
 * over, up to OFFERS_PAGE_CEILING; a run longer than that throws, so the step is recorded as owed. Returns { cleared }.
 */
async function eraseOffers({ userId, before = null }) {
  const r = repo();
  if (!r) return { cleared: 0 };
  const uid = String(userId);
  const bound = before ? new Date(before) : null;
  const seen = new Set();
  let cursor = bound;
  let limit = OFFERS_PAGE;
  let cleared = 0;
  for (;;) {
    const page = await r.list(uid, { before: cursor, limit });
    const fresh = page.filter((m) => !seen.has(String(m._id)));
    for (const m of fresh) {
      seen.add(String(m._id));
      if (!hasOffers(m)) continue;
      await r.mirrorOffers({ userId: uid, momentId: String(m._id) }, zeroOffers());
      cleared += 1;
    }
    if (page.length < limit) return { cleared };
    if (!fresh.length) {
      if (limit >= OFFERS_PAGE_CEILING) throw new Error('moment offers: a run of one instant exceeds the page ceiling');
      limit = Math.min(limit * 2, OFFERS_PAGE_CEILING);
      continue;
    }
    limit = OFFERS_PAGE;
    const lastAt = new Date(page[page.length - 1].createdAt).getTime();
    cursor = new Date(bound ? Math.min(lastAt + 1, bound.getTime()) : lastAt + 1);
  }
}

module.exports = {
  get present() { return !!repo(); },
  async appendRow(row) {
    const r = repo();
    if (!r) throw new Error('momentRepo is not available');
    return r.appendRow(row);
  },
  async dropHrRow(args) {
    const r = repo();
    if (!r) return { deleted: 0 };
    return r.dropHrRow(args);
  },
  async markHrChanged(args) {
    const r = repo();
    return r ? r.markHrChanged(args) : undefined;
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
  eraseOffers,
};
