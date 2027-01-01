'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const ledger = require('../app/services/learning/ledger');
const LearningRow = require('../app/models/LearningRow');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_bounds'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify' };
async function playingSet(userId, reqId) {
  const s = await engine.start({ userId, payload: { v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  return s.setId;
}

test('RA-7: an out-of-order set_boundary never moves the track index back', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 21);
  expect((await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 3, cause: 'natural' } })).ok).toBe(true);
  await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } });
  expect((await live.get(engine.keyOf.live(userId, setId))).trackIndex).toBe(3);
});

test('RA-8: a ledger write that fails at set_end leaves the set endable, and the retry writes the learning', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 31);
  await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 's1', msToTrackEnd: 30000 } });
  const spy = jest.spyOn(ledger, 'writeSetEnd').mockRejectedValueOnce(Object.assign(new Error('blip'), { name: 'MongoNetworkError' }));
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } }).catch(() => null);
  spy.mockRestore();
  expect(await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).toMatchObject({ ok: true, momentId: setId });
  expect(await LearningRow.countDocuments({ momentId: setId })).toBeGreaterThan(0);
});

test('RA-8: a set whose live state expired while its Moment still plays can be ended, and learns', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 41);
  await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 's1', msToTrackEnd: 30000 } });
  await live.del(engine.keyOf.live(userId, setId)); // its TTL ran out
  expect(await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).toMatchObject({ ok: true, momentId: setId });
  const Moment = require('../app/models/Moment');
  expect((await Moment.findById(setId)).status).toBe('ended');
  expect(await LearningRow.countDocuments({ momentId: setId })).toBeGreaterThan(0);
  // An ended moment is not ended twice.
  expect(await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).toMatchObject({ ok: true, momentId: setId });
});

test('RA-8: writing a set\'s learning twice leaves one copy', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 51);
  await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 's1', msToTrackEnd: 30000 } });
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  const once = await LearningRow.countDocuments({ momentId: setId });
  expect(once).toBeGreaterThan(0);
  const Moment = require('../app/models/Moment');
  const momentRepo = require('../app/repositories/momentRepo');
  const m = await Moment.findById(setId);
  await ledger.writeSetEnd({ moment: m, rows: await momentRepo.rowsOf(userId, setId) });
  expect(await LearningRow.countDocuments({ momentId: setId })).toBe(once);
});

test('RA-15: an H-08 delete that lands while set_end writes the learning leaves no learning row behind', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 61);
  await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 's1', msToTrackEnd: 30000 } });
  const momentRepo = require('../app/repositories/momentRepo');
  const learningRepo = require('../app/repositories/learningRepo');
  const real = ledger.writeSetEnd;
  const spy = jest.spyOn(ledger, 'writeSetEnd').mockImplementationOnce(async (args) => {
    // H-08 runs to the end between finish's read of the moment and its insert of the rows.
    await learningRepo.deleteByMoment(userId, setId);
    await momentRepo.deleteMoment(userId, setId);
    return real(args);
  });
  try {
    await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  } finally {
    spy.mockRestore();
  }
  expect(await LearningRow.countDocuments({ momentId: setId })).toBe(0);
});
