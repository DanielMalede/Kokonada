'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-567 (owner ruling 2026-12-22: a withdrawal erases every heart-rate trace), the set engine's half. An accepted HR
// offer moves the rest of the line as a shift tagged `src:'hr'`: pending until its track comes, then folded into
// `lineShift`. On a health-consent withdrawal, track 4's setPort calls `eraseHrShifts({ userId })`: both kinds go,
// and the user's own steer presses stay exactly as they were. Real Mongo, the real engine and the real in-process
// live store; only Redis (absent) and Sentry are replaced.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_set_hr_shift_erasure'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
// A heart-rate shift applies only under the grant its set was built with (shadow.setHrShiftConsent.test.js).
async function playingSet(userId) {
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  return s.setId;
}
async function hrOffer(userId, setId, d) {
  setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId, setId, d, src: 'hr', kind: 'offer_accepted', offerId: `o${++req}` });
  await engine._drain();
}
const steer = (userId, setId, dir) => engine.steer({ userId, payload: { v: 3, setId, dir, reqId: `s${++req}`, msToTrackEnd: 60000 } });
const boundary = (userId, setId, toIndex) => engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } });
const state = (userId, setId) => live.get(engine.keyOf.live(userId, setId));
const r3 = (n) => Math.round(n * 1000) / 1000;

test('a boundary keeps a running total of the heart-rate part of the folded line', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId);
  expect((await state(userId, setId)).hrFolded).toBe(0);
  await hrOffer(userId, setId, -1);
  await steer(userId, setId, 'livelier');
  await steer(userId, setId, 'livelier');
  await boundary(userId, setId, 1);
  const s = await state(userId, setId);
  expect(s.pendingShifts).toEqual([]);
  expect(s.hrFolded).toBe(r3(-P.OFFER_STEP));
  expect(s.lineShift).toBe(r3(2 * P.STEER_STEP - P.OFFER_STEP));
});

test('eraseHrShifts removes the pending and the folded heart-rate shifts and keeps the user\'s own presses', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId);
  await hrOffer(userId, setId, -1);
  await steer(userId, setId, 'livelier');
  await boundary(userId, setId, 1); // folds one hr shift and one press
  await hrOffer(userId, setId, -1); // pending hr shift
  await steer(userId, setId, 'softer'); // pending press
  const before = await state(userId, setId);
  expect(before.pendingShifts.map((p) => p.src).sort()).toEqual(['hr', 'user']);
  expect(before.hrFolded).toBe(r3(-P.OFFER_STEP));

  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });

  const after = await state(userId, setId);
  expect(after.pendingShifts).toEqual([{ delta: -P.STEER_STEP, fromIndex: expect.any(Number), src: 'user' }]);
  expect(after.hrFolded).toBe(0);
  expect(after.lineShift).toBe(r3(P.STEER_STEP));
  expect(after.status).toBe('playing');
  expect(after.trackIndex).toBe(before.trackIndex);
  // The press made before the erasure folds on its own: nothing of the heart rate comes back.
  await boundary(userId, setId, 5);
  const end = await state(userId, setId);
  expect(end.lineShift).toBe(0);
  expect(end.hrFolded).toBe(0);
  // A second erasure finds nothing.
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
});

test('eraseHrShifts on a user with no playing set, or a set with no heart-rate shift, erases nothing and changes nothing but the neutral freeze (BE-877)', async () => {
  const { userId } = await makeUser();
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
  const setId = await playingSet(userId);
  await steer(userId, setId, 'softer');
  await boundary(userId, setId, 1);
  const before = await state(userId, setId);
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
  expect(await state(userId, setId)).toEqual({ ...before, playlistFrozen: true }); // after every withdrawal, so it tells of none
});

test('only the named user\'s set is touched', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const sa = await playingSet(a.userId);
  const sb = await playingSet(b.userId);
  await hrOffer(a.userId, sa, 1);
  await hrOffer(b.userId, sb, 1);
  const bBefore = await state(b.userId, sb);
  expect(await engine.eraseHrShifts({ userId: a.userId })).toEqual({ erased: 1 });
  expect((await state(a.userId, sa)).pendingShifts).toEqual([]);
  expect(await state(b.userId, sb)).toEqual(bBefore);
});

test('a live state written before hrFolded existed reads it as 0, and its heart-rate shifts still go', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId);
  await live.update(engine.keyOf.live(userId, setId), (cur) => {
    const rest = { ...cur };
    delete rest.hrFolded;
    return { ...rest, pendingShifts: [{ delta: P.OFFER_STEP, fromIndex: 1, src: 'hr' }] };
  }, 3600);
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  const s = await state(userId, setId);
  expect(s.pendingShifts).toEqual([]);
  expect(s.lineShift).toBe(0);
  expect(s.hrFolded).toBe(0);
});

test('the user id must be an account id, in the signature setPort calls (track 4)', async () => {
  await expect(engine.eraseHrShifts({ userId: { $ne: null } })).rejects.toThrow(/not a user id/);
  await expect(engine.eraseHrShifts({ userId: 'user-1' })).rejects.toThrow(/not a user id/);
  expect(engine.eraseHrShifts.length).toBe(1);
});
