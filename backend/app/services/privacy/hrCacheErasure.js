'use strict';

// BE-567 round 2 (owner ruling 2026-12-22: "every heart-rate-derived trace" is BROAD). Two Redis traces a
// withdrawal erases under their own failure tokens, so an owed one is named on the withdrawal row:
//   'bio-affect' — the carried affect posterior `bio:affect:<userId>` (an inferred state, 2 h TTL);
//   'hr-pools'   — the candidate pools whose key names a heart-rate band, `pool:<userId>:bio:…` (12 h TTL).
// The session-health erasure's registry purge reaches both as well; these steps do not depend on it (it is
// skipped for a user with no grant on file, and one failed step there is one opaque token).
// Strict: a Redis that is configured but unusable throws; a deployment with no Redis holds neither. Never logs.

const { getRedis } = require('../../config/redis');
const { affectKey } = require('../biosonic/affectCache');

const USER_ID = /^[0-9a-fA-F]{24}$/;

function redisOrNull(userId) {
  if (!USER_ID.test(String(userId))) throw new Error('hr cache erasure refuses this user id');
  const redis = getRedis();
  if (!redis && process.env.REDIS_URL) throw new Error('Redis is configured but unavailable');
  return redis;
}

/** Deletes the user's affect posterior. Returns the count deleted. */
async function eraseAffect(userId) {
  const redis = redisOrNull(userId);
  if (!redis) return 0;
  return redis.del(affectKey(String(userId)));
}

/** Deletes every candidate pool of the user whose key names a heart-rate band. Returns the count deleted. */
async function eraseHrPools(userId) {
  const redis = redisOrNull(userId);
  if (!redis) return 0;
  let deleted = 0;
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', `pool:${String(userId)}:bio:*`, 'COUNT', 200);
    cursor = next;
    if (keys.length) deleted += await redis.del(...keys);
  } while (cursor !== '0');
  return deleted;
}

module.exports = { eraseAffect, eraseHrPools };
