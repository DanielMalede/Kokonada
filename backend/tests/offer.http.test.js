'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// H-20, H-21, H-22 and the H-27 addendum (body match), through the real mounts.d/offers.js routers, the real
// requireToken on real Mongo users, and a real engine on in-process ports. An `offer` token opens only its own
// set (claim sid); the notification and lock surfaces report "shown" over HTTP only; the card never does.
// BE-855: the set is a real one (the real set engine, a real grant row) and the offer token is the one its set_playing
// ack hands out, under an account at epoch 1 (it has bound a phone), never a token made by hand at epoch 0.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const setEngine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');
const { signTyped } = require('../app/services/auth/typedTokens');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const runtime = require('../app/services/offers');
const mounts = require('../app/routes/mounts.d/offers');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
for (const m of mounts) app.use(`/api${m.path}`, m.router);

let mem;
let user;
let other;
let clock;
let engine;
let got;
let SET; // the real set's id
let setToken; // the offer token from its real set_playing ack

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_offer_http' });
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await mongoose.disconnect(); await mem.stop(); });

beforeEach(async () => {
  await User.deleteMany({});
  live._resetMemory();
  user = await User.create({ ssoProvider: 'google', ssoId: `a-${Date.now()}`, email: 'a@example.test', authEpoch: 1 });
  other = await User.create({ ssoProvider: 'google', ssoId: `b-${Date.now()}`, email: 'b@example.test', authEpoch: 1 });
  clock = Date.parse('2026-12-17T10:00:00.000Z');
  got = [];
  process.env.HR_OFFERS_ENABLED = 'true';
  engine = createOfferEngine({
    store: createMemoryStore({ now: () => clock }),
    bus: createMemoryBus(),
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => process.env.HR_OFFERS_ENABLED === 'true' },
    deliverLocal: async (userId, event, payload) => got.push({ event, payload }),
    emitLineShift: () => {},
    now: () => clock,
    newId: () => 'o1',
  });
  runtime.useOfferEngine(engine);
  const uid = String(user._id);
  await ConsentRecord.create({ userId: uid, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  await new Promise((r) => setTimeout(r, 5));
  const s = await setEngine.start({ userId: uid, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'walking', lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  const ack = await setEngine.playing({ userId: uid, payload: { v: 3, setId: s.setId }, session: { ep: 1, did: 'phone-a' } });
  expect(typeof ack.offerToken).toBe('string');
  SET = ack.momentId;
  setToken = ack.offerToken;
  await engine.onSetPlaying({ userId: uid, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await engine.onPlayback({ userId: uid, setId: SET, state: 'playing' });
});
afterEach(() => { delete process.env.HR_OFFERS_ENABLED; });

// The real token for the real set; a token for another set (the scope test) is minted with the account's epoch.
const offerToken = (u, sid) => (u === user && sid === SET ? setToken : signTyped('offer', { userId: String(u._id), ep: u.authEpoch, did: 'phone-a', sid }, 3600));
const accessToken = (u) => signTyped('access', { userId: String(u._id), ep: u.authEpoch }, 3600);
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

async function candidate() {
  const feed = async (bpm, n) => {
    for (let i = 0; i < n; i += 1) {
      clock += 1000;
      await engine.onHrSample({ userId: String(user._id), source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true });
    }
  };
  await feed(70, HR_TRIGGER.minSamples);
  await feed(70 + HR_TRIGGER.k + 10, 3);
  return got.find((g) => g.event === 'offer_candidate').payload;
}

describe('H-20 shown', () => {
  test('the lock screen reports shown with the set\'s offer token: counted once', async () => {
    const c = await candidate();
    const url = `/api/sets/${SET}/offers/${c.offerId}/shown`;
    const r1 = await request(app).post(url).set(bearer(offerToken(user, SET))).send({ surface: 'lock' });
    expect(r1.status).toBe(200);
    expect(r1.body).toEqual({ counted: true, isLast: false, duplicate: false });
    const r2 = await request(app).post(url).set(bearer(accessToken(user))).send({ surface: 'notif' });
    expect(r2.body).toEqual({ counted: true, isLast: false, duplicate: true });
  });

  test('the card never reports over HTTP', async () => {
    const c = await candidate();
    const r = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/shown`).set(bearer(accessToken(user))).send({ surface: 'card' });
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ code: 'BAD_REQUEST' });
  });

  test('an offer token for another set is refused; no token is refused', async () => {
    const c = await candidate();
    const url = `/api/sets/${SET}/offers/${c.offerId}/shown`;
    const r = await request(app).post(url).set(bearer(offerToken(user, 'set-b'))).send({ surface: 'lock' });
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect((await request(app).post(url).send({ surface: 'lock' })).status).toBe(401);
  });

  test('another user\'s set reads as not found; an unknown offer is 404, an expired one 410', async () => {
    const c = await candidate();
    const r = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/shown`).set(bearer(accessToken(other))).send({ surface: 'lock' });
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ code: 'SET_NOT_FOUND' });
    const u = await request(app).post(`/api/sets/${SET}/offers/nope/shown`).set(bearer(accessToken(user))).send({ surface: 'lock' });
    expect([u.status, u.body]).toEqual([404, { code: 'OFFER_UNKNOWN' }]);
    await engine.onBoundary({ userId: String(user._id), setId: SET, toIndex: 1 });
    const e = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/shown`).set(bearer(accessToken(user))).send({ surface: 'lock' });
    expect([e.status, e.body]).toEqual([410, { code: 'OFFER_EXPIRED' }]);
  });
});

describe('BE-855: the offer token and the account epoch', () => {
  test('a token without the epoch (the shape minted before BE-855) is refused SESSION_REVOKED; the real one is not', async () => {
    const c = await candidate();
    const url = `/api/sets/${SET}/offers/${c.offerId}/shown`;
    const old = signTyped('offer', { userId: String(user._id), sid: SET }, 3600);
    const r = await request(app).post(url).set(bearer(old)).send({ surface: 'lock' });
    expect([r.status, r.body]).toEqual([401, { code: 'SESSION_REVOKED' }]);
    expect((await request(app).post(url).set(bearer(setToken)).send({ surface: 'lock' })).status).toBe(200);
  });
});

describe('H-21 answer', () => {
  test('the lock-screen answer with the offer token: first wins; the user\'s sockets hear S-13', async () => {
    const c = await candidate();
    const url = `/api/sets/${SET}/offers/${c.offerId}/answer`;
    const r1 = await request(app).post(url).set(bearer(offerToken(user, SET))).send({ accept: true, surface: 'lock', idemKey: 'k1' });
    expect([r1.status, r1.body]).toEqual([200, { accept: true, appliesFrom: 'next', duplicate: false }]);
    const r2 = await request(app).post(url).set(bearer(accessToken(user))).send({ accept: false, surface: 'card', idemKey: 'k2' });
    expect(r2.body).toEqual({ accept: true, appliesFrom: 'next', duplicate: true });
    expect(got.filter((g) => g.event === 'offer_answered')).toHaveLength(1);
  });

  test('a malformed body is 400', async () => {
    const c = await candidate();
    const r = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/answer`).set(bearer(accessToken(user))).send({ accept: 'yes', surface: 'lock' });
    expect([r.status, r.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
  });

  test('after a withdrawal: 409 CONSENT_WITHDRAWN', async () => {
    const c = await candidate();
    engine = null;
    const withdrawn = createOfferEngine({
      store: createMemoryStore({ now: () => clock }),
      bus: createMemoryBus(),
      momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
      consent: { async currentGrantId() { return null; } },
      restingBpm: async () => 60,
      flags: { hrOffersEnabled: () => true },
      deliverLocal: async () => {},
      emitLineShift: () => {},
      now: () => clock,
    });
    await withdrawn.onSetPlaying({ userId: String(user._id), setId: SET, plan: { consentGrantId: 'g1' } });
    runtime.useOfferEngine(withdrawn);
    const r = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/answer`).set(bearer(offerToken(user, SET))).send({ accept: true, surface: 'lock', idemKey: 'k' });
    expect([r.status, r.body]).toEqual([409, { code: 'CONSENT_WITHDRAWN' }]);
  });
});

describe('H-22 features', () => {
  test('reports the flag, default off; needs an access token (an offer token is refused)', async () => {
    delete process.env.HR_OFFERS_ENABLED;
    const off = await request(app).get('/api/features').set(bearer(accessToken(user)));
    expect([off.status, off.body]).toEqual([200, { hrOffers: false }]);
    process.env.HR_OFFERS_ENABLED = 'true';
    expect((await request(app).get('/api/features').set(bearer(accessToken(user)))).body).toEqual({ hrOffers: true });
    expect((await request(app).get('/api/features').set(bearer(offerToken(user, SET)))).status).toBe(403);
  });
});

describe('H-27 body match (addendum)', () => {
  test('a lock-screen tap moves the set by the body now; flag off → 404 FEATURE_OFF', async () => {
    await candidate(); // a live strap sample now exists (83 bpm → steady)
    clock += 500;
    await engine.onHrSample({ userId: String(user._id), source: 'ble_strap', bpm: 115, sampleAt: new Date(clock).toISOString(), settled: true });
    const url = `/api/sets/${SET}/body-match`;
    const r = await request(app).post(url).set(bearer(offerToken(user, SET))).send({ surface: 'lock', idemKey: 'm1' });
    expect([r.status, r.body]).toEqual([200, { applied: true, dir: 'livelier', bodyState: 'active', appliesFrom: 'next', duplicate: false }]);
    delete process.env.HR_OFFERS_ENABLED;
    const off = await request(app).post(url).set(bearer(offerToken(user, SET))).send({ surface: 'lock', idemKey: 'm2' });
    expect([off.status, off.body]).toEqual([404, { code: 'FEATURE_OFF' }]);
  });

  test('no live source → 409 NO_LIVE_SOURCE', async () => {
    const r = await request(app).post(`/api/sets/${SET}/body-match`).set(bearer(accessToken(user))).send({ surface: 'notif', idemKey: 'm' });
    expect([r.status, r.body]).toEqual([409, { code: 'NO_LIVE_SOURCE' }]);
  });
});

// Round 2 (security-auditor at b09ab81), SEC-380-7: with the flag off every offer door answers FEATURE_OFF, even
// for an offer issued while it was on.
describe('flag off: H-20, H-21 and H-27 answer FEATURE_OFF', () => {
  test('each door, with an offer token and with an access token', async () => {
    const c = await candidate();
    delete process.env.HR_OFFERS_ENABLED;
    for (const auth of [bearer(offerToken(user, SET)), bearer(accessToken(user))]) {
      const shown = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/shown`).set(auth).send({ surface: 'lock' });
      const answer = await request(app).post(`/api/sets/${SET}/offers/${c.offerId}/answer`).set(auth).send({ accept: true, surface: 'lock', idemKey: 'k' });
      const match = await request(app).post(`/api/sets/${SET}/body-match`).set(auth).send({ surface: 'lock', idemKey: 'm' });
      for (const r of [shown, answer, match]) expect([r.status, r.body]).toEqual([404, { code: 'FEATURE_OFF' }]);
    }
  });
});

// RA-14 (resilience audit of #380 at 2720e83): the socket doors refuse a setId that is not an id (a string of 1 to
// 64 characters); the HTTP doors passed any path segment to the engine and so into a store key.
describe('RA-14: a setId that is not an id is a 400 on every offer door', () => {
  const longId = 'x'.repeat(65);
  test.each([
    ['shown', (id) => `/api/sets/${id}/offers/o1/shown`, { surface: 'lock' }],
    ['answer', (id) => `/api/sets/${id}/offers/o1/answer`, { accept: true, surface: 'lock', idemKey: 'k1' }],
    ['body-match', (id) => `/api/sets/${id}/body-match`, { surface: 'lock', idemKey: 'k1' }],
  ])('%s refuses a 65-character setId with 400 BAD_REQUEST and never reaches the engine', async (_n, url, body) => {
    const spy = jest.spyOn(engine, 'shown');
    const spy2 = jest.spyOn(engine, 'answer');
    const spy3 = jest.spyOn(engine, 'matchBodyNow');
    const r = await request(app).post(url(longId)).set(bearer(accessToken(user))).send(body);
    expect([r.status, r.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
    expect(spy).not.toHaveBeenCalled();
    expect(spy2).not.toHaveBeenCalled();
    expect(spy3).not.toHaveBeenCalled();
  });

  test('a 64-character setId is still an id: it reaches the engine and reads as not found', async () => {
    const r = await request(app).post(`/api/sets/${'x'.repeat(64)}/body-match`).set(bearer(accessToken(user))).send({ surface: 'lock', idemKey: 'k1' });
    expect([r.status, r.body]).toEqual([404, { code: 'SET_NOT_FOUND' }]);
  });
});
