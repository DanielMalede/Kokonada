'use strict';

// Live offer state (D-07). Lives in Redis, never in socket memory, so any instance can serve the lock-screen
// HTTP answer and every instance sees one counter (closes the BE-260 class).
//
//   offer:set:<userId>:<setId>  the set's offer state (JSON)                          TTL setLenMin + 2 h
//   offer:user:<userId>         the user's live setId (addendum: hr_sample carries   same TTL
//                               no setId)
//   offer:hr:<userId>:<setId>   the latest live sample's source, time, settled flag  the source's freshness
//                               and its two words (addendum, for the cross-instance gate  window: it expires stale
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
// `state` deletes the key. A throwing `fn` writes nothing. The Redis lock is a lease (LOCK_MS) and `fn` may await
// (offerEngine reads the consent grant inside it), so the write is FENCED (SEC-380 S3): one Lua script writes only
// while the lock still holds this update's token; a lapsed lease fails the update ('offer store lock lost') and
// writes nothing, so a late writer can never overwrite the instance that took the lock after it.
//
// `scrubUser(userId)` (BE-567, owner ruling 2026-12-22) is the health-consent withdrawal's erasure: every set state
// of the user loses what the heart rate produced (HR_DERIVED below: the counter, the declined directions, the
// shown / answered / closed offer ids, the body-match results that hold the body word, the start-offer flag, the
// pending offer, the steer mark, the sources noted and the strap's warm-up) and every live sample key goes. The rest of the set state stays, so the set
// keeps playing and a late answer is still refused CONSENT_WITHDRAWN; so does the user's live-set pointer (a set
// id). Each set is rewritten under its own lock. Returns the count of keys it rewrote or deleted.
//
// Two implementations of one contract: Redis, and an in-memory store with the same semantics (TTL included)
// for a single process with no Redis and for tests. Nothing here logs.

const crypto = require('crypto');

const LOCK_MS = 3000;
const LOCK_WAIT_MS = 2500;
const LOCK_RETRY_MS = 15;

// What a stored live sample may hold: never `bpm`, never a reference rate.
const SAMPLE_FIELDS = Object.freeze(['source', 'sampleAt', 'settled', 'bodyState', 'baselineCompare']);
const OFFER_KEY_KINDS = Object.freeze(['set', 'hr', 'lock']);

// What scrubUser resets in a set state: every field the heart rate (an offer, its answer, a body match) wrote.
const HR_DERIVED = Object.freeze({
  pending: null,
  shownCount: 0,
  declinedDirs: [],
  lastShownAtTrack: null,
  steerAtTrack: null,
  shown: {},
  answers: {},
  closed: {},
  matches: {},
  startOffered: false,
  hrSources: [],
  strap: null,
});
const scrubbed = (st) => ({ ...st, ...JSON.parse(JSON.stringify(HR_DERIVED)) });

// BE-672 / ARCH-2 Gap A: a scrub may be limited to the sets built under one grant (`{ grantId }`, a withdrawal of a
// grant a newer one replaced): only a set whose stored planGrantId equals it is scrubbed, with only its own sample.
// No grantId (or null) scrubs every set of the user. Anything else is refused before anything is scrubbed.
function grantScope(opts) {
  const g = opts == null ? null : opts.grantId;
  if (g === undefined || g === null) return null;
  if (typeof g !== 'string' || !g.trim()) throw new Error('offer store refuses this grant id');
  return g;
}
const inScope = (st, grant) => grant === null || (st && String(st.planGrantId ?? '') === grant);

/** BE-647: the pending offer id of one of the user's sets in `store`, or null (never throws, logs nothing). */
async function pendingOfferIn(store, { userId, setId } = {}) {
  try {
    if (typeof setId !== 'string' || !setId) return null;
    const st = await store.get(userId, setId);
    if (!st || String(st.userId) !== String(userId)) return null;
    return st.pending && typeof st.pending.offerId === 'string' ? st.pending.offerId : null;
  } catch {
    return null;
  }
}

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
    async scrubUser(userId, opts) {
      const grant = grantScope(opts);
      const setPrefix = `offer:set:${uid(userId)}:`;
      const hrPrefix = `offer:hr:${uid(userId)}:`;
      let touched = 0;
      if (grant === null) {
        for (const key of [...data.keys()]) {
          if (key.startsWith(hrPrefix)) { data.delete(key); touched += 1; }
        }
      }
      for (const key of [...data.keys()].filter((k) => k.startsWith(setPrefix))) {
        // Under the set's lock; the key keeps the expiry it had (a scrub never extends a set's life).
        touched += await serialize(key, async () => {
          const st = read(key);
          if (!st || !inScope(st, grant)) return 0;
          data.set(key, { value: JSON.stringify(scrubbed(st)), exp: data.get(key).exp });
          let n = 1;
          const sample = hrPrefix + key.slice(setPrefix.length);
          if (grant !== null && read(sample) !== null) { data.delete(sample); n += 1; }
          return n;
        });
      }
      return touched;
    },
    /** RA-308: every playing set state here with the seconds it still has (index.js carries them to Redis). */
    playing() {
      return [...data.keys()].filter((k) => k.startsWith('offer:set:')).flatMap((k) => {
        const st = read(k);
        if (!st || st.status !== 'playing') return [];
        return [{ st, ttlSec: Math.max(1, Math.ceil((data.get(k).exp - now()) / 1000)) }];
      });
    },
    /** Test seam: the names of every live key (never a value). */
    keys() { return [...data.keys()].filter((k) => read(k) !== null); },
  };
}

