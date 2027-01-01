'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-855 (wire report W-2): the offer token the phone gets in the set_playing ack (S-03, H-46) opens H-20, H-21 and
// H-27 from the notification and the lock screen. requireToken binds an `offer` token to the account epoch, so the
// token must carry the session's `ep` (and its `did`, http.md § Tokens). An account that has bound a phone sits at
// epoch 1 or more: a token minted without `ep` reads as epoch 0 and is refused SESSION_REVOKED there.
// Real Mongo, the real set socket door and set engine, the real offer runtime (in-process ports) and the real offer
// routes; the token is the one the real ack hands out, never one made by hand. A recorder stands in for the sockets.
// What must still kill the token: a remote sign-out (the epoch moves), a new grant, the end of the set.

const mockSockets = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
    local: { in: (room) => ({ fetchSockets: async () => mockSockets.filter((s) => s.room === room) }) },
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const express = require('express');
const request = require('supertest');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const { verifyTyped } = require('../app/services/auth/typedTokens');
const registers = require('../app/sockets/handlers.d/set');
const biometric = require('../app/sockets/biometricHandler');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const { HR_TRIGGER } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const offerMounts = require('../app/routes/mounts.d/offers');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
for (const m of offerMounts) app.use(`/api${m.path}`, m.router);

let stop;
let gen;
beforeAll(async () => { stop = await startMongo('kokonada_offer_token_epoch'); });
afterAll(async () => { runtime.shutdownOfferRuntime(); await stop(); });
beforeEach(() => {
  live._resetMemory();
  mockSockets.length = 0;
  process.env.HR_OFFERS_ENABLED = 'true';
  gen = jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  runtime.shutdownOfferRuntime();
  runtime.getOfferEngine(); // the real runtime, attached to the set bus before the set plays
});
afterEach(() => { gen.mockRestore(); delete process.env.HR_OFFERS_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = (userId) => ConsentRecord.create({
  userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'],
});
const withdraw = (userId) => ConsentRecord.create({
  userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(),
});

// The socket door as sockets/index.js leaves it after the handshake: the access token's epoch and installation.
function connect(userId, { ep, did }) {
  const handlers = new Map();
  const socket = { id: `s-${Math.random()}`, data: { user: { _id: userId }, wire: 3, ep, did }, on: (e, f) => handlers.set(e, f), emit: () => {} };
  for (const register of registers) register(socket, Object.freeze({ io: null, resolveProvider: async () => 'spotify' }));
  return (event, payload) => new Promise((resolve) => handlers.get(event)(payload, resolve));
}

// A user who has bound a phone (epoch 1), under a current grant, with a set that plays and a shown offer.
async function playingWithOffer() {
  const { userId } = await makeUser();
  await User.updateOne({ _id: userId }, { $set: { authEpoch: 1 } });
  await grant(userId);
  await tick();
  const call = connect(userId, { ep: 1, did: 'phone-1' });
  const s = await call('set_start', { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'walking', lang: 'he' });
  expect(s).toMatchObject({ ok: true });
  const ack = await call('set_playing', { v: 3, setId: s.setId, startedAt: new Date().toISOString() });
  expect(ack).toMatchObject({ ok: true, momentId: s.setId });
  expect(typeof ack.offerToken).toBe('string');

  const phone = { room: `user:${userId}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push({ e, p }); } };
  mockSockets.push(phone);
  setBus.emit(setBus.EVENTS.SET_PLAYBACK, { userId, setId: s.setId, state: 'playing', at: new Date().toISOString() });
  let t = Date.now() - 20_000;
  const feed = (bpm, n) => {
    for (let i = 0; i < n; i += 1) {
      setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm, sampleAt: new Date(t += 1000).toISOString(), settled: true });
    }
  };
  feed(70, HR_TRIGGER.minSamples);
  feed(70 + HR_TRIGGER.k + 10, 3);
  await runtime.offerRuntimeIdle();
  const cand = phone.got.find((g) => g.e === 'offer_candidate');
  expect(cand).toBeDefined();
  return { userId, setId: s.setId, call, token: ack.offerToken, offerId: cand.p.offerId };
}

const answerUrl = (setId, offerId) => `/api/sets/${setId}/offers/${offerId}/answer`;
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

test('the token from the real set_playing ack carries the session\'s epoch and installation; H-20 and H-21 answer 200', async () => {
  const p = await playingWithOffer();
  const { claims } = verifyTyped(p.token, ['offer']);
  expect(claims).toMatchObject({ userId: p.userId, sid: p.setId, ep: 1, did: 'phone-1' });
  expect(typeof claims.jti).toBe('string');

  const shown = await request(app).post(`/api/sets/${p.setId}/offers/${p.offerId}/shown`).set(bearer(p.token)).send({ surface: 'lock' });
  expect([shown.status, shown.body]).toEqual([200, { counted: true, isLast: expect.any(Boolean), duplicate: false }]);
  const r = await request(app).post(answerUrl(p.setId, p.offerId)).set(bearer(p.token)).send({ accept: true, surface: 'lock', idemKey: 'k1' });
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ accept: true, duplicate: false });

  // A repeat of set_playing re-mints the token (SEC-379-9): it carries the same claims.
  const again = await p.call('set_playing', { v: 3, setId: p.setId, startedAt: new Date().toISOString() });
  expect(again).toMatchObject({ ok: true, duplicate: true });
  expect(verifyTyped(again.offerToken, ['offer']).claims).toMatchObject({ ep: 1, did: 'phone-1', sid: p.setId });
});

test('a remote sign-out (the epoch moves) kills the token: 401 SESSION_REVOKED', async () => {
  const p = await playingWithOffer();
  await User.updateOne({ _id: p.userId }, { $inc: { authEpoch: 1 } }); // what bumpEpoch does first
  const r = await request(app).post(answerUrl(p.setId, p.offerId)).set(bearer(p.token)).send({ accept: true, surface: 'lock', idemKey: 'k1' });
  expect([r.status, r.body]).toEqual([401, { code: 'SESSION_REVOKED' }]);
});

test('a new grant kills what the token opens: CONSENT_WITHDRAWN; a repeat of set_playing gets no token', async () => {
  const p = await playingWithOffer();
  await tick();
  await withdraw(p.userId);
  await tick();
  await grant(p.userId);
  const r = await request(app).post(answerUrl(p.setId, p.offerId)).set(bearer(p.token)).send({ accept: true, surface: 'lock', idemKey: 'k1' });
  expect([r.status, r.body]).toEqual([409, { code: 'CONSENT_WITHDRAWN' }]);
  const again = await p.call('set_playing', { v: 3, setId: p.setId, startedAt: new Date().toISOString() });
  expect(again).toMatchObject({ ok: true, duplicate: true, offerToken: null, offerTokenExp: null });
});

test('the end of the set kills what the token opens: SET_NOT_PLAYING', async () => {
  const p = await playingWithOffer();
  expect(await p.call('set_end', { v: 3, setId: p.setId, reason: 'user_stopped' })).toMatchObject({ ok: true });
  await runtime.offerRuntimeIdle();
  const r = await request(app).post(answerUrl(p.setId, p.offerId)).set(bearer(p.token)).send({ accept: true, surface: 'lock', idemKey: 'k1' });
  expect([r.status, r.body]).toEqual([409, { code: 'SET_NOT_PLAYING' }]);
});

// BE-845: a plain sign-out of the phone (H-53, Device.signedOutAt) moves no epoch; the token names that phone (`did`), so the
// doors refuse it from then on. Another phone signed out does not touch it.
test('a sign-out of the phone the token names kills it: 401 SESSION_REVOKED; another phone\'s does not', async () => {
  const Device = require('../app/models/Device');
  const devices = require('../app/services/auth/devices');
  const p = await playingWithOffer();
  const at = new Date();
  await Device.create({ userId: p.userId, installationId: 'phone-1', publicKey: 'k1', firstSeenAt: at, activeSince: at });
  await Device.create({ userId: p.userId, installationId: 'phone-2', publicKey: 'k2', firstSeenAt: at, activeSince: at });
  await devices.markSignedOut(p.userId, 'phone-2');
  const shown = await request(app).post(`/api/sets/${p.setId}/offers/${p.offerId}/shown`).set(bearer(p.token)).send({ surface: 'lock' });
  expect(shown.status).toBe(200);
  await devices.markSignedOut(p.userId, 'phone-1');
  const r = await request(app).post(answerUrl(p.setId, p.offerId)).set(bearer(p.token)).send({ accept: true, surface: 'lock', idemKey: 'k1' });
  expect([r.status, r.body]).toEqual([401, { code: 'SESSION_REVOKED' }]);
  const m = await request(app).post(`/api/sets/${p.setId}/body-match`).set(bearer(p.token)).send({ surface: 'lock', idemKey: 'm1' });
  expect([m.status, m.body]).toEqual([401, { code: 'SESSION_REVOKED' }]);
});
