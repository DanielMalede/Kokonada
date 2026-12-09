'use strict';

// BE-053 (CMP-139) — a revocation made on Spotify's side, found and erased. Spotify Developer Terms V.8
// and Appendix A §5.c: what was derived from a Spotify account is deleted within 5 days of the user
// ending the link, wherever they end it. The in-app Disconnect does it at once (spotifyErasure.js);
// this daily run does it for a grant the user revoked in Spotify's own settings.
//
// One run, daily (workers/spotifyTokenHealth.worker.js):
//   1. The health pass forces a token refresh for every linked, non-deleted user, in batches. The
//      outcome is alive (a marker, if any, is cleared in the same write), marked (a 400 invalid_grant
//      over the token the refresh started from: spotify.js sets spotifyRevocationSuspectedAt, first
//      date kept), or transient (Spotify's side, the network, or an unreadable 4xx: no marker).
//   2. The confirm: a marker at least CONFIRM_DAYS (≤ 3) old, less REVOCATION_DAY_GRACE_MS (2 h,
//      see below), whose re-check in this run got
//      invalid_grant again is confirmed — the Disconnect's own unlink write (compare-and-set on the
//      token the re-check used, so a reconnect in between is skipped), then the Disconnect's purge.
//      Every confirmed invalid_grant is purged, whatever the token's age (the owner, 2026-12-09, F0).
//
// Safeguards against mass deletion (DEC-100):
//   • `client` class (invalid_client, unauthorized_client, invalid_request: OUR credentials or
//     request) halts the run at the first one — no more refreshes, no ordinary confirm (breaker=open);
//   • when open markers exceed max(BREAKER_MIN, ceil(BREAKER_RATIO × linked)), every confirm in the
//     run is held (breaker=held) — a Spotify-side incident looks like a wave of invalid_grant.
// The hold is BOUNDED (the owner, 2026-12-09, "until day 5, then delete"): a marker HOLD_MAX_DAYS
// (≤ 4) or more old, less the same grace, is confirmed in the run even when a breaker holds, the run
// halted before its re-check, or its re-check failed transiently (`forced=`). Only a re-check that
// SUCCEEDS in the run saves it (the marker is cleared). With daily runs at a fixed clock time, a mark
// is confirmed on the 3rd run after it and, if held, erased on the 4th at the latest: under 5 days
// after the mark.
//
// The log is one counts-only line (T1): no user id, email, token or Spotify content.

const User = require('../../models/User');
const spotify = require('../spotify');
const { purgeSpotifyData, spotifyUnlinkFields } = require('./spotifyErasure');

const DAY_MS = 24 * 3600 * 1000;

// Why a grace: a mark is stamped partway through a run (spotify.js, `new Date()` at the refresh), but a
// run's `now` is fixed at its start, and the daily runs start at the same clock time. Without it, a
// mark set by run 0 would first count as CONFIRM_DAYS old on run CONFIRM_DAYS + 1 and as HOLD_MAX_DAYS
// old on run HOLD_MAX_DAYS + 1 — a held erasure about 5 days plus the pass after the mark, past the
// owner's "within 5 days of the mark". Both cutoffs move by this grace. It must be longer than any
// health pass (so a mark from the same clock time a day earlier always counts as a full day) and much
// shorter than a day (so a mark made just before a run never gains a day): 2 hours.
const REVOCATION_DAY_GRACE_MS = 2 * 3600 * 1000;

