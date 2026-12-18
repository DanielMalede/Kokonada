'use strict';

// GDPR erasure for user-scoped Redis state. Mongo deletion is the durable part
// of the cascade; these keys would self-expire anyway (ledger 8d, pool 12h,
// buffer 30m, baseline 24h — baselines.js CACHE_TTL_S; its 6h is only the freshness
// window — affect 2h, discovery cache 6h) but right-to-erasure means the encrypted baseline blob,
// the precompiled live buffers and the behavioral ledger windows go NOW, not at TTL.
// purgeUserKeys is best-effort by design: a Redis outage must not block the Mongo
// erasure, and TTLs guarantee eventual cleanup. purgeUserKeysStrict is the variant for
// an erasure that must report whether it finished.

const { getRedis } = require('../config/redis');

// Registry of every USER-SCOPED Redis namespace. Each entry maps a userId to the
// SCAN MATCH pattern covering all keys that namespace writes for that user. Erasure
// iterates this registry, so a NEW user-scoped namespace is impossible to silently
// miss — register its builder here and erasure (plus the GDPR export audit) covers it.
//
// Deliberately ABSENT — GLOBAL, cross-user caches carrying no userId (ADR 0008): the
// AudioFeature cache (`af:<recordingKey>`), the LLM cache (`gemini:<model>:<hash>`) and the
// token denylist (`revoked:jti:<jti>`, self-expiring revocation records). Purging any
// of these on a single user's erasure would evict every other user's rows.
//
// J2 (BE-094, DT-14): each entry also says how to FIND every user's keys (`scan`, a SCAN MATCH pattern
// over all users) and whose a found key is (`idOf`). The daily sweep of deleted accounts' data
// (services/privacy/orphanSweep.js) discovers ids this way, so a key left under a deleted account's id is
// found even when no Mongo row is.
const USER_KEY_NAMESPACES = Object.freeze([
  // serve-ledger hot windows (global + per-mood)
  { name: 'serve-ledger',   pattern: (id) => `ledger:${id}:*`, scan: 'ledger:*', idOf: (key) => key.split(':')[1] },
  // candidate-pool partitions
  { name: 'candidate-pool', pattern: (id) => `pool:${id}:*`, scan: 'pool:*', idOf: (key) => key.split(':')[1] },
  // precompiled live-biometric playlists
  { name: 'live-buffer',    pattern: (id) => `buffer:${id}:*`, scan: 'buffer:*', idOf: (key) => key.split(':')[1] },
  // AAD-bound encrypted baseline blob
  { name: 'bio-baseline',   pattern: (id) => `bio:baseline:${id}`, scan: 'bio:baseline:*', idOf: (key) => key.slice('bio:baseline:'.length) },
  // W4-006 (§0.4 S5): the carried affect posterior — an AAD-bound encrypted HMM state whose
  // `label` is an INFERRED emotional/physiological state. Self-expires in 2 h, but right-to-
  // erasure means an inference about a person goes when they ask, not when a TTL gets round to it.
  { name: 'bio-affect',     pattern: (id) => `bio:affect:${id}`, scan: 'bio:affect:*', idOf: (key) => key.slice('bio:affect:'.length) },
  // BE-231 RA-1: the heart-rate branch's cached Spotify discovery candidates (track ids, URIs, names,
  // artists and genre tags), written only by user-driven events (services/discovery/discoveryCache.js).
  { name: 'discovery-cache', pattern: (id) => `disc:bio:${id}`, scan: 'disc:bio:*', idOf: (key) => key.slice('disc:bio:'.length) },
  // Track 3 (D-07, SEC-379-2): the idempotency records of the set events and the set routes (24 h), the pending
  // set between set_start and set_playing (15 min), the playing set (its length + 2 h) and the user's set index
  // (services/set/setEngine.js). Every key starts with its owner's id (services/set/setEngine.js, services/set/idem.js).
  // `scope: 'account'` (RA-1, #379): these ARE the playing set, so only an account erasure (purgeUserKeys, the
  // orphan sweep) removes them by pattern; a health-consent withdrawal or a Spotify disconnect (purgeUserKeysStrict
  // with its own scope) leaves them. They hold no health value. A pending set does hold provider content (a Spotify
  // build's track ids, titles and artists), so a Spotify disconnect ends a Spotify set and drops a Spotify pending set
  // through the engine instead (services/privacy/spotifyErasure.js, SEC-379-R3-1).
  { name: 'set-idem',       scope: 'account', pattern: (id) => `idem:${id}:*`, scan: 'idem:*', idOf: (key) => key.split(':')[1] },
  { name: 'set-pending',    scope: 'account', pattern: (id) => `set:pending:${id}:*`, scan: 'set:pending:*', idOf: (key) => key.split(':')[2] },
  { name: 'set-live',       scope: 'account', pattern: (id) => `set:live:${id}:*`, scan: 'set:live:*', idOf: (key) => key.split(':')[2] },
  { name: 'set-index',      scope: 'account', pattern: (id) => `set:cur:${id}`, scan: 'set:cur:*', idOf: (key) => key.slice('set:cur:'.length) },
]);

