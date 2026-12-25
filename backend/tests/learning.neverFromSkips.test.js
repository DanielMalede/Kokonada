'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// DEC-213 / R-05, R-17 against a real Mongo: skips are never learned and never regenerate a set; playback events
// feed nothing; the old stores (rewardevents, personalweights) receive no write. A full v3 set with steer and an
// answer writes LearningRows and nothing else.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const crypto = require('crypto');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const handler = require('../app/sockets/biometricHandler');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const { RewardEvent } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');
const LearningRow = require('../app/models/LearningRow');
const rewardDispatch = require('../app/services/learning/rewardDispatch');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_learning_skips');
  app = buildApp();
});
afterAll(async () => stop());
afterEach(() => handler._resetDebounceState());
beforeEach(() => live._resetMemory());

test('N skips and playback events write no learning, no reward and emit no playlist', async () => {
  const { userId } = await makeUser();
  const spy = jest.spyOn(rewardDispatch, 'dispatchReward');
  const handlers = new Map();
  const emitted = [];
  handler.registerBiometricHandler({ id: 'sock-skip', data: { user: { _id: userId }, wire: 3 }, on: (e, f) => handlers.set(e, f), emit: (e, p) => emitted.push([e, p]) });
  for (let i = 0; i < 6; i += 1) handlers.get('track_skipped')();
  for (const type of ['play', 'skip', 'complete']) handlers.get('playback_event')({ type, positionMs: 1000, trackKey: 'isrc:ABC' });
  await new Promise((r) => setTimeout(r, 50));
  expect(emitted).toEqual([]);
  expect(spy).not.toHaveBeenCalled();
  expect(await LearningRow.countDocuments({ userId })).toBe(0);
  expect(await RewardEvent.countDocuments({ userId })).toBe(0);
  expect(await PersonalWeights.countDocuments({ userId })).toBe(0);
  spy.mockRestore();
});

test('a full set with steer and an answer writes the ledger only (R-17)', async () => {
  const { userId, auth } = await makeUser();
  const deps = { resolveProvider: async () => 'spotify', rng: () => 0.5 };
  const s = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.7 }], contextKey: 'workout', lang: 'he' }, deps });
  await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  await engine.boundary({ userId, payload: { v: 3, setId: s.setId, toIndex: 1, cause: 'skip' } });
  await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'livelier', reqId: 'a', msToTrackEnd: 50000 } });
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'completed' } });
  await request(app).put(`/api/moments/${s.setId}/answers`).set('Authorization', auth).set('Idempotency-Key', crypto.randomUUID())
    .send({ fit: 'no', reasons: ['too_lively'], howNow: null, mode: 'asked' }).expect(200);
  expect(await LearningRow.countDocuments({ userId })).toBeGreaterThan(0);
  expect(await RewardEvent.countDocuments({ userId })).toBe(0);
  expect(await PersonalWeights.countDocuments({ userId })).toBe(0);
});
