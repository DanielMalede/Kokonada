'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// SEC-379-2 · track 3's live state is erasable per user. Over a stateful Redis fake (real SCAN glob, TTL, NX,
// WATCH/MULTI) with a real Mongo, the real set engine, the real HTTP routes and the real account deletion door:
// - after deleteAccount no `idem:<uid>:*`, `set:pending` or `set:live` key of that user remains, and another
//   user's keys are untouched; the playing set is ended with `account_deleted`, told to the user's v3 sockets only;
// - the H-07 idempotency record holds only { status, momentId }: never the answers, never "how now";
// - H-08 drops every idempotency record of the deleted moment, and only of that moment.

const mockRedis = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis.client, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
const mockIo = { sockets: [], disconnected: [] };
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    in: (room) => ({
      fetchSockets: async () => mockIo.sockets.filter((s) => s.room === room),
      disconnectSockets: () => mockIo.disconnected.push(room),
    }),
  }),
}));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn() }));
jest.mock('apple-signin-auth', () => ({ verifyIdToken: jest.fn() }));
// The job queue is not under test here (accountDeletionJobs.redis.test.js runs it on a real Redis).
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => 0 }));

const request = require('supertest');
const { startMongo, buildApp, makeUser, fakeRedis } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const setBus = require('../app/services/set/setBus');
const { deleteAccount } = require('../app/controllers/authController');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_set_account_erasure');
  app = buildApp();
});
afterAll(async () => stop());
beforeEach(() => {
  mockRedis.client = fakeRedis();
  mockIo.sockets = [];
  mockIo.disconnected = [];
});

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
let reqSeq = 0;
const startPayload = () => ({ v: 3, reqId: ++reqSeq, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.4, y: -0.3 }], contextKey: 'walking', lang: 'he' });

async function playingSet(userId) {
  const s = await engine.start({ userId, payload: startPayload(), deps });
  expect(s.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  expect((await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'softer', reqId: 'r1', msToTrackEnd: 60000 } })).ok).toBe(true);
  return s.setId;
}

async function endedWithAnswers(userId, auth, key) {
  const setId = await playingSet(userId);
  expect((await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } })).ok).toBe(true);
  const r = await request(app).put(`/api/moments/${setId}/answers`).set('Authorization', auth).set('Idempotency-Key', key)
    .send({ fit: 'partial', reasons: ['too_soft'], howNow: { x: 0.3, y: -0.2 }, mode: 'volunteered' });
  expect(r.status).toBe(200);
  return setId;
}

const keysOf = (userId) => mockRedis.client.__keys().filter((k) => k.includes(String(userId)));
const trackKeysOf = (userId) => keysOf(userId).filter((k) => /^(idem|set:pending|set:live):/.test(k));
const idemValues = () => mockRedis.client.__keys().filter((k) => k.startsWith('idem:')).map((k) => mockRedis.client.__value(k));

function resStub() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}
async function callDeleteAccount(user) {
  const res = resStub();
  let failed = null;
  await deleteAccount({ user: { _id: user._id }, auth: null, body: {} }, res, (err) => { failed = err; });
  expect(failed).toBeNull();
  return res;
}