// RA-1: the day settings can never switch a safeguard off. The confirm window is [1, 3] days (below 1 a
// mark could be confirmed in the very run that made it, with no re-check on a later day; anything
// unreadable or below 1 falls back to 3); the hold bound is [confirm + 1, 4] days, so the breaker always
// has at least one day to hold. A value changed here is named in the run line (`config=clamped`).
function readDays(raw) {
  if (raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function _config() {
  let clamped = false;
  const rawConfirm = readDays(process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS);
  let confirmDays = 3;
  if (rawConfirm !== null) {
    confirmDays = Number.isNaN(rawConfirm) || rawConfirm < 1 ? 3 : Math.min(rawConfirm, 3);
    if (confirmDays !== rawConfirm) clamped = true;
  }
  const rawHold = readDays(process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS);
  let holdMaxDays = 4;
  if (rawHold !== null) {
    holdMaxDays = Number.isNaN(rawHold) ? 4 : Math.min(Math.max(rawHold, confirmDays + 1), 4);
    if (holdMaxDays !== rawHold) clamped = true;
  } else if (holdMaxDays < confirmDays + 1) {
    holdMaxDays = confirmDays + 1;
  }
  const breakerMin = Number(process.env.SPOTIFY_REVOCATION_BREAKER_MIN) || 3;
  const breakerRatio = Number(process.env.SPOTIFY_REVOCATION_BREAKER_RATIO) || 0.1;
  const batch = Math.max(1, Math.floor(Number(process.env.SPOTIFY_TOKEN_HEALTH_BATCH) || 100));
  return { confirmDays, holdMaxDays, breakerMin, breakerRatio, batch, clamped };
}

const LINKED = Object.freeze({ 'spotifyToken.blob': { $exists: true, $ne: null }, deletedAt: null });

// One refresh; its outcome class. `client` halts the run; nothing here deletes.
async function recheck(user) {
  try {
    await spotify.refreshStoredToken(user);
    return 'alive';
  } catch (err) {
    if (err?.code === 'spotify_not_connected') return 'gone';
    if (err?.code === 'reconnect_required') {
      if (err.reason === 'revoked') return 'revoked';
      if (err.reason === 'client') return 'client';
      return 'transient'; // `unknown`: an unreadable 400/401 is never a revocation
    }
    if (err?.response || err?.isAxiosError || err?.code === 'ECONNRESET' || err?.code === 'ECONNABORTED') return 'transient';
    throw err; // our own fault (a database error): counted as a failure by the caller
  }
}

// The confirm: the Disconnect's unlink write over the token the re-check saw, then its purge.
// Returns 'confirmed' | 'skipped' (a reconnect won) | 'failed' (unlinked; the erasure stays owed and
// the daily sessionTrim sweep finishes it).
async function confirm(userId, blob, now) {
  const res = await User.updateOne(
    { _id: userId, 'spotifyToken.blob': blob, spotifyRevocationSuspectedAt: { $ne: null } },
    // MB-373: the one write that records "erased after Spotify refused access".
    { $set: { ...spotifyUnlinkFields(new Date(now)), spotifyRevocationErasedAt: new Date(now) } },
  );
  if (res?.matchedCount !== 1) return 'skipped';
  try {
    await purgeSpotifyData(userId);
    return 'confirmed';
  } catch {
    return 'failed'; // purgeSpotifyData logged which steps failed, by name
  }
}

async function runTokenHealth({ now = Date.now() } = {}) {
  const cfg = _config();
  const counts = { checked: 0, alive: 0, marked: 0, cleared: 0, confirmed: 0, forced: 0, held: 0, overdue: 0, transient: 0, breaker: 'closed', recheckErrors: 0, purgeFailures: 0 };
  const recheckedAs = new Map(); // id → outcome in this run

  // 1. The health pass.
  let lastId = null;
  let more = true;
  while (more && counts.breaker !== 'open') {
    const page = await User.find(lastId ? { ...LINKED, _id: { $gt: lastId } } : LINKED).sort({ _id: 1 }).limit(cfg.batch);
    more = page.length === cfg.batch;
    for (const user of page) {
      lastId = user._id;
      const hadMarker = user.spotifyRevocationSuspectedAt;
      counts.checked += 1;
      let outcome;
      try {
        outcome = await recheck(user);
      } catch {
        counts.recheckErrors += 1; // RA-7: our side failed mid-refresh; nothing was erased
        continue;
      }
      recheckedAs.set(String(user._id), outcome);
      if (outcome === 'client') {
        counts.breaker = 'open'; // our credentials: stop every refresh and ordinary confirm in this run
        break;
      }
      if (outcome === 'alive') {
        counts.alive += 1;
        if (hadMarker) counts.cleared += 1;
      } else if (outcome === 'transient') {
        counts.transient += 1;
      }
    }
  }

  // 2. The confirm, over every marker old enough, as the store has them now.
  const confirmCutoff = new Date(now - cfg.confirmDays * DAY_MS + REVOCATION_DAY_GRACE_MS);
  const holdCutoff = new Date(now - cfg.holdMaxDays * DAY_MS + REVOCATION_DAY_GRACE_MS);
  const linked = await User.countDocuments(LINKED);
  const open = await User.countDocuments({ ...LINKED, spotifyRevocationSuspectedAt: { $ne: null } });
  if (counts.breaker !== 'open' && open > Math.max(cfg.breakerMin, Math.ceil(cfg.breakerRatio * linked))) counts.breaker = 'held';

  const markedNow = await User.find({ ...LINKED, spotifyRevocationSuspectedAt: { $ne: null } })
    .select('_id spotifyToken.blob spotifyRevocationSuspectedAt').lean();
  for (const m of markedNow) {
    const id = String(m._id);
    const outcome = recheckedAs.get(id);
    const due = m.spotifyRevocationSuspectedAt <= confirmCutoff;
    if (!due) {
      if (outcome === 'revoked') counts.marked += 1;
      continue;
    }
    const pastBound = m.spotifyRevocationSuspectedAt <= holdCutoff;
    const ordinary = outcome === 'revoked' && counts.breaker === 'closed';
    if (!ordinary && !pastBound) {
      if (outcome === 'revoked' || outcome === undefined) counts.held += 1;
      counts.overdue += 1;
      continue;
    }
    const result = await confirm(m._id, m.spotifyToken.blob, now).catch(() => 'failed');
    if (result === 'confirmed') {
      counts.confirmed += 1;
      if (!ordinary) counts.forced += 1;
    } else if (result === 'failed') {
      counts.purgeFailures += 1;
    }
  }

  const fields = Object.entries(counts).map(([k, v]) => `${k}=${v}`);
  if (cfg.clamped) fields.push('config=clamped');
  console.log(`[spotifyRevocation] ${fields.join(' ')}`);
  return counts;
}

module.exports = { runTokenHealth, _config, REVOCATION_DAY_GRACE_MS };
