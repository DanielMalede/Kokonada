'use strict';

// One budget of requests over every server: a list of fixed windows, each a key with a line and a life, all counted in one
// MULTI. Redis is authoritative while it answers; the process's own count mirrors every request and answers ALONE when Redis
// is absent or errors, never as "no limit" (two servers with Redis down allow the budget each). Used by the health upload
// (services/wearable/healthBatchBudget.js, BE-857) and by the general limit of a signed-in call (signedInBudget.js, BE-859).
//
// A window starts at its key's first request and gets its life in the same MULTI. A request over any line is refused and
// gives back what it counted on every key. The caller builds the keys, and never from an id or an address in the clear.

const { getRedis } = require('../../config/redis');

const LOCAL_SWEEP_AT = 5000;
const LOCAL_SWEEP_EVERY_MS = 60_000;

// A TypeError is a client that lacks a command this module calls (a defect), not an outage: raised (as in titlesLimits).
const isDefect = (e) => Boolean(e) && e.name === 'TypeError';
const refusal = (waits) => ({ ok: false, retryAfterSec: Math.max(1, Math.ceil(Math.max(...waits) / 1000)) });

const _local = new Map(); // key -> { start, used, ms }
let _sweptAt = -Infinity;

function localTake(counters, { check }) {
  const now = Date.now();
  if (_local.size > LOCAL_SWEEP_AT && now - _sweptAt >= LOCAL_SWEEP_EVERY_MS) {
    _sweptAt = now;
    for (const [k, c] of _local) if (now - c.start >= c.ms) _local.delete(k);
  }
  const held = counters.map(({ key, ms }) => {
    const c = _local.get(key);
    return c && now - c.start < ms ? c : { start: now, used: 0, ms };
  });
  if (check) {
    const waits = counters.flatMap(({ max, ms }, i) => (held[i].used >= max ? [held[i].start + ms - now] : []));
    if (waits.length) return refusal(waits);
  }
  held.forEach((c, i) => { c.used += 1; _local.set(counters[i].key, c); });
  return { ok: true };
}

async function redisTake(redis, counters) {
  const ask = redis.multi();
  for (const { key, ms } of counters) ask.set(key, 0, 'PX', ms, 'NX').incrby(key, 1).pttl(key);
  const res = await ask.exec();
  if (!Array.isArray(res) || res.some((r) => r && r[0])) throw new Error('multi failed');
  const waits = [];
  for (let i = 0; i < counters.length; i += 1) {
    const { key, max, ms } = counters[i];
    let ttl = Number(res[i * 3 + 2][1]);
    // A give-back that comes just after its window ended leaves a count with no life: it gets one here.
    if (ttl < 0) { await redis.pexpire(key, ms); ttl = ms; } // eslint-disable-line no-await-in-loop -- almost never
    if (Number(res[i * 3 + 1][1]) > max) waits.push(ttl);
  }
  if (!waits.length) return { ok: true };
  await Promise.all(counters.map(({ key }) => redis.decrby(key, 1))).catch(() => {}); // not given back: stricter, never looser
  return refusal(waits);
}

/**
 * Counts one request on every counter, or on none when any is full.
 * @param {{key: string, max: number, ms: number}[]} counters
 * @returns {Promise<{ok:true}|{ok:false, retryAfterSec:number}>} Never throws on an outage; throws a TypeError defect.
 */
async function takeShared(counters) {
  const redis = getRedis();
  if (redis) {
    try {
      const answer = await redisTake(redis, counters);
      if (answer.ok) localTake(counters, { check: false }); // the mirror
      return answer;
    } catch (e) {
      if (isDefect(e)) throw e;
      /* an outage: the process's own count answers */
    }
  }
  return localTake(counters, { check: true });
}

module.exports = { takeShared };
