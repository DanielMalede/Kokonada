'use strict';

// Live set state (D-07): Redis when a client is connected, so any instance can serve a set; an in-process map
// with the same semantics when there is none (a dev box without Redis, which is single-instance by definition).
// Values are JSON. No key or value is ever logged (T1).

const { getRedis } = require('../../config/redis');

const memory = new Map(); // key -> { v: string, exp: ms | null }

function memAlive(k) {
  const e = memory.get(k);
  if (e && e.exp != null && e.exp <= Date.now()) {
    memory.delete(k);
    return undefined;
  }
  return e;
}

const parse = (s) => (s == null ? null : JSON.parse(s));

async function get(key) {
  const r = getRedis();
  if (r) return parse(await r.get(key));
  return parse(memAlive(key)?.v ?? null);
}

async function set(key, value, ttlSec) {
  const s = JSON.stringify(value);
  const r = getRedis();
  if (r) {
    await r.set(key, s, 'EX', Math.max(1, Math.ceil(ttlSec)));
    return;
  }
  memory.set(key, { v: s, exp: Date.now() + ttlSec * 1000 });
}

/** Set only when absent. True when this call wrote it. */
async function setNX(key, value, ttlSec) {
  const s = JSON.stringify(value);
  const r = getRedis();
  if (r) return (await r.set(key, s, 'EX', Math.max(1, Math.ceil(ttlSec)), 'NX')) === 'OK';
  if (memAlive(key)) return false;
  memory.set(key, { v: s, exp: Date.now() + ttlSec * 1000 });
  return true;
}

async function del(key) {
  const r = getRedis();
  if (r) {
    await r.del(key);
    return;
  }
  memory.delete(key);
}

/**
 * Atomic read-modify-write. `fn(current|null)` returns the next value, or undefined to write nothing. On Redis,
 * WATCH/MULTI retries a write that raced another instance; in memory the read and write are one tick.
 */
async function update(key, fn, ttlSec, { retries = 5 } = {}) {
  const r = getRedis();
  if (!r) {
    const next = fn(parse(memAlive(key)?.v ?? null));
    if (next !== undefined) memory.set(key, { v: JSON.stringify(next), exp: Date.now() + ttlSec * 1000 });
    return next;
  }
  for (let i = 0; i <= retries; i += 1) {
    await r.watch(key);
    const next = fn(parse(await r.get(key)));
    if (next === undefined) {
      await r.unwatch();
      return undefined;
    }
    const res = await r.multi().set(key, JSON.stringify(next), 'EX', Math.max(1, Math.ceil(ttlSec))).exec();
    if (res) return next;
  }
  const err = new Error('liveStore: update contention');
  err.code = 'SERVER_ERROR';
  throw err;
}

const GLOB = /[*?[\]\\]/;

/**
 * Every live key that starts with `prefix` (a literal: a glob character in it is refused, so a prefix built from
 * an id can never reach another user's keys). On Redis a SCAN, never KEYS.
 */
async function keys(prefix) {
  if (typeof prefix !== 'string' || prefix === '' || GLOB.test(prefix)) throw new Error('liveStore.keys: a literal prefix');
  const r = getRedis();
  if (r) {
    const out = new Set();
    let cursor = '0';
    do {
      const [next, found] = await r.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
      cursor = next;
      for (const k of found) out.add(k);
    } while (cursor !== '0');
    return [...out];
  }
  return [...memory.keys()].filter((k) => k.startsWith(prefix) && memAlive(k));
}

module.exports = { get, set, setNX, del, update, keys, _resetMemory: () => memory.clear() };
