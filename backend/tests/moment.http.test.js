'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// H-03…H-08 over real HTTP, a real Mongo, the real requireToken and the real set engine. A moment is the user's
// own: another user gets 404. "גם לשכוח ממנו?" (forget=true, the default) deletes the moment, its rows, its
// tracks and exactly what it taught; forget=false keeps the learning. A deletion that finds nothing is complete.
// The end-of-set answer is stored with the moment and learned only as fit and too_soft/too_lively.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const LearningRow = require('../app/models/LearningRow');
const learningRepo = require('../app/repositories/learningRepo');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_moment_http');
  app = buildApp();
});
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
let req = 0;

async function endedSet(userId, { steer = 0, tracks = true } = {}) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: -0.5, y: 0.5 }], contextKey: 'running', lang: 'he' }, deps });
  if (tracks) await engine.recordBuilt(userId, s.setId, [{ id: 'spotify:track:1', title: 'One', artist: 'A', durMs: 1000 }]);
  await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
  for (let i = 0; i < steer; i += 1) await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'livelier', reqId: `s${i}`, msToTrackEnd: 60000 } });
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'completed' } });
  return s.setId;
}

describe('H-03 GET /api/sets/:setId', () => {
  test('pending, playing and ended, with the frozen plan and the steer rows; 404 for another user', async () => {
    const { userId, auth } = await makeUser();
    const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'en' }, deps });
    let r = await request(app).get(`/api/sets/${s.setId}`).set('Authorization', auth);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ setId: s.setId, status: 'pending', plan: s.plan });
    await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'softer', reqId: 'a', msToTrackEnd: 60000 } });
    r = await request(app).get(`/api/sets/${s.setId}`).set('Authorization', auth);
    expect(r.body).toMatchObject({ status: 'playing', trackIndex: 0, offers: { shownCount: 0, pendingOfferId: null } });
    expect(r.body.shifts).toEqual([expect.objectContaining({ src: 'user', kind: 'steer', d: -1, atTrack: 1 })]);
    expect(r.body.plan).not.toHaveProperty('consentGrantId');
    const other = await makeUser();
    expect((await request(app).get(`/api/sets/${s.setId}`).set('Authorization', other.auth)).status).toBe(404);
    expect((await request(app).get('/api/sets/not-an-id').set('Authorization', auth)).status).toBe(404);
  });
});

describe('H-04 POST /api/moments', () => {
  test('a note moment, idempotent by clientId, with no journal words ever stored', async () => {
    const { userId, auth } = await makeUser();
    const clientId = crypto.randomUUID();
    const body = { clientId, clientAt: new Date().toISOString(), taps: [{ x: 0.2, y: -0.1 }], contextKey: 'resting' };
    const a = await request(app).post('/api/moments').set('Authorization', auth).send({ ...body, note: 'my private words', textPrompt: 'x' });
    expect(a.status).toBe(201);
    const b = await request(app).post('/api/moments').set('Authorization', auth).send(body);
    expect(b.status).toBe(200);
    expect(b.body).toEqual(a.body);
    const raw = await mongoose.connection.collection('moments').findOne({ _id: new mongoose.Types.ObjectId(a.body.momentId) });
    expect(JSON.stringify(raw)).not.toMatch(/private|textPrompt|"note":/); // kind:"note" is the moment kind, not a field
    expect(raw.kind).toBe('note');
    expect(await Moment.countDocuments({ userId })).toBe(1);
    expect((await request(app).post('/api/moments').set('Authorization', auth).send({ ...body, clientId: 'nope' })).status).toBe(400);
    expect((await request(app).post('/api/moments').set('Authorization', auth).send({ ...body, clientId: crypto.randomUUID(), contextKey: 'winding down' })).status).toBe(400);
  });
});

