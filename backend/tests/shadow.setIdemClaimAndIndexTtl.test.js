'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-24 (#379 round 2):
// - a first delivery that acted but could not store its record drops its claim, so a repeat is not left answering
//   SERVER_ERROR for the claim's whole TTL, and the error reaches the caller;
// - the user's set index lives as long as the live set it names: a set kept alive by set_playback past the index's
//   own TTL still blocks a second set.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const live = require('../app/services/set/liveStore');
const idemClaim = require('../app/services/set/idemClaim');
const engine = require('../app/services/set/setEngine');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_idem_claim_ttl'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());
afterEach(() => jest.restoreAllMocks());

test('a record that cannot be stored drops the claim and the error reaches the caller', async () => {
  const key = 'idem:64b0000000000000000000c1:steer_set:x:1';
  const realSet = live.set;
  jest.spyOn(live, 'set').mockImplementationOnce(async () => { throw Object.assign(new Error('store down'), { name: 'ReplyError' }); });
  let acted = 0;
  await expect(idemClaim.once(key, 60, async () => { acted += 1; return { ok: true }; })).rejects.toThrow('store down');
  expect(await live.get(key)).toBeNull(); // no claim left behind
  live.set.mockImplementation(realSet);
  const again = await idemClaim.once(key, 60, async () => { acted += 1; return { ok: true }; });
  expect(again.first).toBe(true);
  expect(acted).toBe(2);
});

test('a set kept alive by set_playback past a day still blocks a second set', async () => {
  const { userId } = await makeUser();
  const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
  const a = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: a.setId } })).ok).toBe(true);
  let now = Date.now();
  const realNow = Date.now.bind(Date);
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  try {
    for (let h = 0; h < 26; h += 1) {
      now += 3600 * 1000;
      expect((await engine.playback({ userId, payload: { v: 3, setId: a.setId, state: 'playing' } })).ok).toBe(true);
    }
    expect(await engine.start({ userId, payload: { v: 3, reqId: 2, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps }))
      .toEqual({ ok: false, code: 'SET_ALREADY_PLAYING' });
  } finally {
    Date.now = realNow;
  }
});
