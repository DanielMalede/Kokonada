'use strict';

// Publishes a health-consent withdrawal on `kokonada:consent` (D-07, S-16) so every instance drops the user's
// held vitals and pending offer and tells the user's sockets — whether the withdrawal came from this phone,
// another phone or the outbox. Through this process's offer engine when it has one (its bus is Redis or, with
// no Redis, the in-process bus its own sockets listen on); else straight to Redis; else there is nobody to tell
// (no Redis and no engine means no v3 socket on this process). Returns 'published' or 'skipped'; throws on a
// failed publish so the caller can record the step as owed. Never logs.
//
// The offer runtime binds itself here (`bindEngine`) when it loads, rather than this module requiring it: the
// privacy services reach this file, and the runtime reaches the socket layer, which the Garmin ingest closure
// must never hold (garminMusicFence.structural R4).

const { getRedis } = require('../../config/redis');
const { CONSENT_CHANNEL } = require('./instanceBus');
const { purgeOfferKeys, scrubOfferKeys, pendingOfferIn, createRedisStore } = require('./offerStore');

let peekEngine = () => null;
function bindEngine(peek) { peekEngine = typeof peek === 'function' ? peek : () => null; }

async function publishConsentWithdrawn({ userId, grantId = null, at = new Date().toISOString(), scope = 'current' }) {
  const msg = {
    userId: String(userId), grantId: grantId ? String(grantId) : null, at, scope: scope === 'older' ? 'older' : 'current',
  };
  const engine = peekEngine();
  if (engine) {
    await engine.publishConsentWithdrawn(msg);
    return 'published';
  }
  const redis = getRedis();
  if (redis && typeof redis.publish === 'function') {
    await redis.publish(CONSENT_CHANNEL, JSON.stringify(msg));
    return 'published';
  }
  return 'skipped';
}

// Account erasure (SEC-380-2): every instance drops the user's held heart-rate state (scope 'erase') and every
// offer key of the user goes. Through this process's engine when it has one (its store purges, on every
// instance that hears it); else straight to Redis, purging the keys here as well, since no engine on this
// process will. Returns 'published' or 'skipped'; throws on a failed publish or purge.
async function publishAccountErased(userId) {
  const id = String(userId);
  const at = new Date().toISOString();
  const engine = peekEngine();
  if (engine) {
    await engine.publishAccountErased({ userId: id, at });
    return 'published';
  }
  const redis = getRedis();
  if (redis && typeof redis.publish === 'function') {
    await redis.publish(CONSENT_CHANNEL, JSON.stringify({ userId: id, grantId: null, at, scope: 'erase' }));
    await purgeOfferKeys(redis, id);
    return 'published';
  }
  return 'skipped';
}

// BE-567 (owner ruling 2026-12-22): the withdrawal's own scrub of the user's offer state, every set of the user
// (offerStore.scrubUser). Every engine that hears the withdrawal scrubs as well; this step is the one that does not
// depend on an engine being up anywhere. Through this process's engine when it has one; else straight on Redis;
// else there is no shared store and no engine here, so nothing holds offer state. Returns the count of keys
// rewritten or deleted, or 'skipped'; throws on a failure so the caller records 'offer-state'.
// BE-672 / ARCH-2 Gap A: `opts.grantId` limits the scrub to the sets built under that grant (a replaced grant
// withdrawn); no opts scrubs every set of the user (a withdrawal of the current grant).
async function scrubOfferState(userId, opts) {
  const engine = peekEngine();
  if (engine) return opts === undefined ? engine.scrubOfferState(String(userId)) : engine.scrubOfferState(String(userId), opts);
  const redis = getRedis();
  if (redis && typeof redis.scan === 'function') return scrubOfferKeys(redis, String(userId), null, opts);
  return 'skipped';
}

// BE-647 (the architect's option B at track 3's 849ff75): the pending offer id of one of the user's sets, for track
// 3's set view to take by injection. Through this process's engine when it has one; else straight on Redis; else
// null. Any error, a missing set, another user's set or a bad argument reads as null: never throws, never logs.
async function pendingOfferOf(args) {
  try {
    const engine = peekEngine();
    if (engine && typeof engine.pendingOfferOf === 'function') return (await engine.pendingOfferOf(args || {})) ?? null;
    const redis = getRedis();
    if (redis && typeof redis.get === 'function') return await pendingOfferIn(createRedisStore(redis), args || {});
    return null;
  } catch {
    return null;
  }
}

module.exports = { publishConsentWithdrawn, publishAccountErased, scrubOfferState, pendingOfferOf, bindEngine };