describe('H-05, H-06 GET /api/moments', () => {
  test('lists newest first with paging, and shows one moment with plan, trail and tracks', async () => {
    const { userId, auth } = await makeUser();
    const ids = [];
    for (let i = 0; i < 3; i += 1) ids.push(await endedSet(userId, { steer: 1 }));
    const page = await request(app).get('/api/moments?limit=2').set('Authorization', auth);
    expect(page.status).toBe(200);
    expect(page.body.items.map((m) => m.momentId)).toEqual([ids[2], ids[1]]);
    expect(page.body.items[0]).toMatchObject({ kind: 'set', taps: [{ x: -0.5, y: 0.5 }], contextKey: 'running', plan: { setLenMin: 40, dir: 'auto', styles: [] }, answers: { fit: null, reasons: [], howNow: null } });
    const next = await request(app).get(`/api/moments?limit=2&before=${encodeURIComponent(page.body.next)}`).set('Authorization', auth);
    expect(next.body.items.map((m) => m.momentId)).toEqual([ids[0]]);
    expect(next.body.next).toBeNull();
    expect((await request(app).get('/api/moments?limit=51').set('Authorization', auth)).status).toBe(400);

    const one = await request(app).get(`/api/moments/${ids[0]}`).set('Authorization', auth);
    expect(one.status).toBe(200);
    expect(one.body.plan).toMatchObject({ v: 1, line: expect.any(Object), fitAskDrawn: true });
    expect(one.body.trail).toEqual([expect.objectContaining({ src: 'user', kind: 'steer', d: 1 })]);
    // IDs only (owner ruling 2026-12-22, round 2): the app fetches the title and artist from Spotify by ID.
    expect(one.body.tracks).toEqual([{ id: 'spotify:track:1' }]);
    expect(one.body.tracksExpired).toBe(false);
    const other = await makeUser();
    expect((await request(app).get(`/api/moments/${ids[0]}`).set('Authorization', other.auth)).status).toBe(404);
  });
});

describe('H-07 PUT /api/moments/:id/answers', () => {
  test('stores the answer with the moment and learns only fit and too_soft/too_lively; idempotent by key', async () => {
    const { userId, auth } = await makeUser();
    const id = await endedSet(userId);
    const body = { fit: 'partial', reasons: ['too_soft', 'not_style'], howNow: { x: 0.3, y: 0.3 }, mode: 'asked' };
    const key = crypto.randomUUID();
    const a = await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).set('Idempotency-Key', key).send(body);
    expect(a.status).toBe(200);
    expect(a.body).toEqual({ momentId: id, answers: { fit: 'partial', reasons: ['too_soft', 'not_style'], howNow: { x: 0.3, y: 0.3 }, mode: 'asked' } });
    const rows = await learningRepo.rowsOf(userId, { momentId: id, kind: 'answer' }); // facets named (SEC-379-5)
    expect(rows.length).toBeGreaterThan(0);
    expect(rows).toHaveLength(await LearningRow.countDocuments({ userId, momentId: id, kind: 'answer' }));
    expect(rows.every((r) => /\.(fit|energy)$/.test(r.facetKey) && !/not_style/.test(r.facetKey))).toBe(true);
    const again = await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).set('Idempotency-Key', key).send(body);
    expect(again.body).toEqual(a.body);
    expect(await LearningRow.countDocuments({ userId, momentId: id, kind: 'answer' })).toBe(rows.length);
    // a changed answer replaces the answer rows, it does not add to them
    await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).set('Idempotency-Key', crypto.randomUUID()).send({ fit: 'yes', reasons: [], howNow: null, mode: 'volunteered' });
    const after = await learningRepo.rowsOf(userId, { momentId: id, kind: 'answer' });
    expect(after.length).toBeGreaterThan(0);
    expect(after).toHaveLength(await LearningRow.countDocuments({ userId, momentId: id, kind: 'answer' }));
    expect(after.every((r) => r.facetKey.endsWith('.fit') && r.value === 1 && r.asked === false)).toBe(true);
    expect((await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).send({ ...body, fit: 'meh' })).status).toBe(400);
  });

  // Owner ruling 2026-12-22 (round 2): past the moment's LEARN_RETENTION_DAYS window the answer is kept for display,
  // and teaches nothing; an earlier answer's rows still go (they are replaced, and nothing replaces them).
  test('an answer to a moment older than the learning window is stored and writes no learning row', async () => {
    const { userId, auth } = await makeUser();
    const id = await endedSet(userId);
    await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).set('Idempotency-Key', crypto.randomUUID())
      .send({ fit: 'yes', reasons: [], howNow: null, mode: 'volunteered' });
    expect(await LearningRow.countDocuments({ userId, momentId: id, kind: 'answer' })).toBeGreaterThan(0);
    const P = require('../app/services/set/params');
    const old = new Date(Date.now() - (P.LEARN_RETENTION_DAYS * 86400000 + 60000));
    await Moment.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { createdAt: old } });
    const r = await request(app).put(`/api/moments/${id}/answers`).set('Authorization', auth).set('Idempotency-Key', crypto.randomUUID())
      .send({ fit: 'no', reasons: ['too_soft'], howNow: null, mode: 'volunteered' });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ momentId: id, answers: { fit: 'no', reasons: ['too_soft'], howNow: null, mode: 'volunteered' } });
    expect((await Moment.findById(id)).answers.fit).toBe('no');
    expect(await LearningRow.countDocuments({ userId, momentId: id, kind: 'answer' })).toBe(0);
  });
});

