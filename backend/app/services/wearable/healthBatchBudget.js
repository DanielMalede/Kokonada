'use strict';

// BE-857 (W-4): the budget of POST /api/integrations/health/batch, per account, in place of the general /api/ limit (100 in
// 15 minutes an address), which the first Health Connect upload spent on its own. Kept in the shared store in the pattern of
// services/set/titlesLimits.js: Redis is authoritative while it answers; the process's own count mirrors every request and
// answers ALONE when Redis is absent or errors, never as "no limit" (two servers with Redis down allow the budget each).
//
// The numbers (docs/contracts/parameters.md P-37). The phone sends 30 days of heart rate, 2,000 samples a request:
//   one sample a minute 22 requests · every 10 s 130 · every 5 s 260 · every second, day and night, 1,296
//   quarter  300 in 15 minutes: the every-5-s month goes in one run.
//   day      1,500 in 24 hours: the every-second month fits in a day. It is also the ceiling against abuse, 3,000,000 samples a
//            day; the general limit alone let 9,600 requests a day through.
// Both are fixed windows that start at the account's first request, and one MULTI gives a key its life with its first count.
// A refused request gives its counts back. The keys name the account by a keyed pseudonym, never the id, hold a count of
// requests alone and live a day at most, so they need no entry in the user-scoped registry of userRedisPurge.

const { getRedis } = require('../../config/redis');
const { keyedPseudonym } = require('../../utils/encryption');

const WINDOWS = Object.freeze([
  Object.freeze({ name: 'quarter', max: 300, ms: 15 * 60_000 }),
  Object.freeze({ name: 'day', max: 1500, ms: 24 * 60 * 60_000 }),
]);
const KEY_INFO = 'kokonada:health-batch-budget:v1';
const LOCAL_SWEEP_AT = 5000;

// A TypeError is a client that lacks a command this module calls (a defect), not an outage: raised (as in titlesLimits).
const isDefect = (e) => Boolean(e) && e.name === 'TypeError';
const secondsOf = (ms) => Math.max(1, Math.ceil(ms / 1000));
const refusal = (waits) => ({ ok: false, retryAfterSec: secondsOf(Math.max(...waits)) });

const _local = new Map(); // userId -> one { start, used } a window

function localTake(userId, { check }) {
  const now = Date.now();
  if (_local.size > LOCAL_SWEEP_AT) {
    for (const [k, v] of _local) if (v.every((c, i) => now - c.start >= WINDOWS[i].ms)) _local.delete(k);
  }
  const held = _local.get(userId);
  const counts = WINDOWS.map((w, i) => (held && now - held[i].start < w.ms ? held[i] : { start: now, used: 0 }));
  _local.set(userId, counts);
  if (check) {
    const waits = WINDOWS.flatMap((w, i) => (counts[i].used >= w.max ? [counts[i].start + w.ms - now] : []));
    if (waits.length) return refusal(waits);
  }
  counts.forEach((c) => { c.used += 1; });
  return { ok: true };
}

async function redisTake(redis, userId) {
  const tag = keyedPseudonym(KEY_INFO, userId).slice(0, 22);
  const keys = WINDOWS.map((w) => `health-batch:${w.name}:${tag}`);
  const ask = redis.multi();
  WINDOWS.forEach((w, i) => { ask.set(keys[i], 0, 'PX', w.ms, 'NX').incrby(keys[i], 1).pttl(keys[i]); });
  const res = await ask.exec();
  if (!Array.isArray(res) || res.some((r) => r && r[0])) throw new Error('multi failed');
  const waits = [];
  for (let i = 0; i < WINDOWS.length; i += 1) {
    const { max, ms } = WINDOWS[i];
    let ttl = Number(res[i * 3 + 2][1]);
    // A give-back that comes just after its window ended leaves a count with no life: it gets one here.
    if (ttl < 0) { await redis.pexpire(keys[i], ms); ttl = ms; } // eslint-disable-line no-await-in-loop -- almost never
    if (Number(res[i * 3 + 1][1]) > max) waits.push(ttl);
  }
  if (!waits.length) return { ok: true };
  await Promise.all(keys.map((k) => redis.decrby(k, 1))).catch(() => {}); // not given back: stricter, never looser
  return refusal(waits);
}

/**
 * Counts one upload request of the account.
 * @returns {Promise<{ok:true}|{ok:false, retryAfterSec:number}>} Never throws on an outage; throws a TypeError defect.
 */
async function takeBatch(userId) {
  const id = String(userId);
  const redis = getRedis();
  if (redis) {
    try {
      const answer = await redisTake(redis, id);
      if (answer.ok) localTake(id, { check: false }); // the mirror
      return answer;
    } catch (e) {
      if (isDefect(e)) throw e;
      /* an outage: the process's own count answers */
    }
  }
  return localTake(id, { check: true });
}

module.exports = { takeBatch };
