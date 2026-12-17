'use strict';

// Live offer state (D-07). Lives in Redis, never in socket memory, so any instance can serve the lock-screen
// HTTP answer and every instance sees one counter (closes the BE-260 class).
//
//   offer:set:<setId>   the set's offer state (JSON)                                 TTL setLenMin + 2 h
//   offer:user:<userId> the user's live setId (addendum: hr_sample carries no setId)  same TTL
//   offer:hr:<setId>    the latest live sample + reference (addendum, for the        the source's freshness
//                       cross-instance gate of an HTTP answer / "match my body now")  window: it expires stale
//   offer:lock:<setId>  the per-set update lock                                       LOCK_MS
//
// `update(setId, fn)` is read-modify-write under a per-set lock: a local promise chain serializes this
// process, and a Redis SET NX PX lock serializes instances. `fn(current)` returns `{ state, result }`; a
// null `state` deletes the key. A throwing `fn` writes nothing.
//
// Two implementations of one contract: Redis, and an in-memory store with the same semantics (TTL included)
// for a single process with no Redis and for tests. Nothing here logs.

const crypto = require('crypto');

const LOCK_MS = 3000;
const LOCK_WAIT_MS = 2500;
const LOCK_RETRY_MS = 15;

const setKey = (setId) => `offer:set:${setId}`;
const userKey = (userId) => `offer:user:${userId}`;
const sampleKey = (setId) => `offer:hr:${setId}`;
const lockKey = (setId) => `offer:lock:${setId}`;

// One promise chain per key in this process.
function localSerializer() {
  const tails = new Map();
  return async function serialize(key, task) {
    const prev = tails.get(key) || Promise.resolve();
    let release;
    const gate = new Promise((r) => { release = r; });
    const tail = prev.then(() => gate);
    tails.set(key, tail);
    await prev;
    try {
      return await task();
    } finally {
      release();
      if (tails.get(key) === tail) tails.delete(key);
    }
  };
}

function createMemoryStore({ now = Date.now } = {}) {
  const data = new Map(); // key -> { value, exp }
  const serialize = localSerializer();
  const read = (key) => {
    const e = data.get(key);
    if (!e) return null;
    if (e.exp !== null && now() >= e.exp) { data.delete(key); return null; }
    return JSON.parse(e.value);
  };
  const write = (key, value, ttlSec) => {
    data.set(key, { value: JSON.stringify(value), exp: ttlSec ? now() + ttlSec * 1000 : null });
  };
  return {
    kind: 'memory',
    async get(setId) { return read(setKey(setId)); },
    async update(setId, fn, { ttlSec }) {
      return serialize(setId, async () => {
        const out = await fn(read(setKey(setId)));
        if (out.state === null) data.delete(setKey(setId));
        else if (out.state !== undefined) write(setKey(setId), out.state, ttlSec);
        return out.result;
      });
    },
    async setUserSet(userId, setId, ttlSec) { write(userKey(userId), setId, ttlSec); },
    async getUserSet(userId) { return read(userKey(userId)); },
    async clearUserSet(userId, setId) { if (read(userKey(userId)) === setId) data.delete(userKey(userId)); },
    async setSample(setId, sample, ttlSec) { write(sampleKey(setId), sample, ttlSec); },
    async getSample(setId) { return read(sampleKey(setId)); },
    async delSample(setId) { data.delete(sampleKey(setId)); },
  };
}

const RELEASE_LUA = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

function createRedisStore(redis) {
  const serialize = localSerializer();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function withLock(setId, task) {
    const token = crypto.randomUUID();
    const deadline = Date.now() + LOCK_WAIT_MS;
    // eslint-disable-next-line no-await-in-loop
    while ((await redis.set(lockKey(setId), token, 'PX', LOCK_MS, 'NX')) !== 'OK') {
      if (Date.now() > deadline) throw new Error('offer store lock timeout');
      // eslint-disable-next-line no-await-in-loop
      await sleep(LOCK_RETRY_MS);
    }
    try {
      return await task();
    } finally {
      await redis.eval(RELEASE_LUA, 1, lockKey(setId), token).catch(() => {});
    }
  }

  const readJson = async (key) => {
    const raw = await redis.get(key);
    return raw === null ? null : JSON.parse(raw);
  };

  return {
    kind: 'redis',
    async get(setId) { return readJson(setKey(setId)); },
    async update(setId, fn, { ttlSec }) {
      return serialize(setId, () => withLock(setId, async () => {
        const out = await fn(await readJson(setKey(setId)));
        if (out.state === null) await redis.del(setKey(setId));
        else if (out.state !== undefined) await redis.set(setKey(setId), JSON.stringify(out.state), 'EX', ttlSec);
        return out.result;
      }));
    },
    async setUserSet(userId, setId, ttlSec) { await redis.set(userKey(userId), JSON.stringify(setId), 'EX', ttlSec); },
    async getUserSet(userId) { return readJson(userKey(userId)); },
    async clearUserSet(userId, setId) {
      if ((await readJson(userKey(userId))) === setId) await redis.del(userKey(userId));
    },
    async setSample(setId, sample, ttlSec) { await redis.set(sampleKey(setId), JSON.stringify(sample), 'EX', ttlSec); },
    async getSample(setId) { return readJson(sampleKey(setId)); },
    async delSample(setId) { await redis.del(sampleKey(setId)); },
  };
}

module.exports = { createMemoryStore, createRedisStore, setKey, userKey, sampleKey };
