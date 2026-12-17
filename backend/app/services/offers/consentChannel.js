'use strict';

// Publishes a health-consent withdrawal on `kokonada:consent` (D-07, S-16) so every instance drops the user's
// held vitals and pending offer and tells the user's sockets — whether the withdrawal came from this phone,
// another phone or the outbox. Through this process's offer engine when it has one (its bus is Redis or, with
// no Redis, the in-process bus its own sockets listen on); else straight to Redis; else there is nobody to tell
// (no Redis and no engine means no v3 socket on this process). Returns 'published' or 'skipped'; throws on a
// failed publish so the caller can record the step as owed. Never logs.

const { getRedis } = require('../../config/redis');
const { peekOfferEngine } = require('./index');
const { CONSENT_CHANNEL } = require('./instanceBus');

async function publishConsentWithdrawn({ userId, grantId = null, at = new Date().toISOString(), scope = 'current' }) {
  const msg = {
    userId: String(userId), grantId: grantId ? String(grantId) : null, at, scope: scope === 'older' ? 'older' : 'current',
  };
  const engine = peekOfferEngine();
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

module.exports = { publishConsentWithdrawn };