// SEC-379-10: the idempotency slot names the moment, so one key reused on another moment is a new request there,
// never a replay of the first moment's answer.
describe('H-07 idempotency is per moment', () => {
  test('the same Idempotency-Key on two moments writes each moment\'s own answer', async () => {
    const { userId, auth } = await makeUser();
    const x = await endedSet(userId);
    const y = await endedSet(userId);
    const key = crypto.randomUUID();
    const rx = await request(app).put(`/api/moments/${x}/answers`).set('Authorization', auth).set('Idempotency-Key', key)
      .send({ fit: 'yes', reasons: [], howNow: null, mode: 'volunteered' });
    const ry = await request(app).put(`/api/moments/${y}/answers`).set('Authorization', auth).set('Idempotency-Key', key)
      .send({ fit: 'no', reasons: ['too_lively'], howNow: null, mode: 'volunteered' });
    expect(rx.body).toMatchObject({ momentId: x, answers: { fit: 'yes' } });
    expect(ry.status).toBe(200);
    expect(ry.body).toMatchObject({ momentId: y, answers: { fit: 'no', reasons: ['too_lively'] } });
    expect((await Moment.findById(y)).answers.fit).toBe('no');
  });
});

describe('H-08 DELETE /api/moments/:id', () => {
  test('forget=true (default) removes the moment, its rows, tracks and learning; other moments untouched', async () => {
    const { userId, auth } = await makeUser();
    const a = await endedSet(userId, { steer: 2 });
    const b = await endedSet(userId, { steer: 1 });
    const bLearning = await LearningRow.find({ userId, momentId: b }).sort({ _id: 1 }).lean();
    const r = await request(app).delete(`/api/moments/${a}`).set('Authorization', auth);
    expect(r.status).toBe(204);
    expect(await Moment.exists({ _id: a })).toBeNull();
    expect(await MomentRow.countDocuments({ momentId: a })).toBe(0);
    expect(await MomentTracks.countDocuments({ momentId: a })).toBe(0);
    expect(await LearningRow.countDocuments({ momentId: a })).toBe(0);
    expect(await LearningRow.find({ userId }).sort({ _id: 1 }).lean()).toEqual(bLearning);
    expect((await request(app).delete(`/api/moments/${a}`).set('Authorization', auth)).status).toBe(204);
  });

  test('forget=false keeps what the moment taught; another user cannot delete it', async () => {
    const { userId, auth } = await makeUser();
    const a = await endedSet(userId, { steer: 1 });
    const learned = await LearningRow.countDocuments({ userId, momentId: a });
    const other = await makeUser();
    expect((await request(app).delete(`/api/moments/${a}`).set('Authorization', other.auth)).status).toBe(204);
    expect(await Moment.exists({ _id: a })).not.toBeNull();
    expect((await request(app).delete(`/api/moments/${a}?forget=false`).set('Authorization', auth)).status).toBe(204);
    expect(await Moment.exists({ _id: a })).toBeNull();
    expect(await LearningRow.countDocuments({ userId, momentId: a })).toBe(learned);
  });

  // SEC-379-7: the outbox's erase token opens H-08 only once track 6's active-device check exists; until then it
  // is refused as a token of the wrong type, and nothing is deleted.
  test('an erase token is refused (403 WRONG_TOKEN_TYPE) and the moment stays', async () => {
    const { userId } = await makeUser();
    const id = await endedSet(userId);
    const { signTyped } = require('../app/services/auth/typedTokens');
    const erase = signTyped('erase', { userId }, 600);
    const r = await request(app).delete(`/api/moments/${id}`).set('Authorization', `Bearer ${erase}`);
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect(await Moment.exists({ _id: id })).not.toBeNull();
  });

  test('deleting the playing moment stops the set', async () => {
    const { userId, auth } = await makeUser();
    const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he' }, deps });
    await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    expect((await request(app).delete(`/api/moments/${s.setId}`).set('Authorization', auth)).status).toBe(204);
    expect(await live.get(engine.keyOf.live(userId, s.setId))).toBeNull();
    expect((await engine.steer({ userId, payload: { v: 3, setId: s.setId, dir: 'softer', reqId: 'z', msToTrackEnd: 60000 } })).ok).toBe(false);
    expect(await LearningRow.countDocuments({ userId, momentId: s.setId })).toBe(0);
  });
});
