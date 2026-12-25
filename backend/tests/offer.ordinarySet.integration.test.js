'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-872 (rehearsal R-1): the phone sends set_playback only after a pause, an outside stop or a reconnect, so a set that simply
// plays must be able to get an offer without one. The set starts here with what the phone sends and nothing else. Real Mongo,
// the real set socket door, set engine and offer runtime; a recorder stands in for the sockets.

const mockSockets = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: () => ({ fetchSockets: async () => [], disconnectSockets: () => {} }),
    local: { in: (room) => ({ fetchSockets: async () => mockSockets.filter((s) => s.room === room) }) },
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const ConsentRecord = require('../app/models/ConsentRecord');
const registers = require('../app/sockets/handlers.d/set');
const biometric = require('../app/sockets/biometricHandler');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const { HR_TRIGGER } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_offer_ordinary_set'); });
afterAll(async () => { runtime.shutdownOfferRuntime(); await stop(); });
beforeEach(() => {
  live._resetMemory();
  mockSockets.length = 0;
  process.env.HR_OFFERS_ENABLED = 'true';
  jest.spyOn(biometric, 'startSetGeneration').mockImplementation(async () => {});
  runtime.shutdownOfferRuntime();
  runtime.getOfferEngine(); // attached to the set bus before the set plays
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_OFFERS_ENABLED; });

async function ordinarySet() {
  const { userId } = await makeUser();
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  await new Promise((r) => setTimeout(r, 5));
  const handlers = new Map();
  const socket = { id: 's', data: { user: { _id: userId }, wire: 3, ep: 0, did: 'phone-1' }, on: (e, f) => handlers.set(e, f), emit: () => {} };
  for (const register of registers) register(socket, Object.freeze({ io: null, resolveProvider: async () => 'spotify' }));
  const call = (event, payload) => new Promise((resolve) => { handlers.get(event)(payload, resolve); });
  const s = await call('set_start', { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: 'walking', lang: 'he' });
  expect(await call('set_playing', { v: 3, setId: s.setId, startedAt: new Date().toISOString() })).toMatchObject({ ok: true });
  const phone = { room: `user:${userId}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push([e, p]); } };
  mockSockets.push(phone);
  const heartRises = async () => {
    let t = Date.now() - 20_000;
    const feed = (bpm, n) => {
      for (let i = 0; i < n; i += 1) setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm, sampleAt: new Date(t += 1000).toISOString(), settled: true });
    };
    feed(70, HR_TRIGGER.minSamples);
    feed(70 + HR_TRIGGER.k + 10, 3);
    await runtime.offerRuntimeIdle();
    return phone.got.filter(([e]) => e === 'offer_candidate').map(([, p]) => p);
  };
  const pause = async () => { handlers.get('set_playback')({ v: 3, setId: s.setId, state: 'paused', at: new Date().toISOString() }); await new Promise((r) => setTimeout(r, 30)); await runtime.offerRuntimeIdle(); };
  return { setId: s.setId, heartRises, pause };
}

test('a set that simply plays gets its offer, with no set_playback from the phone', async () => {
  const w = await ordinarySet();
  expect(await w.heartRises()).toEqual([expect.objectContaining({ v: 3, setId: w.setId, offerId: expect.any(String) })]);
});

test('a set the phone paused gets none', async () => {
  const w = await ordinarySet();
  await w.pause();
  expect(await w.heartRises()).toEqual([]);
});

test('with the flag off (the default) it gets none', async () => {
  delete process.env.HR_OFFERS_ENABLED;
  const w = await ordinarySet();
  expect(await w.heartRises()).toEqual([]);
});
