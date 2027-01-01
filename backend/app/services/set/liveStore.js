'use strict';

// Live set state (D-07): Redis when a client is connected, so any instance can serve a set; an in-process map
// with the same semantics when there is none (a dev box without Redis, which is single-instance by definition).
// Values are JSON. No key or value is ever logged (T1).

const { getRedis } = require('../../config/redis');

const memory = new Map(); // key -> { v: string, exp: ms | null }

// RA-11 (#379): an entry is dropped when it is read after its expiry, and by a sweep, so keys nobody reads again
// (an ended set's idempotency records) do not pile up. The timer starts with the first entry and is unref'd.
const SWEEP_MS = 60 * 1000;
let sweepTimer = null;
function sweep() {
  const now = Date.now();
  for (const [k, e] of memory) if (e.exp != null && e.exp <= now) memory.delete(k);
}
function memSet(k, entry) {
  memory.set(k, entry);
  if (!sweepTimer) {
    sweepTimer = setInterval(sweep, SWEEP_MS);
    sweepTimer.unref();
  }
}

function memAlive(k) {
  const e = memory.get(k);
  if (e && e.exp != null && e.exp <= Date.now()) {
    memory.delete(k);
    return undefined;
  }
  return e;
}

const parse = (s) => (s == null ? null : JSON.parse(s));

/**
 * The Redis client, or null for the in-process map. RA-11: REDIS_URL set means a deployment with Redis, perhaps
 * several instances; with its client gone (config/redis.js answers null after a failed connect) the map would hold
 * a set no other instance can see, so every call throws SERVER_ERROR instead. No REDIS_URL: a single-instance dev box.
 */
function client() {
  const r = getRedis();
  if (r) return r;
  if (process.env.REDIS_URL) {
    const err = new Error('liveStore: Redis is configured but unavailable');
    err.code = 'SERVER_ERROR';
    throw err;
  }
  return null;
}

async function get(key) {
  const r = client();
  if (r) return parse(await r.get(key));
  return parse(memAlive(key)?.v ?? null);
}

async function set(key, value, ttlSec) {
  const s = JSON.stringify(value);
  const r = client();
  if (r) {
    await r.set(key, s, 'EX', Math.max(1, Math.ceil(ttlSec)));
    return;
  }
  memSet(key, { v: s, exp: Date.now() + ttlSec * 1000 });
}

/** Set only when absent. True when this call wrote it. */
async function setNX(key, value, ttlSec) {
  const s = JSON.stringify(value);
  const r = client();
  if (r) return (await r.set(key, s, 'EX', Math.max(1, Math.ceil(ttlSec)), 'NX')) === 'OK';
  if (memAlive(key)) return false;
  memSet(key, { v: s, exp: Date.now() + ttlSec * 1000 });
  return true;
}

async function del(key) {
  const r = client();
  if (r) {
    await r.del(key);
    return;
  }
  memory.delete(key);
}

// Delete KEYS[1] only while it holds ARGV[1], in one Redis call. Returns 1 when it did.
const DEL_IF_SCRIPT = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0";

/** Delete only what still holds exactly `value`, as set or setNX wrote it. True when it did. */
async function delIf(key, value) {
  const s = JSON.stringify(value);
  const r = client();
  if (r) return Number(await r.eval(DEL_IF_SCRIPT, 1, key, s)) === 1;
  return memAlive(key)?.v === s && memory.delete(key);
}

// Compare-and-set in one Redis call: write ARGV[3] (EX ARGV[4]) only while the key still holds what was read —
// ARGV[1] '0' when it was absent, else '1' and ARGV[2] the value read. Returns 1 when it wrote, 0 when it did not.
const CAS_SCRIPT = [
  "local cur = redis.call('GET', KEYS[1])",
  "if ARGV[1] == '0' then if cur then return 0 end",
  'elseif cur ~= ARGV[2] then return 0 end',
  "redis.call('SET', KEYS[1], ARGV[3], 'EX', ARGV[4])",
  'return 1',
].join('\n');

/**
 * Atomic read-modify-write. `fn(current|null)` returns the next value, or undefined to write nothing.
 *
 * RA-2 (#379): on Redis this is a read, then a compare-and-set script that writes only if the key still holds the
 * value read, retried from a fresh read when it does not. One script call is atomic in Redis, so it needs no
 * connection of its own: WATCH would (its state is per connection, and every caller here shares one ioredis
 * connection, so one caller's EXEC cleared another's WATCH and both committed). A value written back unchanged in
 * between (A→B→A) compares equal, and `fn` of that value is still the right next value. In memory the read and the
 * write are one tick.
 */
async function update(key, fn, ttlSec, { retries = 8 } = {}) {
  const r = client();
  if (!r) {
    const next = fn(parse(memAlive(key)?.v ?? null));
    if (next !== undefined) memSet(key, { v: JSON.stringify(next), exp: Date.now() + ttlSec * 1000 });
    return next;
  }
  const ttl = Math.max(1, Math.ceil(ttlSec));
  for (let i = 0; i <= retries; i += 1) {
    const raw = await r.get(key);
    const next = fn(parse(raw));
    if (next === undefined) return undefined;
    const wrote = await r.eval(CAS_SCRIPT, 1, key, raw == null ? '0' : '1', raw == null ? '' : raw, JSON.stringify(next), String(ttl));
    if (Number(wrote) === 1) return next;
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
  const r = client();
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

function resetMemory() {
  memory.clear();
  if (sweepTimer) clearInterval(sweepTimer);
  sweepTimer = null;
}

module.exports = {
  get, set, setNX, del, delIf, update, keys, CAS_SCRIPT, DEL_IF_SCRIPT, SWEEP_MS,
  _resetMemory: resetMemory, _memorySize: () => memory.size, _sweepTimer: () => sweepTimer,
};
