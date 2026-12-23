'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// H-09…H-11 over real HTTP and a real Mongo: "מה Kokonada למדה" lists folded facets from LEARN_MIN_N moments as
// copy keys; "לשכוח שורה" deletes that facet's rows in every moment; a reset deletes every row and keeps the
// moments. Each answers only for the caller's own rows.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const crypto = require('crypto');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const P = require('../app/services/set/params');
const Moment = require('../app/models/Moment');
const LearningRow = require('../app/models/LearningRow');
const learningRepo = require('../app/repositories/learningRepo');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_learning_http');
  app = buildApp();
});
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
let req = 0;
async function steeredSet(userId) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.5, y: 0.5 }], contextKey: 'walking', lang: 'he' }, deps });
  await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'softer', reqId: 'x', msToTrackEnd: 60000 } });
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'completed' } });
  return s.setId;
}

test('H-09 lists only facets with LEARN_MIN_N moments, as copy keys', async () => {
  const { userId, auth } = await makeUser();
  for (let i = 0; i < P.LEARN_MIN_N - 1; i += 1) await steeredSet(userId);
  expect((await request(app).get('/api/learned').set('Authorization', auth)).body).toEqual({ facets: [], resetAt: null });
  await steeredSet(userId);
  const r = await request(app).get('/api/learned').set('Authorization', auth);
  expect(r.status).toBe(200);
  expect(r.body.facets).toEqual(expect.arrayContaining([
    { facetKey: 'ctx.walking.energy', copyKey: 'learned.ctx.walking.energy.softer', fromMoments: P.LEARN_MIN_N, fromAnswers: 0, fromHeart: false },
  ]));
  // BE-583 (owner D): the one heart word H-09 carries is the boolean `fromHeart` on each facet; nothing else names a
  // heart rate, a bpm, an offer or a skip.
  expect(r.body.facets.every((f) => typeof f.fromHeart === 'boolean')).toBe(true);
  expect(JSON.stringify(r.body).replace(/"fromHeart":(true|false)/g, '')).not.toMatch(/heart|bpm|offer|skip/i);
});

test('H-10 forgets one facet in every moment; H-11 resets all and keeps the moments', async () => {
  const { userId, auth } = await makeUser();
  for (let i = 0; i < 2; i += 1) await steeredSet(userId);
  const other = await makeUser();
  await steeredSet(other.userId);
  const total = await LearningRow.countDocuments({ userId });
  const facetRows = async (u) => (await learningRepo.rowsOf(u)).filter((x) => x.facetKey === 'ctx.walking.energy').length;
  const n = await facetRows(userId);
  expect(n).toBeGreaterThan(0);
  const r = await request(app).delete('/api/learned/facets/ctx.walking.energy').set('Authorization', auth);
  expect(r.status).toBe(204);
  expect(await LearningRow.countDocuments({ userId })).toBe(total - n);
  expect(await facetRows(other.userId)).toBe(1);
  expect((await request(app).delete('/api/learned/facets/heart.rate').set('Authorization', auth)).status).toBe(400);

  const reset = await request(app).post('/api/learned/reset').set('Authorization', auth).set('Idempotency-Key', crypto.randomUUID()).send({});
  expect(reset.status).toBe(204);
  expect(await LearningRow.countDocuments({ userId })).toBe(0);
  expect(await Moment.countDocuments({ userId })).toBe(2);
  expect(await LearningRow.countDocuments({ userId: other.userId })).toBeGreaterThan(0);
});

test('no token → 401 on every learning route', async () => {
  expect((await request(app).get('/api/learned')).status).toBe(401);
  expect((await request(app).post('/api/learned/reset').send({})).status).toBe(401);
  expect((await request(app).delete('/api/learned/facets/ctx.walking.energy')).status).toBe(401);
});
