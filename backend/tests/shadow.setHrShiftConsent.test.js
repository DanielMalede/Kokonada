'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// security-auditor on track 4 (BE-567): the setBus LINE_SHIFT handler applied a `src:'hr'` shift with no consent
// check, so an accepted heart-rate offer that arrived after a withdrawal still moved the set. A heart-rate shift now
// applies only while the user's current health grant is the one the set was built under (plan.consentGrantId), read
// from the same source as the set's offer token. The user's own presses are never gated. Real Mongo and the real
// consent records; only Redis (absent) and Sentry are replaced.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const ConsentRecord = require('../app/models/ConsentRecord');
const Moment = require('../app/models/Moment');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_hr_consent'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] }); };
const withdraw = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date() }); };

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  return s.setId;
}
async function hrOffer(userId, setId) {
  setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId, setId, d: -1, src: 'hr', kind: 'offer_accepted', offerId: `o${++req}` });
  await engine._drain();
}
const pending = async (userId, setId) => (await live.get(engine.keyOf.live(userId, setId))).pendingShifts;

test('under the grant the set was built with, a heart-rate shift applies', async () => {
  const { userId } = await makeUser();
  const g = await grant(userId);
  const setId = await playingSet(userId);
  expect(String((await Moment.findById(setId).lean()).plan.consentGrantId)).toBe(String(g._id));
  await hrOffer(userId, setId);
  expect(await pending(userId, setId)).toEqual([{ delta: -P.OFFER_STEP, fromIndex: 1, src: 'hr' }]);
});

test('after a withdrawal a late heart-rate shift is dropped, and a press still applies', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await withdraw(userId);
  await hrOffer(userId, setId);
  expect(await pending(userId, setId)).toEqual([]);
  const r = await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'p1', msToTrackEnd: 60000 } });
  expect(r.ok).toBe(true);
  expect(await pending(userId, setId)).toEqual([{ delta: -P.STEER_STEP, fromIndex: 1, src: 'user' }]);
});

test('after the grant changed (withdrawn, then granted again) a heart-rate shift of the old set is dropped', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await withdraw(userId);
  await grant(userId);
  await hrOffer(userId, setId);
  expect(await pending(userId, setId)).toEqual([]);
});

test('a set built with no grant takes no heart-rate shift', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId);
  expect((await Moment.findById(setId).lean()).plan.consentGrantId).toBeNull();
  await grant(userId);
  await hrOffer(userId, setId);
  expect(await pending(userId, setId)).toEqual([]);
});

// SEC-379-T3-6: the check and the write are two steps. A withdrawal (with its own erasure of the set's heart-rate
// traces) can land between them; the write that follows must not leave a heart-rate shift behind. The grant is read
// again after the write, and the shift is taken out when it moved.
describe('SEC-379-T3-6: a withdrawal between the grant check and the shift\'s write', () => {
  afterEach(() => jest.restoreAllMocks());

  async function raced(userId, setId, { erase }) {
    const realUpdate = live.update.bind(live);
    let armed = true;
    jest.spyOn(live, 'update').mockImplementation(async (...a) => {
      if (armed && a[0] === engine.keyOf.live(userId, setId)) {
        armed = false;
        await withdraw(userId);
        if (erase) await engine.eraseHrShifts({ userId });
      }
      return realUpdate(...a);
    });
    await hrOffer(userId, setId);
    jest.restoreAllMocks();
    return live.get(engine.keyOf.live(userId, setId));
  }

  test('with the withdrawal\'s erasure already run, no heart-rate shift is left pending', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    const s = await raced(userId, setId, { erase: true });
    expect(s.pendingShifts).toEqual([]);
    expect(s.hrFolded ?? 0).toBe(0);
  });

  test('before the erasure runs, still no heart-rate shift is left pending', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    const s = await raced(userId, setId, { erase: false });
    expect(s.pendingShifts).toEqual([]);
  });

  test('a press made before the race stays: only the heart-rate shift is taken out', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    expect((await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'p-race', msToTrackEnd: 60000 } })).ok).toBe(true);
    const s = await raced(userId, setId, { erase: true });
    expect(s.pendingShifts).toEqual([{ delta: -P.STEER_STEP, fromIndex: 1, src: 'user' }]);
  });

  test('control: with no withdrawal the shift stays', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    expect(await pending(userId, setId)).toEqual([{ delta: -P.OFFER_STEP, fromIndex: 1, src: 'hr' }]);
  });
});
