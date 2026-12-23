'use strict';

// Live offer state (D-07). Lives in Redis, never in socket memory, so any instance can serve the lock-screen
// HTTP answer and every instance sees one counter (closes the BE-260 class).
//
//   offer:set:<userId>:<setId>  the set's offer state (JSON)                          TTL setLenMin + 2 h
//   offer:user:<userId>         the user's live setId (addendum: hr_sample carries   same TTL
//                               no setId)
//   offer:hr:<userId>:<setId>   the latest live sample's source, time, settled flag  the source's freshness
//                               and body word (addendum, for the cross-instance gate  window: it expires stale
//                               of an HTTP answer, "match my body now" and H-26)
//   offer:lock:<userId>:<setId> the per-set update lock                               LOCK_MS
//
// Every key sits under its user (SEC-380-2): a lookup under another user's id finds nothing, and `purgeUser`
// erases one user's keys and nobody else's (account erasure). The live sample keeps NO number (SEC-380-1): the
// store writes only SAMPLE_FIELDS, whatever it is handed, so no heart rate (or a reference derived from one)
// reaches Redis in plaintext.
//
// `update(userId, setId, fn)` is read-modify-write under a per-set lock: a local promise chain serializes this
// process, and a Redis SET NX PX lock serializes instances. `fn(current)` returns `{ state, result }`; a null
// `state` deletes the key. A throwing `fn` writes nothing.
//
// Two implementations of one contract: Redis, and an in-memory store with the same semantics (TTL included)
// for a single process with no Redis and for tests. Nothing here logs.

const crypto = require('crypto');

const LOCK_MS = 3000;
const LOCK_WAIT_MS = 2500;
const LOCK_RETRY_MS = 15;

// What a stored live sample may hold: never `bpm`, never a reference rate.
const SAMPLE_FIELDS = Object.freeze(['source', 'sampleAt', 'settled', 'bodyState']);
const OFFER_KEY_KINDS = Object.freeze(['set', 'hr', 'lock']);

// A user id is the key's owner segment, so it may hold neither a SCAN glob character nor the separator.
const BAD_USER_ID = /[*?[\]\\:]/;
function uid(userId) {
  const id = userId == null ? '' : String(userId);
  if (!id.trim() || BAD_USER_ID.test(id)) throw new Error('offer store refuses this user id');
  return id;
}

const setKey = (userId, setId) => `offer:set:${uid(userId)}:${setId}`;
const userKey = (userId) => `offer:user:${uid(userId)}`;
const sampleKey = (userId, setId) => `offer:hr:${uid(userId)}:${setId}`;
const lockKey = (userId, setId) => `offer:lock:${uid(userId)}:${setId}`;
/** The SCAN patterns and exact names covering every offer key of one user. */
const userPatterns = (userId) => ({
  exact: [userKey(userId)],
  scan: OFFER_KEY_KINDS.map((kind) => `offer:${kind}:${uid(userId)}:*`),
});

const pickSample = (sample) => Object.fromEntries(SAMPLE_FIELDS
  .filter((f) => sample && sample[f] !== undefined)
  .map((f) => [f, sample[f]]));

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
    async get(userId, setId) { return read(setKey(userId, setId)); },
    async update(userId, setId, fn, { ttlSec }) {
      const key = setKey(userId, setId);
      return serialize(key, async () => {
        const out = await fn(read(key));
        if (out.state === null) data.delete(key);
        else if (out.state !== undefined) write(key, out.state, ttlSec);
        return out.result;
      });
    },
    async setUserSet(userId, setId, ttlSec) { write(userKey(userId), setId, ttlSec); },
    async getUserSet(userId) { return read(userKey(userId)); },
    async clearUserSet(userId, setId) { if (read(userKey(userId)) === setId) data.delete(userKey(userId)); },
    async setSample(userId, setId, sample, ttlSec) { write(sampleKey(userId, setId), pickSample(sample), ttlSec); },
    async getSample(userId, setId) { return read(sampleKey(userId, setId)); },
    async delSample(userId, setId) { data.delete(sampleKey(userId, setId)); },
    async purgeUser(userId) {
      const { exact, scan } = userPatterns(userId);
      const prefixes = scan.map((p) => p.slice(0, -1));
      let deleted = 0;
      for (const key of [...data.keys()]) {
        if (exact.includes(key) || prefixes.some((p) => key.startsWith(p))) { data.delete(key); deleted += 1; }
      }
      return deleted;
    },
    /** Test seam: the names of every live key (never a value). */
    keys() { return [...data.keys()].filter((k) => read(k) !== null); },
  };
}

const RELEASE_LUA = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

function createRedisStore(redis) {
  const serialize = localSerializer();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function withLock(lock, task) {
    const token = crypto.randomUUID();
    const deadline = Date.now() + LOCK_WAIT_MS;
    while ((await redis.set(lock, token, 'PX', LOCK_MS, 'NX')) !== 'OK') {
      if (Date.now() > deadline) throw new Error('offer store lock timeout');
      await sleep(LOCK_RETRY_MS);
    }
    try {
      return await task();
    } finally {
      await redis.eval(RELEASE_LUA, 1, lock, token).catch(() => {});
    }
  }

  const readJson = async (key) => {
    const raw = await redis.get(key);
    return raw === null ? null : JSON.parse(raw);
  };

  return {
    kind: 'redis',
    async get(userId, setId) { return readJson(setKey(userId, setId)); },
    async update(userId, setId, fn, { ttlSec }) {
      const key = setKey(userId, setId);
      return serialize(key, () => withLock(lockKey(userId, setId), async () => {
        const out = await fn(await readJson(key));
        if (out.state === null) await redis.del(key);
        else if (out.state !== undefined) await redis.set(key, JSON.stringify(out.state), 'EX', ttlSec);
        return out.result;
      }));
    },
    async setUserSet(userId, setId, ttlSec) { await redis.set(userKey(userId), JSON.stringify(setId), 'EX', ttlSec); },
    async getUserSet(userId) { return readJson(userKey(userId)); },
    async clearUserSet(userId, setId) {
      if ((await readJson(userKey(userId))) === setId) await redis.del(userKey(userId));
    },
    async setSample(userId, setId, sample, ttlSec) {
      await redis.set(sampleKey(userId, setId), JSON.stringify(pickSample(sample)), 'EX', ttlSec);
    },
    async getSample(userId, setId) { return readJson(sampleKey(userId, setId)); },
    async delSample(userId, setId) { await redis.del(sampleKey(userId, setId)); },
    async purgeUser(userId) { return purgeOfferKeys(redis, userId); },
  };
}

/** Deletes every offer key of one user straight from Redis (account erasure on a process with no engine). */
async function purgeOfferKeys(redis, userId) {
  const { exact, scan } = userPatterns(userId);
  let deleted = 0;
  for (const key of exact) deleted += await redis.del(key);
  for (const pattern of scan) {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = next;
      if (keys.length) deleted += await redis.del(...keys);
    } while (cursor !== '0');
  }
  return deleted;
}

module.exports = {
  createMemoryStore, createRedisStore, purgeOfferKeys, setKey, userKey, sampleKey, lockKey, userPatterns, SAMPLE_FIELDS,
};
