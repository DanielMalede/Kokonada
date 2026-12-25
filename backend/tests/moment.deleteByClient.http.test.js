'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-828 (H-61): DELETE /api/moments/by-client/:clientId. The phone saves a note with a clientId and may never learn the
// momentId (the answer was lost), so it could not delete what it only knew by that id. This door deletes the signed-in
// account's moment with that clientId by the SAME steps as H-08: the moment, its rows and tracks, the playing set it was, its
// idempotency records, and with forget=true (the default) what it taught. Over real HTTP, a real Mongo and the real routes.
// It is idempotent, and it answers the same 204 whether the id is unknown, already deleted, or another account's: the answer
// never says whether another account has that id.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const crypto = require('crypto');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const LearningRow = require('../app/models/LearningRow');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => { stop = await startMongo('kokonada_moment_delete_by_client'); app = buildApp(); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const note = async (auth, clientId = crypto.randomUUID()) => {
  const r = await request(app).post('/api/moments').set('Authorization', auth)
    .send({ clientId, clientAt: new Date().toISOString(), taps: [{ x: 0.2, y: -0.3 }], contextKey: null });
  expect([200, 201]).toContain(r.status);
  return { clientId, momentId: r.body.momentId };
};
const answer = (auth, momentId, key = crypto.randomUUID()) => request(app).put(`/api/moments/${momentId}/answers`)
  .set('Authorization', auth).set('Idempotency-Key', key).send({ fit: 'partial', reasons: ['too_soft'], howNow: null, mode: 'volunteered' });
const del = (auth, clientId, qs = '') => request(app).delete(`/api/moments/by-client/${clientId}${qs}`).set('Authorization', auth);

describe('H-61 DELETE /api/moments/by-client/:clientId', () => {
  test('forget=true (default): the note, its rows, its tracks, its idempotency records and what it taught are gone; the user\'s other moment is untouched', async () => {
    const { userId, auth } = await makeUser();
    const a = await note(auth);
    const b = await note(auth);
    const key = crypto.randomUUID();
    expect((await answer(auth, a.momentId, key)).status).toBe(200);
    expect((await answer(auth, b.momentId)).status).toBe(200);
    expect(await LearningRow.countDocuments({ userId, momentId: a.momentId })).toBeGreaterThan(0);
    const bLearning = await LearningRow.countDocuments({ userId, momentId: b.momentId });

    const r = await del(auth, a.clientId);
    expect(r.status).toBe(204);
    expect(r.text).toBe('');
    expect(await Moment.exists({ _id: a.momentId })).toBeNull();
    expect(await MomentRow.countDocuments({ momentId: a.momentId })).toBe(0);
    expect(await MomentTracks.countDocuments({ momentId: a.momentId })).toBe(0);
    expect(await LearningRow.countDocuments({ momentId: a.momentId })).toBe(0);
    expect(await Moment.exists({ _id: b.momentId })).not.toBeNull();
    expect(await LearningRow.countDocuments({ userId, momentId: b.momentId })).toBe(bLearning);
    // its idempotency records went with it: the same key on the gone moment is a new request, answered "not found"
    expect((await answer(auth, a.momentId, key)).status).toBe(404);
  });

  test('forget=false keeps what the note taught, exactly as H-08 does', async () => {
    const { userId, auth } = await makeUser();
    const a = await note(auth);
    await answer(auth, a.momentId);
    const learned = await LearningRow.countDocuments({ userId, momentId: a.momentId });
    expect(learned).toBeGreaterThan(0);
    expect((await del(auth, a.clientId, '?forget=false')).status).toBe(204);
    expect(await Moment.exists({ _id: a.momentId })).toBeNull();
    expect(await LearningRow.countDocuments({ userId, momentId: a.momentId })).toBe(learned);
    expect((await del(auth, a.clientId, '?forget=maybe')).status).toBe(400);
  });

  test('idempotent: a repeat, and an id that was never saved, are 204 with the same empty answer', async () => {
    const { auth } = await makeUser();
    const a = await note(auth);
    const first = await del(auth, a.clientId);
    const again = await del(auth, a.clientId);
    const never = await del(auth, crypto.randomUUID());
    for (const r of [first, again, never]) { expect(r.status).toBe(204); expect(r.text).toBe(''); }
  });

  test('another account\'s clientId: the same 204 as an unknown id, nothing is deleted, and nothing in the answer tells them apart', async () => {
    const owner = await makeUser();
    const stranger = await makeUser();
    const mine = await note(owner.auth);
    const theirs = await del(stranger.auth, mine.clientId);
    const unknown = await del(stranger.auth, crypto.randomUUID());
    expect(theirs.status).toBe(204);
    expect(theirs.text).toBe(unknown.text);
    expect(Object.keys(theirs.headers).sort()).toEqual(Object.keys(unknown.headers).sort());
    expect(await Moment.exists({ _id: mine.momentId })).not.toBeNull(); // still the owner's
    expect((await del(owner.auth, mine.clientId)).status).toBe(204);
    expect(await Moment.exists({ _id: mine.momentId })).toBeNull();
  });

  test('the same clientId on two accounts: each account deletes only its own', async () => {
    const one = await makeUser();
    const two = await makeUser();
    const shared = crypto.randomUUID();
    const a = await note(one.auth, shared);
    const b = await note(two.auth, shared);
    expect(a.momentId).not.toBe(b.momentId);
    await del(one.auth, shared);
    expect(await Moment.exists({ _id: a.momentId })).toBeNull();
    expect(await Moment.exists({ _id: b.momentId })).not.toBeNull();
  });

  test('a malformed clientId is 400 BAD_REQUEST and reads nothing; no token is 401; an erase token is refused as H-08 refuses it', async () => {
    const { userId, auth } = await makeUser();
    const a = await note(auth);
    for (const bad of ['not-a-uuid', '123', 'x'.repeat(200), a.momentId]) {
      const r = await del(auth, encodeURIComponent(bad));
      expect(r.status).toBe(400);
      expect(r.body).toEqual({ code: 'BAD_REQUEST' });
    }
    expect((await request(app).delete(`/api/moments/by-client/${a.clientId}`)).status).toBe(401);
    const { signTyped } = require('../app/services/auth/typedTokens');
    const erase = signTyped('erase', { userId }, 600);
    const r = await request(app).delete(`/api/moments/by-client/${a.clientId}`).set('Authorization', `Bearer ${erase}`);
    expect(r.status).toBe(403);
    expect(await Moment.exists({ _id: a.momentId })).not.toBeNull();
  });

  test('a delete that arrives before its create deletes nothing, and the create after it still creates (the phone sends the delete after the create\'s answer)', async () => {
    const { auth } = await makeUser();
    const clientId = crypto.randomUUID();
    expect((await del(auth, clientId)).status).toBe(204);
    const made = await note(auth, clientId);
    expect(await Moment.exists({ _id: made.momentId })).not.toBeNull();
  });

  test('H-08 by momentId is unchanged next to it', async () => {
    const { auth } = await makeUser();
    const a = await note(auth);
    expect((await request(app).delete(`/api/moments/${a.momentId}`).set('Authorization', auth)).status).toBe(204);
    expect(await Moment.exists({ _id: a.momentId })).toBeNull();
  });
});
