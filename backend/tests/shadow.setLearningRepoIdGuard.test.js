'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// SEC-379-R3-5 (#379 round 2): Mongoose drops an undefined filter value, so `deleteMany({ userId: undefined })` is
// `deleteMany({})`: every user's learning. The ledger's deletes take only ids, and anything else deletes nothing.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo } = require('./helpers/setTrackHarness');
const repo = require('../app/repositories/learningRepo');
const LearningRow = require('../app/models/LearningRow');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_learning_id_guard'); });
afterAll(async () => stop());

const BAD = [undefined, null, '', 'not-an-id', { $ne: null }, ['x']];

test.each(BAD.map((v) => [JSON.stringify(v) ?? 'undefined', v]))('an id of %s deletes nobody\'s learning', async (_label, bad) => {
  await LearningRow.deleteMany({});
  const userId = new mongoose.Types.ObjectId();
  const momentId = new mongoose.Types.ObjectId();
  await repo.insertRows([{ userId, momentId, facetKey: 'ctx.walking.energy', value: 0.5, weight: 1, kind: 'plan', asked: null, createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000) }]);
  expect((await repo.deleteAll(bad)).deleted).toBe(0);
  expect((await repo.deleteByMoment(bad, momentId)).deleted).toBe(0);
  expect((await repo.deleteByMoment(userId, bad)).deleted).toBe(0);
  expect((await repo.deleteSetEnd(bad, momentId)).deleted).toBe(0);
  expect((await repo.deleteSetEnd(userId, bad)).deleted).toBe(0);
  expect((await repo.deleteAnswers(bad, momentId)).deleted).toBe(0);
  expect((await repo.deleteByFacet(bad, 'ctx.walking.energy')).deleted).toBe(0);
  expect(await LearningRow.countDocuments({})).toBe(1);
});
