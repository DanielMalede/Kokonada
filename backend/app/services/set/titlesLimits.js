'use strict';

// BE-783 (SEC-BP-13): the title lookup's two limits, kept in the shared store so two servers hold one limit, in the house
// pattern of the login throttle (services/auth/loginThrottle.js): Redis is authoritative while it answers; the process's own
// state mirrors every write and answers ALONE when Redis is absent or errors, never as "no limit".
//
//   budget  120 tracks a minute a user (a fixed window that starts at the user's first look): INCRBY on a key that has its
//           life from the same MULTI (SET NX PX, INCRBY, PTTL), so a process that dies between the commands leaves no
//           key without a life. A look over the line gives its tracks back (DECRBY) and consumes nothing; a count that a late
//           give-back left with no life gets one at the next look (BE-861).
//           Fails to: this process's own count. Two servers with Redis down allow 120 each, never unlimited. Fail
//           closed instead would turn a Redis outage into "no titles for anyone", for a limit that protects a quota.
//   pause   a Spotify 429 on a title look holds the title lookup for its Retry-After on every server (one app, one Spotify
//           budget): one key `titles:pause` with the pause as its life. A shorter pause never shortens a longer one.
//           Fails to: the pause this process itself saw (spotify.js), plus nothing it cannot know. A server that did not
//           see the 429 asks once, gets its own 429, and holds the pause itself; so a Redis outage costs at most one request
//           per server per pause.
// The budget key names the user by a keyed pseudonym (utils/encryption.keyedPseudonym), never the id, so it needs no entry in
// the user-scoped registry of userRedisPurge; it holds a count of tracks and lives at most a minute. The pause key names nobody.

const { getRedis } = require('../../config/redis');
const { keyedPseudonym } = require('../../utils/encryption');

const BUDGET_TRACKS = 120;
const BUDGET_WINDOW_MS = 60_000;
const BUDGET_KEY_INFO = 'kokonada:titles-budget:v1';
const PAUSE_KEY = 'titles:pause';
const PAUSE_MAX_MS = 86_400_000; // the cap spotify.js puts on every pause it holds: a Retry-After never holds a server longer

// A TypeError is a client that lacks a command this module calls (a defect), not an outage: raised, never answered from
// the process's own state (the same rule as loginThrottle, RA-33).
const isDefect = (e) => Boolean(e) && e.name === 'TypeError';

// ── the process's own state (the mirror, and the answer when Redis cannot) ─────────────────────────────────────────────
const _local = new Map(); // userId -> { start, used }
let _pausedUntil = 0;

function localTake(userId, n, { check }) {
  const now = Date.now();
  if (_local.size > 5000) for (const [k, v] of _local) if (now - v.start >= BUDGET_WINDOW_MS) _local.delete(k);
  let b = _local.get(userId);
  if (!b || now - b.start >= BUDGET_WINDOW_MS) { b = { start: now, used: 0 }; _local.set(userId, b); }
  if (check && b.used + n > BUDGET_TRACKS) return { ok: false, retryAfterSec: Math.max(1, Math.ceil((b.start + BUDGET_WINDOW_MS - now) / 1000)) };
  b.used += n;
  return { ok: true };
}

function _reset() { _local.clear(); _pausedUntil = 0; }

// ── budget ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** @returns {Promise<{ok:true}|{ok:false, retryAfterSec:number}>} Never throws on an outage; throws a TypeError defect. */
async function takeBudget(userId, n) {
  const redis = getRedis();
  if (redis) {
    try {
      const key = `titles:budget:${keyedPseudonym(BUDGET_KEY_INFO, String(userId)).slice(0, 22)}`;
      const res = await redis.multi().set(key, 0, 'PX', BUDGET_WINDOW_MS, 'NX').incrby(key, n).pttl(key).exec();
      if (!Array.isArray(res) || res.some((r) => r && r[0])) throw new Error('multi failed');
      const total = Number(res[1][1]);
      let ttlMs = Number(res[2][1]);
      // BE-861: a give-back that comes just after its minute ended leaves a count with no life (DECRBY makes the key anew), and
      // SET NX never gives it one: it gets one here, or the user would stay refused for good.
      if (ttlMs < 0) { await redis.pexpire(key, BUDGET_WINDOW_MS); ttlMs = BUDGET_WINDOW_MS; }
      if (total > BUDGET_TRACKS) {
        await redis.decrby(key, n).catch(() => {}); // give the refused look back; if that fails the count stays high: stricter, never looser
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil(ttlMs / 1000)) };
      }
      localTake(String(userId), n, { check: false }); // the mirror
      return { ok: true };
    } catch (e) {
      if (isDefect(e)) throw e;
      /* an outage: the process's own count answers */
    }
  }
  return localTake(String(userId), n, { check: true });
}

// ── pause ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Hold the title lookup for `ms` on every server. Best effort on Redis; the process's own pause is always set. */
async function sharePause(rawMs) {
  const ms = Math.min(Math.max(0, Number(rawMs) || 0), PAUSE_MAX_MS);
  if (ms === 0) return;
  const until = Date.now() + ms;
  _pausedUntil = Math.max(_pausedUntil, until);
  const redis = getRedis();
  if (!redis) return;
  try {
    const current = Number(await redis.pttl(PAUSE_KEY));
    if (!(current >= ms)) await redis.set(PAUSE_KEY, '1', 'PX', ms);
  } catch (e) {
    if (isDefect(e)) throw e;
  }
}

/** How long the shared pause still holds: the longer of Redis's and this process's own; 0 when neither does. */
async function sharedPauseRemainingMs() {
  let remaining = Math.max(0, _pausedUntil - Date.now());
  const redis = getRedis();
  if (!redis) return remaining;
  try {
    const ttl = Number(await redis.pttl(PAUSE_KEY));
    if (ttl > 0) remaining = Math.max(remaining, ttl);
  } catch (e) {
    if (isDefect(e)) throw e;
  }
  return remaining;
}

module.exports = { BUDGET_TRACKS, BUDGET_WINDOW_MS, takeBudget, sharePause, sharedPauseRemainingMs, _reset };
