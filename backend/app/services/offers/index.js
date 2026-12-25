'use strict';

// The production assembly of the offer engine (one per process). Redis when the app connected one (the store and
// the kokonada:* channels shared by every instance), else the in-process store and bus. Built on first use by the
// socket handlers or the routes; attached to setBus once; a server-side source-loss sweep runs on an unref'd
// timer. `useOfferEngine` lets a test inject an engine built on fakes.

const setBus = require('../set/setBus');
const features = require('../../config/features');
const { getRedis, createConnection } = require('../../config/redis');
const { getConsentState, isCurrentGrant, HEALTH_CONSENT_PURPOSE } = require('../privacy/consentState');
const { captureException } = require('../../config/sentry');
const { createMemoryStore, createRedisStore } = require('./offerStore');
const { createMemoryBus, createRedisBus } = require('./instanceBus');
const { createOfferEngine } = require('./offerEngine');
const { attachToSetBus } = require('./wiring');
const { restingBpmFor, restingBaselineFor } = require('./restingHr');
const momentPort = require('./momentPort');
const setPort = require('./setPort');
const { SOURCE_SWEEP_S } = require('./params');

let engine = null;
let store = null;
let wired = null;
let sweep = null;
let subscriber = null;
// 'memory' | 'redis' | 'custom': how `engine` was built. RA-212: an engine built in memory while REDIS_URL is set
// (the client was not connected yet) is built again on Redis at the first use after it is, so this instance shares
// the offers and the kokonada:* channels with the others instead of keeping its own for the life of the process.
let mode = null;

const hrOffersEnabled = () => features.hrOffersEnabled();

/** The id of the user's current health-consent grant, or null (no grant, withdrawn, or a stale version). */
async function currentGrantId(userId) {
  const { status, latest } = await getConsentState(userId, HEALTH_CONSENT_PURPOSE);
  return isCurrentGrant(status) && latest?._id ? String(latest._id) : null;
}

// Delivers to this instance's sockets of the user that declared wire >= 3. Lazy: sockets/index requires the
// handler files, which require this module.
async function deliverLocal(userId, event, payload) {
  const io = require('../../sockets/index').getIo();
  if (!io) return;
  const sockets = await io.local.in(`user:${userId}`).fetchSockets();
  for (const s of sockets) if ((s.data?.wire ?? 2) >= 3) s.emit(event, payload);
}

function buildPorts() {
  const redis = getRedis();
  if (!redis) return { store: createMemoryStore(), bus: createMemoryBus() };
  subscriber = createConnection({ enableOfflineQueue: true });
  subscriber.on('error', () => {});
  return { store: createRedisStore(redis), bus: createRedisBus({ pub: redis, sub: subscriber }) };
}

const reportCarry = (err) => captureException(err instanceof Error ? err : new Error('offer carry-over failed'), { scope: 'offers.carryOver' });

// RA-308: the sets that were playing on the in-process store go on on Redis (another instance's state of one wins), so
// they keep their offers. Only while the grant a set was built under is the user's current one, read again after the
// write: a withdrawal or an account erasure that ran meanwhile found nothing on Redis to scrub, so what was written goes.
async function carryPlayingSets(from, to) {
  for (const { st, ttlSec } of from.playing()) {
    const { userId, setId } = st;
    const granted = async () => !!st.planGrantId && (await currentGrantId(userId)) === st.planGrantId;
    try {
      if (!(await granted())) continue;
      const wrote = await to.update(userId, setId, (cur) => (cur ? { state: undefined, result: false } : { state: st, result: true }), { ttlSec });
      if (!wrote) continue;
      await to.setUserSet(userId, setId, ttlSec);
      if (await granted().catch(() => false)) continue;
      await to.update(userId, setId, () => ({ state: null, result: null }), { ttlSec });
      await to.clearUserSet(userId, setId);
    } catch (err) { reportCarry(err); }
  }
}

function getOfferEngine() {
  let before = null;
  if (engine && mode === 'memory' && process.env.REDIS_URL && getRedis()) {
    before = { store, drained: offerRuntimeIdle() };
    shutdownOfferRuntime();
  }
  if (engine) return engine;
  const ports = buildPorts();
  const { bus } = ports;
  const to = ports.store;
  store = to;
  mode = subscriber ? 'redis' : 'memory';
  engine = createOfferEngine({
    store,
    bus,
    momentRepo: momentPort,
    consent: { currentGrantId },
    restingBpm: (userId) => restingBpmFor(userId),
    restingBaseline: (userId) => restingBaselineFor(userId),
    flags: { hrOffersEnabled },
    deliverLocal,
    emitLineShift: (p) => setPort.applyHrShift(p), // RA-305: answers whether the set holds the change
  });
  const ready = before ? before.drained.then(() => carryPlayingSets(before.store, to)).catch(reportCarry) : undefined;
  wired = attachToSetBus(engine, setBus, { ready });
  // RA-316: the phone's own calls (an answer, a body match, a "shown", over HTTP or the socket) wait for the carry too,
  // as the setBus events do, so the first one after Redis came back does not read Redis before the playing set is there.
  if (ready) {
    for (const name of ['answer', 'matchBodyNow', 'shown']) {
      const call = engine[name];
      engine[name] = async (...args) => { await ready; return call(...args); };
    }
  }
  sweep = setInterval(() => {
    engine.sweepSourceLoss().catch((err) => captureException(err, { scope: 'offers.sweep' }));
  }, SOURCE_SWEEP_S * 1000);
  sweep.unref();
  return engine;
}

/** Resolves when every setBus event handed to the engine has been processed (tests, shutdown). */
function offerRuntimeIdle() {
  return wired ? wired.idle() : Promise.resolve();
}

/** The engine if this process built one, else null (never builds it). */
function peekOfferEngine() {
  return engine;
}

/** Test seam: run the handlers and routes on an engine built on fakes. */
function useOfferEngine(custom) {
  shutdownOfferRuntime();
  engine = custom;
  mode = 'custom';
}

function shutdownOfferRuntime() {
  if (sweep) clearInterval(sweep);
  if (wired) wired.detach();
  if (subscriber) subscriber.disconnect();
  engine = null; store = null; wired = null; sweep = null; subscriber = null; mode = null;
}

// RA-306: a withdrawal reaches the engine through getOfferEngine, so one still in memory after Redis came back is built
// again on Redis first, and the withdrawal is published and scrubbed there. It never builds one where there is none.
require('./consentChannel').bindEngine(() => (engine ? getOfferEngine() : null));

module.exports = { getOfferEngine, peekOfferEngine, offerRuntimeIdle, useOfferEngine, shutdownOfferRuntime, currentGrantId, hrOffersEnabled, deliverLocal };
