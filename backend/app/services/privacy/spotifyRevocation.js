'use strict';

// BE-053 (CMP-139) — a revocation made on Spotify's side, found and erased. Spotify Developer Terms V.8
// and Appendix A §5 ¶3 (Version 11): what was derived from a Spotify account is deleted within 5 days of
// the user's revocation, counted from the revocation itself, not from our mark, wherever they end it. The in-app Disconnect does it at once (spotifyErasure.js);
// this daily run does it for a grant the user revoked in Spotify's own settings.
//
// One run, daily (workers/spotifyTokenHealth.worker.js), in this order (RA-2: the 5-day bound never
// waits on the length of the pass):
//   1. The marked set: every marked, linked account is re-checked (a forced token refresh). Alive clears
//      the mark in the same write; invalid_grant keeps the first date; anything else leaves it.
//   2. The breaker is judged on the marks still open after that re-check.
//   3. The confirm: a mark at least CONFIRM_DAYS ([1, 2]; default 2) old, less REVOCATION_DAY_GRACE_MS (2 h, see
//      below), whose re-check in this run got invalid_grant again is confirmed — the Disconnect's own
//      unlink write (compare-and-set on the token the re-check used, so a reconnect in between is
//      skipped; stamped with the time of that write), then the Disconnect's purge, retried once inline.
//      Every confirmed invalid_grant is purged, whatever the token's age (the owner, 2026-12-09, F0).
//   4. The general pass: every other linked, non-deleted account, in batches, resuming after the last
//      account the previous run got an answer for and wrapping around (BE-376). It can only mark (a new
//      mark is never due the same day). Five 429s in a row stop this pass (RA-3); in both phases every
//      429 waits for its capped Retry-After and the account is retried once (RA-10: the marked phase
//      never stops on a streak).
//
// Safeguards against mass deletion (DEC-100):
//   • `client` class (invalid_client, unauthorized_client, invalid_request: OUR credentials or
//     request) halts the run at the first one — no more refreshes, no ordinary confirm (breaker=open);
//   • when open markers exceed max(BREAKER_MIN, ceil(BREAKER_RATIO × linked)), every confirm in the
//     run is held (breaker=held) — a Spotify-side incident looks like a wave of invalid_grant.
// The hold is BOUNDED (the owner, 2026-12-09, "until day 5, then delete", then "shorten by a day"): a
// marker HOLD_MAX_DAYS ([CONFIRM_DAYS + 1, 3]; default 3) or more old, less the same grace, is confirmed
// in the run even when a breaker holds, the run halted before its re-check, or its re-check failed
// transiently, a 429 after its one retry included (`forced=`). Only a re-check that SUCCEEDS in the run
// saves it (the marker is cleared). With daily runs at a fixed clock time, a mark is confirmed on the
// 2nd run after it and, if held, erased on the 3rd at the latest. Counted from the revocation (the
// compliance-auditor's F1 on #365): the daily pass may find it only on the next run, so the worst case
// is about 3 days for an ordinary erasure and about 4 for a held one — under 5, with a day's margin
// for a late run. That worst case assumes the general pass completes its lap every day: a pass cut short
// (a rate limit, a halt) leaves the rest of its lap unchecked until a later run reaches them, which the
// line says (generalStopped=1) and the run event raises — an error once a lap is open a day (CMP366-2).
//
// The log is one counts-only line (T1): no user id, email, token or Spotify content.

const mongoose = require('mongoose');
const User = require('../../models/User');
const spotify = require('../spotify');
const { getRedis } = require('../../config/redis');
const { captureMessage } = require('../../config/sentry');
const { purgeSpotifyData, spotifyUnlinkFields } = require('./spotifyErasure');

const DAY_MS = 24 * 3600 * 1000;