const RELEASE_LUA = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
// KEYS[1] the lock, KEYS[2] the set key; ARGV[1] the token, ARGV[2] the mode: 'del', 'ex' (ARGV[4] seconds), 'px'
// (ARGV[4] milliseconds, the TTL a scrub read) or 'persist' (no expiry); ARGV[3] the value. -1 when the lock no longer
// holds the token (nothing written). Both keys sit under one user and one set but carry no hash tag: under Redis
// Cluster this script would fail CROSSSLOT (TASKS row BE-645).
const FENCED_WRITE_LUA = [
  "if redis.call('get', KEYS[1]) ~= ARGV[1] then return -1 end",
  "if ARGV[2] == 'del' then redis.call('del', KEYS[2])",
  "elseif ARGV[2] == 'ex' then redis.call('set', KEYS[2], ARGV[3], 'EX', ARGV[4])",
  "elseif ARGV[2] == 'px' then redis.call('set', KEYS[2], ARGV[3], 'PX', ARGV[4])",
  "else redis.call('set', KEYS[2], ARGV[3]) end",
  'return 1',
].join(' ');
const lockLost = () => new Error('offer store lock lost');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The cross-instance per-set lock: SET NX PX, released only by its own token.
async function lockOnce(redis, lock, task, lockMs = LOCK_MS) {
  const token = crypto.randomUUID();
  const deadline = Date.now() + LOCK_WAIT_MS;
  while ((await redis.set(lock, token, 'PX', lockMs, 'NX')) !== 'OK') {
    if (Date.now() > deadline) throw new Error('offer store lock timeout');
    await sleep(LOCK_RETRY_MS);
  }
  try {
    return await task(token);
  } finally {
    await redis.eval(RELEASE_LUA, 1, lock, token).catch(() => {});
  }
}

/** `lockMs` is the lease (LOCK_MS); a test shortens it to run the lapse race in real time. */
function createRedisStore(redis, { lockMs = LOCK_MS } = {}) {
  const serialize = localSerializer();

  const withLock = (lock, task) => lockOnce(redis, lock, task, lockMs);

  const readJson = async (key) => {
    const raw = await redis.get(key);
    return raw === null ? null : JSON.parse(raw);
  };

  return {
    kind: 'redis',
    async get(userId, setId) { return readJson(setKey(userId, setId)); },
    async update(userId, setId, fn, { ttlSec }) {
      const key = setKey(userId, setId);
      const lock = lockKey(userId, setId);
      return serialize(key, () => withLock(lock, async (token) => {
        const out = await fn(await readJson(key));
        if (out.state !== undefined) {
          const wrote = out.state === null
            ? await redis.eval(FENCED_WRITE_LUA, 2, lock, key, token, 'del', '', 0)
            : await redis.eval(FENCED_WRITE_LUA, 2, lock, key, token, 'ex', JSON.stringify(out.state), ttlSec);
          if (Number(wrote) !== 1) throw lockLost();
        }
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
    async scrubUser(userId, opts) { return scrubOfferKeys(redis, userId, { withLock, serialize }, opts); },
  };
}

async function scanKeys(redis, pattern) {
  const found = [];
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    cursor = next;
    found.push(...keys);
  } while (cursor !== '0');
  return found;
}

/**
 * BE-567: scrubUser straight on Redis (the withdrawal on a process with no engine passes no lock helpers and takes
 * the same SET NX PX lock itself). Each set state is rewritten under its lock with the expiry it had; every live
 * sample key goes.
 */
async function scrubOfferKeys(redis, userId, locks = null, opts = undefined) {
  const id = uid(userId);
  const grant = grantScope(opts);
  const run = locks || { serialize: (key, task) => task(), withLock: (lock, task) => lockOnce(redis, lock, task) };
  let touched = 0;
  if (grant === null) {
    const samples = await scanKeys(redis, `offer:hr:${id}:*`);
    if (samples.length) touched += await redis.del(...samples);
  }
  const setPrefix = `offer:set:${id}:`;
  // RA-33: the rewrite is fenced like an update (PX with the TTL it read). A lapsed lease (another instance wrote in the
  // meantime) rereads and rescrubs that set once under a new lock; a second lapse throws, so offer-state is owed and
  // nothing stale is written.
  const scrubOne = (key, setId) => run.serialize(key, () => run.withLock(lockKey(id, setId), async (token) => {
    const raw = await redis.get(key);
    if (raw === null) return 0;
    const st = JSON.parse(raw);
    if (!inScope(st, grant)) return 0;
    const pttl = await redis.pttl(key);
    if (pttl <= 0 && pttl !== -1) return 0; // expired between the read and the TTL read
    const value = JSON.stringify(scrubbed(st));
    const wrote = pttl > 0
      ? await redis.eval(FENCED_WRITE_LUA, 2, lockKey(id, setId), key, token, 'px', value, pttl)
      : await redis.eval(FENCED_WRITE_LUA, 2, lockKey(id, setId), key, token, 'persist', value, 0);
    if (Number(wrote) !== 1) throw lockLost();
    // A grant-scoped scrub takes only this set's own sample (an unscoped one took them all above).
    return grant === null ? 1 : 1 + Number(await redis.del(sampleKey(id, setId)));
  }));
  for (const key of await scanKeys(redis, `${setPrefix}*`)) {
    const setId = key.slice(setPrefix.length);
    try {
      touched += await scrubOne(key, setId);
    } catch (err) {
      if (err?.message !== 'offer store lock lost') throw err;
      touched += await scrubOne(key, setId);
    }
  }
  return touched;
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
  createMemoryStore, createRedisStore, purgeOfferKeys, scrubOfferKeys, pendingOfferIn, setKey, userKey, sampleKey, lockKey, userPatterns, SAMPLE_FIELDS, HR_DERIVED,
};
