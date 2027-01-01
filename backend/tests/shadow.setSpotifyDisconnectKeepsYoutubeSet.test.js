'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-18 (#379 round 2, SEC-379-R3-7): a Spotify disconnect ends only a set that plays on Spotify. A YouTube set
// plays on: no set_ended, its Moment still playing, its live state kept. Over the stateful Redis fake and a real Mongo.

const mockRedis = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis.client, connectRedis: async () => {}, createConnection: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
const mockIo = { sockets: [] };
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: (room) => ({
      fetchSockets: async () => mockIo.sockets.filter((s) => s.room === room),
      disconnectSockets: () => {},
    }),
  }),
}));

const { startMongo, makeUser, fakeRedis } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const setBus = require('../app/services/set/setBus');
const Moment = require('../app/models/Moment');
const { purgeSpotifyData } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_spotify_disconnect_youtube'); });
afterAll(async () => stop());
beforeEach(() => { mockRedis.client = fakeRedis(); mockIo.sockets = []; });

const deps = { resolveProvider: async () => 'youtube', rng: () => 0.99 };

test('a Spotify disconnect leaves a YouTube set playing and tells nobody', async () => {
  const { userId } = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  const v3 = { room: `user:${userId}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push([e, p]); } };
  mockIo.sockets = [v3];
  const ended = [];
  const onEnd = (e) => ended.push(e);
  setBus.on(setBus.EVENTS.SET_ENDED, onEnd);
  try {
    await purgeSpotifyData(userId);
  } finally {
    setBus.off(setBus.EVENTS.SET_ENDED, onEnd);
  }
  expect(ended).toEqual([]);
  expect(v3.got).toEqual([]);
  expect((await Moment.findById(s.setId)).status).toBe('playing');
  expect(mockRedis.client.__value(engine.keyOf.live(userId, s.setId))).not.toBeNull();
});

// RA-29 (#379 resilience round 3): a mutation guard for dropPendingSet's provider filter (setEngine.js:575).
test('a Spotify disconnect leaves a pending YouTube set, which then plays', async () => {
  const { userId } = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 2, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  await purgeSpotifyData(userId);
  expect(mockRedis.client.__value(engine.keyOf.pending(userId, s.setId))).not.toBeNull();
  expect(await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).toMatchObject({ ok: true, momentId: s.setId });
});