// Why a grace: a run's cutoffs use its start (`now`), and the daily runs start at about the same clock
// time. A mark the daily run makes is stamped with that same start (RA-11), whatever its place in the
// pass. Two things still drift against it: a mark made by in-app use (the real clock, any time of day)
// and a run whose job starts a little late. Without a grace, either could make a mark count a day late —
// each erasure a day later than the bound it is meant to keep. Both cutoffs move by this grace. It must
// be longer than that drift and much shorter than a day (so a mark made just before a run never gains a
// day): 2 hours. A run that lasts longer than the grace says so in its line (`graceExceeded=1`).
const REVOCATION_DAY_GRACE_MS = 2 * 3600 * 1000;

// The run's own wall clock, for `durationMs` (a seam: tests stand in a long run).
const _clock = { now: () => Date.now() };

// RA-1, and the owner's ruling of 2026-12-09 ("shorten by a day"; compliance F1): the day settings can
// never switch a safeguard off nor stretch the erasure. The confirm window is [1, 2] days (below 1 a mark
// could be confirmed in the very run that made it, with no re-check on a later day; anything unreadable
// or below 1 falls back to 2); the hold bound is [confirm + 1, 3] days, so the breaker always has at
// least one day to hold. A value changed here is named in the run line (`config=clamped`).
function readDays(raw) {
  if (raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function _config() {
  let clamped = false;
  const rawConfirm = readDays(process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS);
  let confirmDays = 2;
  if (rawConfirm !== null) {
    confirmDays = Number.isNaN(rawConfirm) || rawConfirm < 1 ? 2 : Math.min(rawConfirm, 2);
    if (confirmDays !== rawConfirm) clamped = true;
  }
  const rawHold = readDays(process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS);
  let holdMaxDays = 3;
  if (rawHold !== null) {
    holdMaxDays = Number.isNaN(rawHold) ? 3 : Math.min(Math.max(rawHold, confirmDays + 1), 3);
    if (holdMaxDays !== rawHold) clamped = true;
  } else if (holdMaxDays < confirmDays + 1) {
    holdMaxDays = confirmDays + 1;
  }
  // Architect 4 / SEC365-1: the breaker can never be switched off by a setting. BREAKER_MIN is [1, 3] and
  // BREAKER_RATIO (0, 0.1]; out of range or unreadable falls back to the default and is named
  // (`config=clamped`).
  const setting = (raw, inRange, fallback) => {
    if (raw === undefined || raw === '') return fallback;
    const n = Number(raw);
    if (Number.isFinite(n) && inRange(n)) return n;
    clamped = true;
    return fallback;
  };
  const breakerMin = setting(process.env.SPOTIFY_REVOCATION_BREAKER_MIN, (n) => n >= 1 && n <= 3, 3);
  const breakerRatio = setting(process.env.SPOTIFY_REVOCATION_BREAKER_RATIO, (n) => n > 0 && n <= 0.1, 0.1);
  // BE-378: the marked phase's total Retry-After wait, in minutes, [1, 60] (default 45), so the run stays
  // well inside the 2-hour grace however many marked accounts a rate limit meets.
  const markedWaitMin = setting(process.env.SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES, (n) => n >= 1 && n <= 60, 45);
  const batch = Math.max(1, Math.floor(Number(process.env.SPOTIFY_TOKEN_HEALTH_BATCH) || 100));
  return { confirmDays, holdMaxDays, breakerMin, breakerRatio, markedWaitBudgetMs: markedWaitMin * 60_000, batch, clamped };
}

const LINKED = Object.freeze({ 'spotifyToken.blob': { $exists: true, $ne: null }, deletedAt: null });

// RA-3 / RA-10: Spotify's rate limit. Every 429 waits for its Retry-After (capped; tests shorten the cap)
// plus a little jitter before the next request, and the same account is retried once. Five 429s in a row
// stop the GENERAL pass only (`ratelimited=` counts the 429 answers). The marked phase never stops on a
// streak while its total wait budget lasts (BE-378: SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES) and keeps every
// wait. Once the budget is spent the marked phase asks no one else (CMP366-1 at d8e8805, which supersedes
// RA-3's streak stop): the account whose 429 spent it keeps its transient answer, and every remaining
// marked account goes to the confirm with no answer — held inside its bound, forced past it. So a rate limit can delay a mark's re-check but never stretch its erasure past the
// bound, nor make the run hammer Spotify. The budget bounds the WAITS only, not the run's length (each
// refresh can still take its timeout); a run longer than the grace says so with graceExceeded=1 (RA-7).
// Tests shorten the cap, and the marked phase's budget (`markedBudgetMs`), through this seam.
const DEFAULT_RATE_LIMIT_WAIT = Object.freeze({ capMs: 60_000, jitterMs: 250 });
let rateLimitWait = DEFAULT_RATE_LIMIT_WAIT;
function _setRateLimitWait(opts = DEFAULT_RATE_LIMIT_WAIT) { rateLimitWait = { ...DEFAULT_RATE_LIMIT_WAIT, ...opts }; }
const RATE_LIMIT_STOP_AFTER = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function retryAfterMs(err) {
  const secs = Number(err?.response?.headers?.['retry-after']);
  const base = Number.isFinite(secs) && secs >= 0 ? secs * 1000 : 1000;
  return Math.min(base, rateLimitWait.capMs) + Math.floor(Math.random() * (rateLimitWait.jitterMs + 1));
}

// One refresh; its outcome class. `client` halts the run; nothing here deletes.
async function refreshOnce(user, markAt) {
  try {
    await spotify.refreshStoredToken(user, { markAt });
    return { outcome: 'alive' };
  } catch (err) {
    if (err?.code === 'spotify_not_connected') return { outcome: 'gone' };
    if (err?.code === 'reconnect_required') {
      if (err.reason === 'revoked') return { outcome: 'revoked' };
      if (err.reason === 'client') return { outcome: 'client' };
      return { outcome: 'transient' }; // `unknown`: an unreadable 400/401 is never a revocation
    }
    if (err?.response?.status === 429) return { outcome: 'transient', waitMs: retryAfterMs(err) };
    if (err?.response || err?.isAxiosError || err?.code === 'ECONNRESET' || err?.code === 'ECONNABORTED') return { outcome: 'transient' };
    throw err; // our own fault (a database error): a recheckError
  }
}

// BE-378: a wait is taken from the marked phase's budget (`budget`; the general pass has none). A wait
// the budget can no longer cover is not taken, and the budget is spent for the rest of the phase.
function takeWait(budget, ms) {
  if (!budget) return true;
  if (!budget.spent && ms <= budget.leftMs) { budget.leftMs -= ms; return true; }
  budget.spent = true;
  budget.leftMs = 0;
  return false;
}

// A re-check with the one paced retry after a 429. `streak` counts 429 answers in a row.
// `stopOnStreak` (the general pass only): at the fifth 429 in a row, return at once — the pass stops.
// `budget` (the marked phase only, BE-378): a 429 whose wait the budget cannot cover gets neither the wait
// nor the retry — the outcome stays `transient`, so the confirm decides exactly as for a 429 after its retry
// (held inside the bound, forced past it) — and the budget is spent: the marked phase then ends (CMP366-1).
async function recheck(user, counts, streak, { stopOnStreak, markAt, budget }) {
  const stopping = () => stopOnStreak && streak.n >= RATE_LIMIT_STOP_AFTER;
  let r = await refreshOnce(user, markAt);
  if (r.waitMs === undefined) { streak.n = 0; return r; }
  counts.ratelimited += 1;
  streak.n += 1;
  if (stopping()) return r;
  if (!takeWait(budget, r.waitMs)) return r;
  await sleep(r.waitMs);
  r = await refreshOnce(user, markAt);
  if (r.waitMs === undefined) { streak.n = 0; return r; }
  counts.ratelimited += 1;
  streak.n += 1;
  if (!stopping() && takeWait(budget, r.waitMs)) await sleep(r.waitMs); // every 429 is paced before the next request
  return r;
}

// Purge, retried once inline (RA-2) before the erasure is left owed to the daily sessionTrim sweep.
async function purgeWithRetry(userId) {
  try {
    await purgeSpotifyData(userId);
  } catch {
    await purgeSpotifyData(userId); // purgeSpotifyData logged which steps failed, by name
  }
}

// The confirm: the Disconnect's unlink write over the token the re-check saw, then its purge. Stamped
// with the time of the write itself, never the run's start (RA-2). Returns:
//   'confirmed'   — unlinked and purged;
//   'skipped'     — a reconnect won the compare-and-set: nothing written;
//   'unlinkError' — the unlink write itself threw: nothing unlinked and nothing owed, the mark stays for
//                   the next run (a recheckError, the architect at 4df7b53);
//   'failed'      — unlinked, but the purge failed twice: the erasure stays owed and the daily sessionTrim
//                   sweep finishes it (a purgeFailure).
async function confirm(userId, blob) {
  const at = new Date();
  let res;
  try {
    res = await User.updateOne(
      { _id: userId, 'spotifyToken.blob': blob, spotifyRevocationSuspectedAt: { $ne: null } },
      // MB-375: the one write that records "erased after Spotify refused access".
      { $set: { ...spotifyUnlinkFields(at), spotifyRevocationErasedAt: at } },
    );
  } catch {
    return 'unlinkError';
  }
  if (res?.matchedCount !== 1) return 'skipped';
  try {
    await purgeWithRetry(userId);
    return 'confirmed';
  } catch {
    return 'failed';
  }
}

// BE-376 (the regulatory-researcher's F1 at 4df7b53): the general pass resumes where the previous run
// stopped. The cursor is the `_id` of the last account that got an answer from Spotify (not a 429 that
// ended its retry, not a `client` halt), kept in Redis for CURSOR_TTL_S. The next run starts after it, runs
// to the end of the set and wraps around to the start, up to the cursor itself — so a pass cut short by a
// rate limit is picked up the next day, and every linked account is checked within as many runs as it
// takes the passes to go round once. A missing, expired or unreadable cursor, or no Redis, starts from the
// lowest `_id`. A Redis key, not a collection: nothing in Mongo changes.
const CURSOR_KEY = 'spotifyTokenHealth:cursor';
const CURSOR_TTL_S = 4 * 24 * 3600;

async function readCursor() {
  try {
    const v = await getRedis()?.get(CURSOR_KEY);
    return typeof v === 'string' && /^[0-9a-f]{24}$/.test(v) ? new mongoose.Types.ObjectId(v) : null;
  } catch {
    return null;
  }
}

async function writeCursor(id) {
  try {
    await getRedis()?.set(CURSOR_KEY, String(id), 'EX', CURSOR_TTL_S);
  } catch {
    /* the next run starts from the lowest _id: slower coverage, never a missed erasure */
  }
}

// CMP366-2 (the compliance-auditor at d8e8805): the start of the lap in progress (ms), kept beside the
// cursor with the same TTL until a run completes the lap. A lap still open LAP_OVERDUE_MS after it began —
// a day, less the grace, so the next daily run sees it — makes the run event an error (lapOverdue=yes).
const LAP_KEY = 'spotifyTokenHealth:lapStartedAt';
const LAP_OVERDUE_MS = DAY_MS - REVOCATION_DAY_GRACE_MS;

async function readLapStart() {
  try {
    const n = Number(await getRedis()?.get(LAP_KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

async function writeLap(lapStart) {
  try {
    const redis = getRedis();
    if (lapStart === null) await redis?.del(LAP_KEY);
    else await redis?.set(LAP_KEY, String(lapStart), 'EX', CURSOR_TTL_S);
  } catch {
    /* an unknown lap start reads as a lap begun now: later, never earlier, alarms */
  }
}

// The general pass did not run (the breaker opened before it): the lap stays as it was, still open.
async function lapLeftOpen(now) {
  const lapStart = await readLapStart();
  return { stopped: true, overdue: lapStart !== null && now - lapStart >= LAP_OVERDUE_MS };
}

async function generalPass({ cfg, counts, markAt, now, seen }) {
  const start = await readCursor();
  const lapStart = (await readLapStart()) ?? now;
  const segments = start ? [{ $gt: start }, { $lte: start }] : [{}];
  const streak = { n: 0 };
  let answered = null;
  let unanswered = 0; // CMP366-3: accounts with no answer since the last one that answered
  let stop = false;
  for (const segment of segments) {
    let lastId = null;
    let more = true;
    while (more && !stop) {
      const idRange = { ...segment, ...(lastId ? { $gt: lastId } : {}) };
      const filter = { ...LINKED, spotifyRevocationSuspectedAt: null, ...(Object.keys(idRange).length ? { _id: idRange } : {}) };
      const page = await User.find(filter).sort({ _id: 1 }).limit(cfg.batch);
      more = page.length === cfg.batch;
      for (const user of page) {
        lastId = user._id;
        const answer = () => { answered = user._id; counts.skippedUnanswered += unanswered; unanswered = 0; };
        if (seen.has(String(user._id))) { answer(); continue; }
        counts.checked += 1;
        let r;
        try {
          r = await recheck(user, counts, streak, { stopOnStreak: true, markAt });
        } catch {
          counts.recheckErrors += 1; // CMP366-3: our side failed — not an answer from Spotify
          unanswered += 1;
          continue;
        }
        if (r.outcome === 'client') { counts.breaker = 'open'; stop = true; break; }
        if (r.waitMs === undefined) answer(); // a 429 after its retry is not an answer
        else unanswered += 1;
        if (r.outcome === 'alive') counts.alive += 1;
        else if (r.outcome === 'revoked') counts.marked += 1;
        else if (r.outcome === 'transient') counts.transient += 1;
        if (streak.n >= RATE_LIMIT_STOP_AFTER) { stop = true; break; } // RA-3: Spotify is rate-limiting us
      }
    }
    if (stop) break;
  }
  if (answered) await writeCursor(answered);
  // A completed lap closes (the next run starts a new one); a lap cut short keeps its start.
  await writeLap(stop ? lapStart : null);
  return { stopped: stop, overdue: stop && now - lapStart >= LAP_OVERDUE_MS };
}

// OPS-703 (SEC365-2; the owner's ruling of 2026-12-09): a run whose line needs a person sends ONE Sentry
// event, titled RUN_ALERT_TITLE — on breaker=held or breaker=open, forced above 0, graceExceeded=1,
// config=clamped, purgeFailures above 0 (RA-9 at c0a5882), a run aborted by a throw (RA-1), or a general
// pass that stopped before finishing its lap (generalStopped, CMP366-2). Level error when an erasure was forced while the breaker held or was open (a possible
// mass wipe: a wrong-app credential answers invalid_grant for everyone), warning otherwise. Counts, flags
// and the duration only (T1). A no-op when Sentry is not configured.
const RUN_ALERT_TITLE = '[spotifyRevocation] run needs attention';
function reportRun(counts, { durationMs, graceExceeded, clamped, waitBudgetSpent, aborted, markedUnasked, generalStopped, lapOverdue }) {
  const breakerEngaged = counts.breaker === 'held' || counts.breaker === 'open';
  const forced = counts.forced > 0;
  const forcedWhileBreaker = counts.forcedWhileBreaker > 0;
  const purgeFailed = counts.purgeFailures > 0;
  if (!breakerEngaged && !forced && !graceExceeded && !clamped && !purgeFailed && !aborted && !generalStopped) return;
  // Error: an erasure forced while the breaker held or was open at that moment (a possible mass wipe), or a
  // general-pass lap open for a day (CMP366-2: accounts left unchecked past the bound's assumption).
  const level = forcedWhileBreaker || lapOverdue ? 'error' : 'warning';
  const yes = (b) => (b ? 'yes' : 'no');
  captureMessage(RUN_ALERT_TITLE, {
    level,
    fingerprint: ['spotify-token-health', level],
    tags: {
      job: 'spotify-token-health',
      breaker: counts.breaker,
      forced: yes(forced),
      forcedWhileBreaker: yes(forcedWhileBreaker),
      graceExceeded: yes(graceExceeded),
      configClamped: yes(clamped),
      waitBudgetSpent: yes(waitBudgetSpent),
      purgeFailures: yes(purgeFailed),
      aborted: yes(aborted),
      generalStopped: yes(generalStopped),
      lapOverdue: yes(lapOverdue),
    },
    extra: { ...counts, durationMs, markedUnasked },
  });
}

async function runTokenHealth({ now = Date.now() } = {}) {
  const startedAt = _clock.now();
  // RA-11: a mark this run makes is stamped with the run's start, the clock both cutoffs use.
  const markAt = new Date(now);
  const cfg = _config();
  const counts = {
    checked: 0, alive: 0, marked: 0, cleared: 0, confirmed: 0, forced: 0, held: 0, overdue: 0, transient: 0,
    ratelimited: 0, breaker: 'closed', recheckErrors: 0, purgeFailures: 0, forcedWhileBreaker: 0, skippedUnanswered: 0,
  };
  const confirmCutoff = new Date(now - cfg.confirmDays * DAY_MS + REVOCATION_DAY_GRACE_MS);
  const holdCutoff = new Date(now - cfg.holdMaxDays * DAY_MS + REVOCATION_DAY_GRACE_MS);

  // 1. The marked set first (RA-2): re-check every marked account, so an erasure owed today never waits
  //    behind the general pass. After a `client` answer the rest are not re-checked (the run is halted).
  const markedUsers = await User.find({ ...LINKED, spotifyRevocationSuspectedAt: { $ne: null } }).sort({ _id: 1 });
  const pending = []; // { user, outcome } still marked after its re-check
  const markedStreak = { n: 0 };
  const budget = { leftMs: rateLimitWait.markedBudgetMs ?? cfg.markedWaitBudgetMs, spent: false };
  let markedUnasked = 0; // RA-3: not asked once the budget is spent and Spotify keeps answering 429
  for (const user of markedUsers) {
    if (counts.breaker === 'open') { pending.push({ user, outcome: undefined }); continue; }
    if (budget.spent) { // CMP366-1: the budget is spent, the marked phase asks no one else
      markedUnasked += 1;
      pending.push({ user, outcome: undefined }); // no answer: held inside the bound, forced past it
      continue;
    }
    counts.checked += 1;
    let r;
    try {
      r = await recheck(user, counts, markedStreak, { stopOnStreak: false, markAt, budget });
    } catch {
      counts.recheckErrors += 1; // RA-7: our side failed mid-refresh; nothing was erased
      pending.push({ user, outcome: 'error' });
      continue;
    }
    if (r.outcome === 'gone') continue;
    if (r.outcome === 'alive') { counts.alive += 1; counts.cleared += 1; continue; }
    if (r.outcome === 'client') counts.breaker = 'open'; // our credentials: no more refreshes in this run
    if (r.outcome === 'transient') counts.transient += 1;
    pending.push({ user, outcome: r.outcome });
  }

  // 2. The breaker, on the marks still open after their re-check — before any confirm, and before the
  //    general pass adds today's new marks (never due today).
  if (counts.breaker !== 'open') {
    const linked = await User.countDocuments(LINKED);
    const open = await User.countDocuments({ ...LINKED, spotifyRevocationSuspectedAt: { $ne: null } });
    if (open > Math.max(cfg.breakerMin, Math.ceil(cfg.breakerRatio * linked))) counts.breaker = 'held';
  }

  // 3. The confirm.
  for (const { user, outcome } of pending) {
    const markedAt = user.spotifyRevocationSuspectedAt;
    if (!(markedAt <= confirmCutoff)) {
      if (outcome === 'revoked') counts.marked += 1;
      continue;
    }
    const pastBound = markedAt <= holdCutoff;
    const ordinary = outcome === 'revoked' && counts.breaker === 'closed';
    if (!ordinary && !pastBound) {
      counts.held += 1; // RA-4: held by a breaker, a halt, or a re-check that could not reach Spotify
      counts.overdue += 1;
      continue;
    }
    const result = await confirm(user._id, user.spotifyToken?.blob).catch(() => 'failed');
    if (result === 'confirmed' || result === 'failed') {
      // The unlink is made either way (`failed` is an unlink whose purge failed twice and stays owed): it
      // counts as confirmed and, when not ordinary, forced; the owed purge counts on its own (the
      // regulatory-researcher's brief at d8e8805, gap a). forcedWhileBreaker is the breaker AT THIS erasure,
      // not at the end of the run, which the general pass can still open (gap b).
      counts.confirmed += 1;
      if (!ordinary) {
        counts.forced += 1;
        if (counts.breaker !== 'closed') counts.forcedWhileBreaker += 1;
      }
      if (result === 'failed') counts.purgeFailures += 1;
    } else if (result === 'unlinkError') {
      counts.recheckErrors += 1;
    }
  }

  // 4. The general pass: every other linked account, in batches. It only marks (never due today).
  //    BE-376: it resumes after the last account the previous run got an answer for, and wraps around.
  //    RA-1 (c0a5882): the line and the event are sent even when the pass throws — erasures may already
  //    have been forced in step 3 — and the error is then rethrown (aborted=1).
  let aborted = false;
  let lap = { stopped: false, overdue: false };
  try {
    lap = counts.breaker !== 'open'
      ? await generalPass({ cfg, counts, markAt, now, seen: new Set(markedUsers.map((u) => String(u._id))) })
      : await lapLeftOpen(now); // halted before the pass: the lap stays open (CMP366-2)
  } catch (err) {
    aborted = true;
    throw err;
  } finally {
    const fields = Object.entries(counts).map(([k, v]) => `${k}=${v}`);
    const durationMs = _clock.now() - startedAt;
    fields.push(`durationMs=${durationMs}`);
    // RA-11: a run longer than the grace breaks the grace's assumption for in-app marks; say so.
    const graceExceeded = durationMs > REVOCATION_DAY_GRACE_MS;
    if (graceExceeded) fields.push('graceExceeded=1');
    if (budget.spent) fields.push('waitBudget=spent'); // BE-378: the marked phase ran out of wait budget
    if (markedUnasked > 0) fields.push(`markedUnasked=${markedUnasked}`); // RA-3
    if (cfg.clamped) fields.push('config=clamped');
    if (aborted) fields.push('aborted=1'); // RA-1: the general pass threw; the error is rethrown
    if (lap.stopped) fields.push('generalStopped=1'); // CMP366-2: the lap did not finish in this run
    if (lap.overdue) fields.push('lapOverdue=1'); // CMP366-2: the lap has been open a day
    console.log(`[spotifyRevocation] ${fields.join(' ')}`);
    reportRun(counts, {
      durationMs, graceExceeded, clamped: cfg.clamped, waitBudgetSpent: budget.spent, aborted, markedUnasked,
      generalStopped: lap.stopped, lapOverdue: lap.overdue,
    });
  }
  return counts;
}

module.exports = { runTokenHealth, RUN_ALERT_TITLE, _config, REVOCATION_DAY_GRACE_MS, _setRateLimitWait, _clock };