describe('deleteAccount erases track 3\'s live state (SEC-379-2)', () => {
  test('no idem, set:pending or set:live key of the user remains; another user\'s keys stay; the playing set ends with account_deleted', async () => {
    const a = await makeUser();
    const b = await makeUser();
    await endedWithAnswers(a.userId, a.auth, 'key-a-0001');
    const playingA = await playingSet(a.userId);
    await endedWithAnswers(b.userId, b.auth, 'key-b-0001');
    const playingB = await playingSet(b.userId);

    expect(trackKeysOf(a.userId).some((k) => k.startsWith('idem:'))).toBe(true);
    expect(trackKeysOf(a.userId).some((k) => k.startsWith('set:live:'))).toBe(true);
    const bKeysBefore = trackKeysOf(b.userId).sort();

    const v3 = { room: `user:${a.userId}`, data: { wire: 3 }, got: [], emit(e, p) { this.got.push([e, p]); } };
    const v2 = { room: `user:${a.userId}`, data: { wire: 2 }, got: [], emit(e, p) { this.got.push([e, p]); } };
    mockIo.sockets = [v3, v2];
    const ended = [];
    const onEnded = (e) => ended.push(e);
    setBus.on(setBus.EVENTS.SET_ENDED, onEnded);
    try {
      await callDeleteAccount(a.user);
    } finally {
      setBus.off(setBus.EVENTS.SET_ENDED, onEnded);
    }

    expect(trackKeysOf(a.userId)).toEqual([]);
    expect(trackKeysOf(b.userId).sort()).toEqual(bKeysBefore);
    expect(ended).toEqual([{ userId: a.userId, setId: playingA, reason: 'account_deleted' }]);
    // At the build-plan integration track 6's S-17 also reaches the wire-3 socket: the set ends first, then the
    // session is revoked with the same reason.
    expect(v3.got).toEqual([
      ['set_ended', { v: 3, setId: playingA, reason: 'account_deleted' }],
      ['auth_revoked', { v: 3, reason: 'account_deleted' }],
    ]);
    expect(v2.got).toEqual([]);
    // B's set plays on.
    expect((await engine.steer({ userId: b.userId, payload: { v: 3, setId: playingB, dir: 'livelier', reqId: 'r2', msToTrackEnd: 60000 } })).ok).toBe(true);
  });

  test('a pending set (built, not yet playing) is erased with the account', async () => {
    const a = await makeUser();
    const s = await engine.start({ userId: a.userId, payload: startPayload(), deps });
    expect(s.ok).toBe(true);
    expect(trackKeysOf(a.userId).some((k) => k.startsWith('set:pending:'))).toBe(true);
    await callDeleteAccount(a.user);
    expect(trackKeysOf(a.userId)).toEqual([]);
    expect((await engine.playing({ userId: a.userId, payload: { v: 3, setId: s.setId } })).ok).toBe(false);
  });
});

describe('the H-07 idempotency record (SEC-379-2)', () => {
  test('holds only { status, momentId }: no idem value carries the answers or "how now"; a repeat still answers in full', async () => {
    const a = await makeUser();
    const setId = await endedWithAnswers(a.userId, a.auth, 'key-h07-0001');
    const values = idemValues();
    expect(values.length).toBeGreaterThan(0);
    for (const v of values) {
      expect(v).not.toMatch(/howNow/);
      expect(v).not.toMatch(/answers|too_soft|partial/);
    }
    const repeat = await request(app).put(`/api/moments/${setId}/answers`).set('Authorization', a.auth).set('Idempotency-Key', 'key-h07-0001')
      .send({ fit: 'yes', reasons: [], howNow: null, mode: 'volunteered' });
    expect(repeat.status).toBe(200);
    expect(repeat.body).toEqual({ momentId: setId, answers: { fit: 'partial', reasons: ['too_soft'], howNow: { x: 0.3, y: -0.2 }, mode: 'volunteered' } });
  });
});

describe('H-08 drops the deleted moment\'s idempotency records (SEC-379-2)', () => {
  test('every idem key that names the moment, by key or by value, goes; the user\'s other moments keep theirs', async () => {
    const a = await makeUser();
    const gone = await endedWithAnswers(a.userId, a.auth, 'key-del-0001');
    const kept = await endedWithAnswers(a.userId, a.auth, 'key-del-0002');
    const mentions = (id) => mockRedis.client.__keys()
      .filter((k) => k.startsWith(`idem:${a.userId}:`))
      .filter((k) => k.includes(id) || String(mockRedis.client.__value(k)).includes(id));
    expect(mentions(gone).length).toBeGreaterThanOrEqual(4); // set_start, set_playing, steer_set, set_end, H-07
    const keptBefore = mentions(kept).sort();
    expect(keptBefore.length).toBeGreaterThanOrEqual(4);

    expect((await request(app).delete(`/api/moments/${gone}`).set('Authorization', a.auth)).status).toBe(204);

    expect(mentions(gone)).toEqual([]);
    expect(mentions(kept).sort()).toEqual(keptBefore);
  });
});
