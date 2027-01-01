'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-4 (#379): between eraseUserChildData and the User delete the socket is still open and the token valid. A set
// door used in that window must write nothing back into a collection the cascade already emptied.
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: jest.fn(async () => 0) }));
const mockIo = { disconnected: [] };
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({ in: (room) => ({ fetchSockets: async () => [], disconnectSockets: (close) => mockIo.disconnected.push([room, close]) }) }),
}));

const request = require('supertest');
const { startMongo, makeUser, buildApp } = require('./helpers/setTrackHarness');
const { eraseUserChildData } = require('../app/services/privacy/erasure');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const NextPlan = require('../app/models/NextPlan');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_after_erasure'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify' };

test('set_start and set_playing after the cascade leave no NextPlan and no Moment', async () => {
  const { userId } = await makeUser();
  await eraseUserChildData(userId);
  const s = await engine.start({ userId, payload: { v: 3, reqId: 7, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  if (s.ok) await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
  expect(await Moment.countDocuments({ userId })).toBe(0);
});

test('the H-04 note and the H-02 plan doors write nothing after the cascade', async () => {
  const { userId, auth } = await makeUser();
  await eraseUserChildData(userId);
  const app = buildApp();
  await request(app).post('/api/moments').set('Authorization', auth)
    .send({ clientId: '0b0e7f4e-1c5c-4f43-9d55-2d7a1f8c1a01', clientAt: new Date().toISOString(), taps: [{ x: 0.1, y: 0.1 }], contextKey: null });
  await request(app).put('/api/plan/next').set('Authorization', auth).set('If-Match', '0')
    .send({ persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  await request(app).get('/api/plan/next').set('Authorization', auth);
  expect(await Moment.countDocuments({ userId })).toBe(0);
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
});

test('a set that was playing: a steer after the cascade writes no change row and no learning', async () => {
  const MomentRow = require('../app/models/MomentRow');
  const LearningRow = require('../app/models/LearningRow');
  const { userId } = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 8, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await eraseUserChildData(userId);
  await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'softer', reqId: 'late', msToTrackEnd: 30000 } });
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'user_stopped' } });
  expect(await MomentRow.countDocuments({ userId })).toBe(0);
  expect(await LearningRow.countDocuments({ userId })).toBe(0);
  expect(await Moment.countDocuments({ userId })).toBe(0);
});

test('the erasure disconnects the user\'s sockets before its deletes', async () => {
  mockIo.disconnected = [];
  const { userId } = await makeUser();
  const BiometricLog = require('../app/models/BiometricLog');
  let atFirstDelete = null;
  const spy = jest.spyOn(BiometricLog, 'deleteMany').mockImplementationOnce(function first(...a) {
    atFirstDelete = [...mockIo.disconnected];
    return jest.requireActual('../app/models/BiometricLog').deleteMany.apply(this, a);
  });
  try {
    await eraseUserChildData(userId);
  } finally {
    spy.mockRestore();
  }
  expect(atFirstDelete).toEqual([[`user:${userId}`, true]]);
});

test('a set_playing already past its door check when the cascade runs writes no Moment and no NextPlan', async () => {
  const momentRepo = require('../app/repositories/momentRepo');
  const { userId } = await makeUser();
  const s = await engine.start({ userId, payload: { v: 3, reqId: 12, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  const real = momentRepo.createSetMoment;
  const spy = jest.spyOn(momentRepo, 'createSetMoment').mockImplementationOnce(async (args) => {
    await eraseUserChildData(userId); // the whole cascade lands between the door check and the write
    return real(args);
  });
  try {
    await expect(engine.playing({ userId, payload: { v: 3, setId: s.setId } })).rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  } finally {
    spy.mockRestore();
  }
  expect(await Moment.countDocuments({ userId })).toBe(0);
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
});

test('the tombstone names no one: its key carries a keyed pseudonym of the id, never the id', async () => {
  const { userId } = await makeUser();
  await eraseUserChildData(userId);
  const tomb = await live.keys('erasing:');
  expect(tomb).toHaveLength(1);
  expect(tomb[0].includes(userId)).toBe(false);
  expect(await require('../app/services/set/erasing').isErasing(userId)).toBe(true);
});
