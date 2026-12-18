'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-1 (#379): a Spotify disconnect purges the Spotify-derived Redis state but never the set's own keys by name.
// A set that plays on Spotify cannot go on once Spotify is unlinked, so the disconnect ends it through the engine's
// server-end path: the Moment is ended, set_ended reaches the user's v3 sockets, setBus says so, and the live key
// goes because the set ended, not because a purge swept it. Over the stateful Redis fake and a real Mongo.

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
const MomentTracks = require('../app/models/MomentTracks');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_spotify_disconnect_set'); });
afterAll(async () => stop());
beforeEach(() => { mockRedis.client = fakeRedis(); mockIo.sockets = []; });

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };

test('a Spotify disconnect ends the playing set through the engine and tells the user\'s v3 sockets', async () => {
  const { userId } = await makeUser();
  const other = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  const o = await engine.start({ userId: other.userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId: other.userId, payload: { v: 3, setId: o.setId } })).ok).toBe(true);

  const v3 = { room: `user:${userId}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push([e, p]); } };
  const v2 = { room: `user:${userId}`, data: { wire: 2 }, got: [], emit(e, p) { this.got.push([e, p]); } };
  mockIo.sockets = [v3, v2];
  const ended = [];
  const onEnd = (e) => ended.push(e);
  setBus.on(setBus.EVENTS.SET_ENDED, onEnd);
  try {
    await purgeSpotifyData(userId);
  } finally {
    setBus.off(setBus.EVENTS.SET_ENDED, onEnd);
  }

  expect(ended).toEqual([{ userId, setId: s.setId, reason: 'session_revoked' }]);
  expect(v3.got).toEqual([['set_ended', { v: 3, setId: s.setId, reason: 'session_revoked' }]]);
  expect(v2.got).toEqual([]);
  expect((await Moment.findById(s.setId)).status).toBe('ended');
  expect(mockRedis.client.__value(engine.keyOf.live(userId, s.setId))).toBeNull();
  // The other user's set plays on.
  expect(mockRedis.client.__value(engine.keyOf.live(other.userId, o.setId))).not.toBeNull();
  expect((await Moment.findById(o.setId)).status).toBe('playing');
});

// SEC-379-R3-1 (#379 round 2): the pending set of a Spotify build holds Spotify track ids, titles and artists. A
// disconnect drops it, so a set_playing after the erasure reported complete writes no MomentTracks.
test('a Spotify disconnect drops the pending Spotify set; a later set_playing writes no tracks', async () => {
  const { userId } = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 2, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  await engine.recordBuilt(userId, s.setId, [{ id: 'spotify:track:t1', title: 'T', artist: 'A', durMs: 1000 }]);
  expect(mockRedis.client.__value(engine.keyOf.pending(userId, s.setId))).not.toBeNull();
  await purgeSpotifyData(userId);
  expect(mockRedis.client.__value(engine.keyOf.pending(userId, s.setId))).toBeNull();
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(false);
  expect(await MomentTracks.countDocuments({ userId })).toBe(0);
});
