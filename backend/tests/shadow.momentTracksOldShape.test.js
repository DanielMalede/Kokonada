'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-571 / resilience-auditor on #379 at 69b5039: a MomentTracks row written before the IDs-only schema still holds a
// title, an artist and a length until its 29-day TTL. H-06 (GET /api/moments/:momentId) must serve such a row as
// IDs only, like a new one, so no Spotify title or artist leaves the server from it. Real HTTP, real Mongo, the real
// requireToken; the old row is written straight into the collection, as the old code wrote it.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const MomentTracks = require('../app/models/MomentTracks');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_shadow_moment_tracks_old_shape');
  app = buildApp();
});
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

test('a row of the old shape is served by H-06 as track IDs only', async () => {
  const { userId, auth } = await makeUser();
  const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
  const s = await engine.start({ userId, payload: { v: 3, reqId: 1, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.2, y: 0.2 }], contextKey: null, lang: 'he' }, deps });
  await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'completed' } });
  const createdAt = new Date();
  await MomentTracks.collection.insertOne({
    userId: new (require('mongoose').Types.ObjectId)(userId), momentId: new (require('mongoose').Types.ObjectId)(s.setId), provider: 'spotify',
    tracks: [{ id: 'spotify:track:old', title: 'Old Title', artist: 'Old Artist', durMs: 1000 }],
    createdAt, expiresAt: new Date(createdAt.getTime() + 29 * 86400000),
  });
  const r = await request(app).get(`/api/moments/${s.setId}`).set('Authorization', auth);
  expect(r.status).toBe(200);
  expect(r.body.tracks).toEqual([{ id: 'spotify:track:old' }]);
  expect(JSON.stringify(r.body)).not.toMatch(/Old Title|Old Artist/);
});
