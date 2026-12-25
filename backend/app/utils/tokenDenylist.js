'use strict';

// Redis-backed JWT revocation list. A revoked token's jti is stored with a TTL
// equal to its remaining lifetime, so entries self-expire and the set stays small.
//
// Redis is optional in this app (the cache degrades gracefully). When it is
// unavailable, revocation cannot be enforced — we fail OPEN (treat tokens as not
// revoked) to preserve availability, matching the pre-existing "no revocation"
// behavior rather than locking everyone out. Document this in the threat model. (audit F7)
const { getRedis } = require('../config/redis');

const PREFIX = 'revoked:jti:';

async function revoke(jti, ttlSeconds) {
  const redis = getRedis();
  if (!redis || !jti) return false;
  try {
    await redis.set(`${PREFIX}${jti}`, '1', 'EX', Math.max(1, Math.floor(ttlSeconds)));
    return true;
  } catch {
    return false; // best-effort
  }
}

async function isRevoked(jti) {
  const redis = getRedis();
  if (!redis || !jti) return false;
  try {
    return (await redis.get(`${PREFIX}${jti}`)) !== null;
  } catch {
    return false; // fail-open on cache error
  }
}

// SEC-BP-11: one atomic use of `id`: true for the first caller only. Unlike the list above it never fails open: a Redis that
// is there and cannot take the mark throws `SPEND_UNAVAILABLE` (RA-317: false would say the id was used, which nobody knows).
// An app that runs with no Redis at all (config/redis.js) has only this process to ask, so the marks are kept here, which is
// exact while there is one instance.
const spentHere = new Map();

async function spendOnce(id, ttlSeconds) {
  if (!id) return false;
  const ttl = Math.max(1, Math.ceil(ttlSeconds));
  const redis = getRedis();
  if (redis) {
    try {
      return (await redis.set(`${PREFIX}${id}`, '1', 'EX', ttl, 'NX')) === 'OK';
    } catch (cause) {
      throw Object.assign(new Error('the one-time mark could not be made', { cause }), { code: 'SPEND_UNAVAILABLE' });
    }
  }
  const now = Date.now();
  for (const [key, until] of spentHere) if (until <= now) spentHere.delete(key);
  if (spentHere.has(id)) return false;
  spentHere.set(id, now + ttl * 1000);
  return true;
}

module.exports = { revoke, isRevoked, spendOnce };
