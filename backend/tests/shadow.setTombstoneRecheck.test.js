'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// SEC-379-R3-3 (#379 round 2): the tombstone check before a write is not atomic with the write. A write that passed
// its check just before the cascade began, and lands after the cascade's delete, is found by a second check after the
// write and removed. Each test holds the write itself until the whole cascade has run, then lets it land.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: jest.fn() }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: jest.fn(async () => 0) }));
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { eraseUserChildData } = require('../app/services/privacy/erasure');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const NextPlan = require('../app/models/NextPlan');
const LearningRow = require('../app/models/LearningRow');
const momentRepo = require('../app/repositories/momentRepo');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const learningRepo = require('../app/repositories/learningRepo');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_tombstone_recheck'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());
afterEach(() => jest.restoreAllMocks());

/** Holds the model's next `method` call until the cascade for `userId` has run, then lets it land. */
function landAfterCascade(Model, method, userId) {
  const real = Model[method];
  jest.spyOn(Model, method).mockImplementationOnce(async function held(...args) {
    await eraseUserChildData(userId);
    return real.apply(this, args);
  });
}

/** The same for a Query method that the repository chains with `.lean()`. */
function landQueryAfterCascade(Model, method, userId) {
  const real = Model[method];
  jest.spyOn(Model, method).mockImplementationOnce(function held(...args) {
    const q = real.apply(this, args);
    return { lean: () => ({ then: (ok, ko) => eraseUserChildData(userId).then(() => q.lean().exec()).then(ok, ko) }) };
  });
}

test('a set Moment created after the cascade is removed again', async () => {
  const engine = require('../app/services/set/setEngine');
  const { userId } = await makeUser();
  const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
  const st = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(st.ok).toBe(true);
  landAfterCascade(Moment, 'create', userId);
  await expect(engine.playing({ userId, payload: { v: 3, setId: st.setId } })).rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await Moment.countDocuments({ userId })).toBe(0);
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
});

test('a note created after the cascade is removed again', async () => {
  const { userId } = await makeUser();
  landAfterCascade(Moment, 'create', userId);
  await expect(momentRepo.createNote({ userId, clientId: '0b0e7f4e-1c5c-4f43-9d55-2d7a1f8c1a02', clientAt: new Date().toISOString(), taps: [{ x: 0.1, y: 0.1 }], contextKey: null }))
    .rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await Moment.countDocuments({ userId })).toBe(0);
});

test('a change row appended after the cascade is removed again', async () => {
  const { userId } = await makeUser();
  const { moment } = await momentRepo.createNote({ userId, clientId: '0b0e7f4e-1c5c-4f43-9d55-2d7a1f8c1a03', clientAt: new Date().toISOString(), taps: [{ x: 0.1, y: 0.1 }], contextKey: null });
  // The moment's existence check passes before the cascade; the row lands after it.
  landAfterCascade(MomentRow, 'create', userId);
  await expect(momentRepo.appendRow({ userId, momentId: String(moment._id), src: 'user', kind: 'steer', d: -1, atTrack: 1 }))
    .rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await MomentRow.countDocuments({ userId })).toBe(0);
});

test('tracks saved after the cascade are removed again', async () => {
  const { userId } = await makeUser();
  const { moment } = await momentRepo.createNote({ userId, clientId: '0b0e7f4e-1c5c-4f43-9d55-2d7a1f8c1a04', clientAt: new Date().toISOString(), taps: [{ x: 0.1, y: 0.1 }], contextKey: null });
  landAfterCascade(MomentTracks, 'create', userId);
  await expect(momentRepo.saveTracks({ userId, momentId: String(moment._id), provider: 'spotify', tracks: [{ id: 'spotify:track:tttttttttttttttttttttt', title: 'T', artist: 'A', durMs: 1 }] }))
    .rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await MomentTracks.countDocuments({ userId })).toBe(0);
});

test('a NextPlan upserted after the cascade is removed again', async () => {
  const { userId } = await makeUser();
  landQueryAfterCascade(NextPlan, 'findOneAndUpdate', userId);
  await expect(nextPlanRepo.getOrCreate(userId)).rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await NextPlan.countDocuments({ userId })).toBe(0);
});

test('learning rows inserted after the cascade are removed again', async () => {
  const { userId } = await makeUser();
  landAfterCascade(LearningRow, 'insertMany', userId);
  const row = { userId: new mongoose.Types.ObjectId(userId), momentId: new mongoose.Types.ObjectId(), facetKey: 'ctx.walking.energy', value: 0.5, weight: 1, kind: 'plan', asked: null, createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000) };
  await expect(learningRepo.insertRows([row])).rejects.toMatchObject({ code: 'ACCOUNT_ERASING' });
  expect(await LearningRow.countDocuments({ userId })).toBe(0);
});
