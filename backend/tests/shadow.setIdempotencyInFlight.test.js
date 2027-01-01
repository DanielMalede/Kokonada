'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-3 (#379): a repeated request that arrives while the first is still running is the same request: it acts once.
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const request = require('supertest');
const { startMongo, makeUser, buildApp } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const LearningRow = require('../app/models/LearningRow');
const facets = require('../app/services/learning/facets');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_idem'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify' };
const startPayload = (reqId) => ({ v: 3, reqId, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
async function playingSet(userId, reqId) {
  const s = await engine.start({ userId, payload: startPayload(reqId), deps });
  expect(s.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  return s.setId;
}

test('two in-flight steer_set with one reqId move the line once and write one row', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 1);
  const payload = { v: 3, setId, dir: 'softer', reqId: 'dup-1', msToTrackEnd: 30000 };
  const acks = await Promise.all([engine.steer({ userId, payload }), engine.steer({ userId, payload })]);
  expect(acks.every((a) => a.ok)).toBe(true);
  expect((await live.get(engine.keyOf.live(userId, setId))).pendingShifts).toHaveLength(1);
  expect(await MomentRow.countDocuments({ momentId: setId, kind: 'steer' })).toBe(1);
});

test('two in-flight set_start with one reqId leave exactly the acked pending set', async () => {
  const { userId } = await makeUser();
  const [x, y] = await Promise.all([engine.start({ userId, payload: startPayload(7), deps }), engine.start({ userId, payload: startPayload(7), deps })]);
  expect(x.setId).toBe(y.setId);
  expect(await live.keys(`set:pending:${userId}:`)).toEqual([engine.keyOf.pending(userId, x.setId)]);
});

test('two in-flight set_end write the set\'s learning once', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 3);
  await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 's1', msToTrackEnd: 30000 } });
  const payload = { v: 3, setId, reason: 'user_stopped' };
  await Promise.all([engine.end({ userId, payload }), engine.end({ userId, payload })]);
  const m = await Moment.findById(setId);
  const conds = facets.condsOf({ taps: m.tapsList(), contextKey: m.contextKey, styles: m.plan.styles, createdAt: m.createdAt });
  expect(await LearningRow.countDocuments({ momentId: setId })).toBe(conds.length); // one steer row per condition, once
});

test('two in-flight H-07 PUTs with one Idempotency-Key run the answer once and both answer the first response', async () => {
  const { userId, auth } = await makeUser();
  const setId = await playingSet(userId, 5);
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  const ledger = require('../app/services/learning/ledger');
  const spy = jest.spyOn(ledger, 'writeAnswer');
  try {
    const app = buildApp();
    const body = { fit: 'yes', reasons: ['too_soft'], howNow: null, mode: 'asked' };
    const put = () => request(app).put(`/api/moments/${setId}/answers`).set('Authorization', auth).set('Idempotency-Key', 'inflight-key-1').send(body);
    const [a, b] = await Promise.all([put(), put()]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(b.body).toEqual(a.body);
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
  const m = await Moment.findById(setId);
  const conds = facets.condsOf({ taps: m.tapsList(), contextKey: m.contextKey, styles: m.plan.styles, createdAt: m.createdAt });
  expect(await LearningRow.countDocuments({ momentId: setId, kind: 'answer' })).toBe(conds.length * 2); // fit + energy, once
});

test('a claim whose first delivery never finishes: the repeat answers SERVER_ERROR within the wait bound and acts not at all', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 9);
  await live.set(`idem:${userId}:steer_set:${setId}:stuck`, { inflight: true }, 30);
  const t0 = Date.now();
  const ack = await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'stuck', msToTrackEnd: 30000 } });
  expect(ack).toEqual({ ok: false, code: 'SERVER_ERROR' });
  expect(Date.now() - t0).toBeLessThan(7000);
  expect((await live.get(engine.keyOf.live(userId, setId))).pendingShifts).toEqual([]);
});

test('a refused first leaves no record and no claim: the repeat acts', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId, 11);
  const payload = { v: 3, setId, dir: 'softer', reqId: 'again', msToTrackEnd: 30000 };
  await live.set(engine.keyOf.live(userId, setId), { ...(await live.get(engine.keyOf.live(userId, setId))), status: 'paused_by_test' }, 60);
  expect((await engine.steer({ userId, payload })).ok).toBe(false);
  expect(await live.get(`idem:${userId}:steer_set:${setId}:again`)).toBeNull();
  await live.set(engine.keyOf.live(userId, setId), { ...(await live.get(engine.keyOf.live(userId, setId))), status: 'playing' }, 60);
  expect(await engine.steer({ userId, payload })).toMatchObject({ ok: true, appliesFrom: 'next' });
});