// Who is purging: 'account' (the account is erased: every namespace), 'health' (a health-consent withdrawal and its
// sweep) or 'spotify' (a Spotify disconnect and its sweep). The last two skip the account-only namespaces.
const PURGE_SCOPES = Object.freeze(['account', 'health', 'spotify']);

// J2 (resilience §7 on T12 v2; round 1, L2): both purges build their patterns from the id, so an id holding a
// SCAN glob character would match other users' keys (`ledger:*:*` reaches everyone). The strict purge throws;
// the best-effort one, which never throws, answers 0. Either way Redis is sent nothing.
const GLOB_CHARACTER = /[*?[\]\\]/;

function patternsFor(userId, scope = 'account') {
  if (!PURGE_SCOPES.includes(scope)) throw new Error('unknown purge scope');
  return USER_KEY_NAMESPACES.filter((ns) => scope === 'account' || ns.scope !== 'account').map((ns) => ns.pattern(userId));
}

async function purgeUserKeys(userId) {
  const redis = getRedis();
  const id = typeof userId === 'string' ? userId : String(userId || '');
  if (!redis || !id.trim()) return 0;
  if (GLOB_CHARACTER.test(id)) return 0;

  let deleted = 0;
  try {
    for (const pattern of patternsFor(id)) {
      let cursor = '0';
      do {
        const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
        cursor = next;
        if (keys.length) deleted += await redis.del(...keys);
      } while (cursor !== '0');
    }
  } catch {
    /* best-effort — TTLs finish the job */
  }
  return deleted;
}

// The same registry, deleted STRICTLY (HX-2 M6; shared since BE-016). purgeUserKeys swallows errors,
// which would let an erasure report itself finished while an 8-day ledger window outlived its promise.
// A Redis that is configured but unusable is a failed step; a deployment with no Redis has nothing to
// purge. Callers: spotifyErasure.purgeSpotifyData ({ scope: 'spotify' }), sessionHealthErasure ({ scope: 'health' })
// and the orphan sweep (the default, 'account').

async function purgeUserKeysStrict(userId, { scope = 'account' } = {}) {
  const id = String(userId || '').trim();
  if (!id) throw new Error('refusing a Redis purge without a user id');
  if (GLOB_CHARACTER.test(id)) throw new Error('refusing a Redis purge for an id that holds a glob character');
  const redis = getRedis();
  if (!redis) {
    if (process.env.REDIS_URL) throw new Error('Redis is configured but unavailable');
    return 0;
  }
  const patterns = patternsFor(id, scope);
  let deleted = 0;
  for (const pattern of patterns) {
    // An exact key name (bio:baseline:<id>, bio:affect:<id>) is deleted by name: a SCAN walks the whole
    // keyspace, and this runs inside the withdrawal request (BE-016 round 1, N7).
    if (!pattern.includes('*')) {
      deleted += await redis.del(pattern);
      continue;
    }
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = nextCursor;
      if (keys.length) deleted += await redis.del(...keys);
    } while (cursor !== '0');
  }
  return deleted;
}

module.exports = { purgeUserKeys, purgeUserKeysStrict, patternsFor, USER_KEY_NAMESPACES, PURGE_SCOPES };
