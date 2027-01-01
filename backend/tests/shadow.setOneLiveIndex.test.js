'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-5 + RA-9 (#379): the set doors find a user's pending and playing set by a per-user index, never by a SCAN of the
// whole keyspace; and the one-playing-set rule holds at set_playing, so a set_start that raced a set_playing can
// never make a second playing set. Over the stateful Redis fake (real glob SCAN, TTL, NX, the CAS script) and a
// real Mongo.

const mockRedis = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis.client, connectRedis: async () => {}, createConnection: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser, fakeRedis } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const Moment = require('../app/models/Moment');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_one_live'); });
afterAll(async () => stop());
beforeEach(() => { mockRedis.client = fakeRedis(); });

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
const startPayload = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });

test('set_start and set_playing issue no SCAN, with ten thousand other users\' set keys in Redis', async () => {
  const r = mockRedis.client;
  for (let i = 0; i < 10000; i += 1) {
    const other = `64b${String(i).padStart(21, '0')}`;
    await r.set(`set:live:${other}:64b0000000000000000000ff`, '{}', 'EX', 3600);
    await r.set(`set:pending:${other}:64b0000000000000000000fe`, '{}', 'EX', 900);
  }
  const { userId } = await makeUser();
  const scan = jest.spyOn(r, 'scan');
  const a = await engine.start({ userId, payload: startPayload(1), deps });
  expect(a.ok).toBe(true);
  const b = await engine.start({ userId, payload: startPayload(2), deps }); // replaces the pending a
  expect(b.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: b.setId } })).ok).toBe(true);
  expect(await engine.start({ userId, payload: startPayload(3), deps })).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  expect(scan).not.toHaveBeenCalled();
  // The replaced pending set is gone by its exact key.
  expect(r.__value(engine.keyOf.pending(userId, a.setId))).toBeNull();
});

test('set_start racing set_playing: the second set_playing is refused, one set plays', async () => {
  const { userId } = await makeUser();
  const a = await engine.start({ userId, payload: startPayload(1), deps });
  let playingA;
  // B passes its one-set check while A is still pending, then builds while A starts playing.
  const slowDeps = { ...deps, resolveProvider: async () => { await playingA; return 'spotify'; } };
  const startB = engine.start({ userId, payload: startPayload(2), deps: slowDeps });
  playingA = engine.playing({ userId, payload: { v: 3, setId: a.setId } });
  const [pa, b] = await Promise.all([playingA, startB]);
  expect(pa.ok).toBe(true);
  if (b.ok) {
    expect(await engine.playing({ userId, payload: { v: 3, setId: b.setId } })).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  } else {
    expect(b).toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  }
  expect(mockRedis.client.__keys().filter((k) => k.startsWith(`set:live:${userId}:`))).toEqual([engine.keyOf.live(userId, a.setId)]);
  expect(await Moment.countDocuments({ userId, status: 'playing' })).toBe(1);
});

test('once the playing set ends, the next set may play', async () => {
  const { userId } = await makeUser();
  const a = await engine.start({ userId, payload: startPayload(1), deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: a.setId } })).ok).toBe(true);
  expect((await engine.end({ userId, payload: { v: 3, setId: a.setId, reason: 'user_stopped' } })).ok).toBe(true);
  const b = await engine.start({ userId, payload: startPayload(2), deps });
  expect(b.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: b.setId } })).ok).toBe(true);
});

test('a playing set whose live state expired does not block the next set', async () => {
  const { userId } = await makeUser();
  const a = await engine.start({ userId, payload: startPayload(1), deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: a.setId } })).ok).toBe(true);
  await mockRedis.client.del(engine.keyOf.live(userId, a.setId)); // its TTL ran out
  const b = await engine.start({ userId, payload: startPayload(2), deps });
  expect(b.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: b.setId } })).ok).toBe(true);
});
