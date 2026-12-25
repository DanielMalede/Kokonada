'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-17 (#379 round 2): two pending sets (two phones) whose set_playing calls race. The live claim is held from the
// moment set_playing takes it, not only once the live key is written, so exactly one plays; a refusal after the
// claim releases it.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const momentRepo = require('../app/repositories/momentRepo');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_claim_race'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
const startPayload = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });

async function twoPending(userId) {
  const a = await engine.start({ userId, payload: startPayload(1), deps });
  expect(a.ok).toBe(true);
  const bId = '64b0000000000000000000b2';
  await live.set(engine.keyOf.pending(userId, bId), await live.get(engine.keyOf.pending(userId, a.setId)), 900);
  return { aId: a.setId, bId };
}

test('set_playing of two pending sets at once: exactly one plays', async () => {
  const { userId } = await makeUser();
  const { aId, bId } = await twoPending(userId);
  const acks = await Promise.all([
    engine.playing({ userId, payload: { v: 3, setId: aId } }),
    engine.playing({ userId, payload: { v: 3, setId: bId } }),
  ]);
  expect(acks.filter((x) => x.ok)).toHaveLength(1);
  expect(acks.filter((x) => !x.ok)).toEqual([{ ok: false, code: 'SET_ALREADY_PLAYING' }]);
  expect(await Moment.countDocuments({ userId, status: 'playing' })).toBe(1);
  expect((await live.keys(`set:live:${userId}:`))).toHaveLength(1);
});

test('a set_playing that fails after it took the claim releases it: the other set may play', async () => {
  const { userId } = await makeUser();
  const { aId, bId } = await twoPending(userId);
  const spy = jest.spyOn(momentRepo, 'createSetMoment').mockRejectedValueOnce(Object.assign(new Error('blip'), { name: 'MongoNetworkError' }));
  try {
    await expect(engine.playing({ userId, payload: { v: 3, setId: aId } })).rejects.toThrow('blip');
  } finally {
    spy.mockRestore();
  }
  await live.del(engine.keyOf.pending(userId, aId)); // A's phone gave up
  expect(await engine.playing({ userId, payload: { v: 3, setId: bId } })).toMatchObject({ ok: true, momentId: bId });
});
