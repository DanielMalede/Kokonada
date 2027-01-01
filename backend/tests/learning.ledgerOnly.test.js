'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// R-17 (DEC-213, ADR-0019) against a real Mongo: the ledger replaces the old reward lane. Nothing enqueues a reward
// job any more (the socket doors are gone, learning.neverFromSkips), and a job still waiting in the queue from before
// the deploy is drained without a write: rewardevents, trackposteriors and personalweights receive nothing. The
// worker stays registered for one release so those jobs complete instead of failing and retrying.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo } = require('./helpers/setTrackHarness');
const worker = require('../app/workers/rewardIngest.worker');
const { RewardEvent, TrackPosterior } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');

jest.setTimeout(120000);

let stop;
beforeAll(async () => { stop = await startMongo('kokonada_ledger_only'); });
afterAll(async () => stop());

test('a queued reward job from before the deploy writes nothing to the old stores', async () => {
  const userId = '64b0000000000000000000c1';
  const at = Date.UTC(2026, 11, 17, 9);
  const out = await worker.process({ data: {
    userId,
    bucket: { stateDomain: 'stress', targetBand: 'resting', hourBin: 2 },
    reward: -1,
    weightStep: { taste: -0.01, feature: 0.01, genre: 0, rotation: 0 },
    novelty: { alpha: 0, beta: 1 },
    at,
  } });
  expect(out).toEqual({ bucket: false, posterior: false, novelty: false, weights: false });
  expect(await RewardEvent.countDocuments({})).toBe(0);
  expect(await TrackPosterior.countDocuments({})).toBe(0);
  expect(await PersonalWeights.countDocuments({})).toBe(0);
});
