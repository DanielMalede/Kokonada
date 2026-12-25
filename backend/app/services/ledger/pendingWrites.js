'use strict';

// BE-899 / BE-901 (rehearsal R-5): the writes of the serve ledger that are still running, per account.
//
// The callers fire a record and go on, so the next build of the same account can read the window while the write is still running,
// and on a slow Redis it reads a window that is not full: the songs just played are missing and come back. A read of the same
// account therefore waits for the account's writes, up to a ceiling, and never fails because of it (a hung or refused write costs
// the ceiling at most). Nothing is kept once a write is over, and a first build, with nothing running, waits for nothing.
//
// A write is announced the moment its caller starts it (`track`), not when it reaches the ledger: `setEngine.recordStarted` asks
// whether the account is being erased and reads the set's pool before it writes, and a read in that gap must wait too (BE-901).
// This module has no dependency, so a test that replaces the ledger still has the real registry.
// The map is per process: a write on another instance is not seen (the account's sockets stay on one).

const WRITE_WAIT_MS = 3000;
let waitMs = WRITE_WAIT_MS;
const writing = new Map(); // String(userId) -> Set of the writes running

// Registers a promise (it may reject: the registry only counts it) and hands it back.
function track(userId, p) {
  if (!userId || !p || typeof p.then !== 'function') return p;
  const k = String(userId);
  if (!writing.has(k)) writing.set(k, new Set());
  const mine = writing.get(k);
  mine.add(p);
  const done = () => { mine.delete(p); if (!mine.size && writing.get(k) === mine) writing.delete(k); };
  p.then(done, done);
  return p;
}

// null when nothing of this account is being written (the caller then reads at once, with no extra tick and no timer).
// `maxMs` (RA-329): a caller with a wall clock to keep may cap the ceiling at the time it can spare; it can only shorten it.
function waitFor(userId, maxMs = null) {
  const mine = userId ? writing.get(String(userId)) : null;
  if (!mine || !mine.size) return null;
  let timer;
  const ceiling = new Promise((resolve) => { timer = setTimeout(resolve, Number.isFinite(maxMs) ? Math.max(0, Math.min(waitMs, maxMs)) : waitMs); if (timer.unref) timer.unref(); });
  return Promise.race([Promise.allSettled([...mine]), ceiling]).finally(() => clearTimeout(timer));
}

// Test hooks: the ceiling of the wait, and a way to forget the writes a test left hanging.
const _setWaitMs = (ms) => { waitMs = ms; };
const _forget = () => writing.clear();

module.exports = { track, waitFor, _setWaitMs, _forget, WRITE_WAIT_MS };
