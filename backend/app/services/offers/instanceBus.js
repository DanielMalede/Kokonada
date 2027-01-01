'use strict';

// Cross-instance pub/sub (D-07). Socket.IO runs without a shared adapter (ARCH-004), so an event meant for a
// user's sockets is published here and every instance delivers it to the sockets it holds.
//
//   kokonada:consent  { userId, grantId, at }            a health-consent withdrawal (S-16; contract channel)
//   kokonada:offers   { userId, event, payload }         an offer event for the user's sockets (addendum)
//
// Redis when there is one (a dedicated subscriber connection, as ioredis requires); otherwise an in-process
// bus with the same contract (one instance, and tests that share one bus between two engines). A handler that
// throws is reported by scope and channel only; no payload is ever logged (T1).

const { EventEmitter } = require('events');
const { captureException } = require('../../config/sentry');

const CONSENT_CHANNEL = 'kokonada:consent';
const OFFERS_CHANNEL = 'kokonada:offers';

const report = (err, channel) => captureException(err instanceof Error ? err : new Error('instanceBus handler failed'),
  { scope: 'offers.instanceBus', channel });

function safeCall(handler, msg, channel) {
  try {
    const out = handler(msg);
    if (out && typeof out.then === 'function') return out.then(undefined, (err) => report(err, channel));
  } catch (err) {
    report(err, channel);
  }
  return undefined;
}

// In-process: publish resolves after every subscriber (on every engine sharing this bus) has run, so a test can
// assert right after it.
function createMemoryBus() {
  const ee = new EventEmitter();
  ee.setMaxListeners(100);
  return {
    kind: 'memory',
    async publish(channel, msg) {
      const copy = JSON.parse(JSON.stringify(msg));
      await Promise.all(ee.listeners(channel).map((h) => safeCall(h, copy, channel)));
    },
    subscribe(channel, handler) { ee.on(channel, handler); },
  };
}

function createRedisBus({ pub, sub }) {
  const handlers = new Map();
  sub.on('message', (channel, raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    for (const h of handlers.get(channel) || []) safeCall(h, msg, channel);
  });
  return {
    kind: 'redis',
    async publish(channel, msg) { await pub.publish(channel, JSON.stringify(msg)); },
    subscribe(channel, handler) {
      if (!handlers.has(channel)) {
        handlers.set(channel, []);
        sub.subscribe(channel).catch((err) => report(err, channel));
      }
      handlers.get(channel).push(handler);
    },
  };
}

module.exports = { createMemoryBus, createRedisBus, CONSENT_CHANNEL, OFFERS_CHANNEL };
