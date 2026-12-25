'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// DEC-214 / S-16: a withdrawal from ANOTHER phone (here: the old phone's outbox, with its erase token, over HTTP)
// reaches the playing phone's socket at once: consent_withdrawn, the shown offer withdrawn (reason consent), the
// live sample gone, and a later lock-screen answer refused with CONSENT_WITHDRAWN. Real Mongo, the real consent
// router, the real offer runtime (in-process ports), a recorder standing in for this instance's sockets.
// BE-855: the set is a real one (the real set engine) and the lock-screen token is the one its set_playing ack hands
// out, under an account at epoch 1 (it has bound a phone), never a token made by hand at epoch 0.

const mockSockets = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: () => ({ fetchSockets: async () => [] }),
    local: { in: (room) => ({ fetchSockets: async () => mockSockets.filter((s) => s.room === room) }) },
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../app/models/User');
const { signTyped } = require('../app/services/auth/typedTokens');
const Device = require('../app/models/Device');
const { mintEraseToken } = require('../app/services/auth/devices');
const setBus = require('../app/services/set/setBus');
const setEngine = require('../app/services/set/setEngine');
const { HR_TRIGGER } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const consentRouter = require('../app/routes/consent');
const offerMounts = require('../app/routes/mounts.d/offers');
const { HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consentState');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
app.use('/api/consent', consentRouter);
for (const m of offerMounts) app.use(`/api${m.path}`, m.router);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_other_phone' });
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); process.env.HR_OFFERS_ENABLED = 'true'; });
afterEach(() => { infoSpy.mockRestore(); delete process.env.HR_OFFERS_ENABLED; });

test('the old phone withdraws; the playing phone hears it and its offer is closed', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: `p-${Date.now()}`, email: 'p@example.test', authEpoch: 1 });
  const uid = String(user._id);
  const access = { Authorization: `Bearer ${signTyped('access', { userId: uid, ep: 1, did: 'this-phone' }, 3600)}` };
  const grant = await request(app).post('/api/consent').set(access).send({ purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate', 'resting_heart_rate'], clientVersion: CURRENT_CONSENT_VERSION }); // the live phone's body (SEC-BP-2)
  const { grantId } = grant.body;

  const phone = { room: `user:${uid}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push({ e, p }); } };
  mockSockets.push(phone);
  const engine = runtime.getOfferEngine();
  const wiredIdle = () => runtime.offerRuntimeIdle();

  // The real set: set_start, then set_playing from this phone's session; its ack holds the lock-screen token.
  const s = await setEngine.start({ userId: uid, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'walking', lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  const ack = await setEngine.playing({ userId: uid, payload: { v: 3, setId: s.setId }, session: { ep: 1, did: 'this-phone' } });
  expect(typeof ack.offerToken).toBe('string');
  const setId = ack.momentId;
  setBus.emit(setBus.EVENTS.SET_PLAYBACK, { userId: uid, setId, state: 'playing', at: new Date().toISOString() });
  let t = Date.now() - 20_000;
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) {
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: uid, socketId: 's', source: 'ble_strap', bpm: 70, sampleAt: new Date(t += 1000).toISOString(), settled: true });
  }
  for (let i = 0; i < 3; i += 1) {
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: uid, socketId: 's', source: 'ble_strap', bpm: 70 + HR_TRIGGER.k + 10, sampleAt: new Date(t += 1000).toISOString(), settled: true });
  }
  await wiredIdle();
  const cand = phone.got.find((g) => g.e === 'offer_candidate');
  expect(cand).toBeDefined();
  expect((await engine.shown({ userId: uid, setId, offerId: cand.p.offerId, surface: 'card' })).counted).toBe(true);

  // The other (old) phone's outbox sends the withdrawal with its erase token.
  // Track 6 (H-45): the old phone is a registered device and its erase token is its current one, minted as the server does.
  await Device.create({ userId: user._id, installationId: 'old-phone', publicKey: 'test-key', firstSeenAt: new Date(), activeSince: new Date() });
  const erase = { Authorization: `Bearer ${(await mintEraseToken(user._id, 'old-phone')).eraseToken}` };
  const w = await request(app).post('/api/consent/withdraw').set(erase).set('Idempotency-Key', 'k1')
    .send({ purpose: HEALTH_CONSENT_PURPOSE, grantId, clientAt: new Date().toISOString(), deviceId: 'old-phone' });
  expect(w.status).toBe(200);
  expect(w.body).toMatchObject({ status: 'withdrawn', grantId, erasure: 'done', newerGrantKept: false });

  expect(phone.got.filter((g) => g.e === 'consent_withdrawn').map((g) => g.p.grantId)).toEqual([grantId]);
  expect(phone.got.filter((g) => g.e === 'offer_withdrawn').map((g) => g.p.reason)).toEqual(['consent']);
  expect(engine.heldVitals(uid)).toBe(false);

  const offerTok = { Authorization: `Bearer ${ack.offerToken}` };
  const late = await request(app).post(`/api/sets/${setId}/offers/${cand.p.offerId}/answer`).set(offerTok)
    .send({ accept: true, surface: 'lock', idemKey: 'late' });
  expect([late.status, late.body]).toEqual([409, { code: 'CONSENT_WITHDRAWN' }]);
});
