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

// RA-31 (architect ruling 4): currentGrantId answers null on a store error as on a withdrawal; unknown means no. A
// failed consent read after the shift's write removes the set's heart-rate shifts, and the user's press stays.
test('RA-31: a consent read that fails after the shift\'s write removes the set\'s hr shifts; the press stays', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  expect((await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'p-ra31', msToTrackEnd: 60000 } })).ok).toBe(true);
  const realUpdate = live.update.bind(live);
  const realLatest = ConsentRecord.latestFor.bind(ConsentRecord);
  let written = false;
  // armed on the write, not on a call count (one currentGrantId makes two latestFor reads)
  jest.spyOn(live, 'update').mockImplementation(async (...a) => {
    const r = await realUpdate(...a);
    if (a[0] === engine.keyOf.live(userId, setId)) written = true;
    return r;
  });
  jest.spyOn(ConsentRecord, 'latestFor').mockImplementation(async (...a) => {
    if (written) throw new Error('store down');
    return realLatest(...a);
  });
  await hrOffer(userId, setId);
  jest.restoreAllMocks();
  expect(written).toBe(true);
  expect(await pending(userId, setId)).toEqual([{ delta: -P.STEER_STEP, fromIndex: 1, src: 'user' }]);
});

// ARCH-2 (architect, #379 at 948d92e): a withdrawal of an older grant that a newer one replaced must still clear the
// traces of a set built under the older grant. eraseHrShifts takes an optional grantId and then acts only on a set
// whose plan.consentGrantId is that grant; without it, as before.
describe('ARCH-2: eraseHrShifts({ userId, grantId })', () => {
  test('a set built under G1, then G2 granted, then G1\'s erasure: the set\'s hr traces go', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    expect(await pending(userId, setId)).toHaveLength(1);
    await grant(userId); // G2 replaces G1
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id) })).toEqual({ erased: 1 });
    expect(await pending(userId, setId)).toEqual([]);
  });

  test('a set built under G2 keeps its hr traces when G1 is erased', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    await grant(userId); // G2
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id) })).toEqual({ erased: 0 });
    expect(await pending(userId, setId)).toEqual([{ delta: -P.OFFER_STEP, fromIndex: 1, src: 'hr' }]);
  });

  test('without a grantId it acts on the set whatever its grant, as before', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
    expect(await pending(userId, setId)).toEqual([]);
  });

  test.each([['a non-id string', 'nope'], ['an object', { $ne: null }], ['a number', 1]])('a grantId that is %s throws and erases nothing', async (_n, grantId) => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    await expect(engine.eraseHrShifts({ userId, grantId })).rejects.toThrow(/grant id/);
    expect(await pending(userId, setId)).toHaveLength(1);
  });
});

// ── #379 round 5 at 849ff75 ──────────────────────────────────────────────────────────────────────────────────────

const startPayload = () => ({ v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });

// B. RA-38 / SEC-379-T3-9: an erasure that runs while set_playing is in flight finds no pending id and no live key;
// the live state must not then take the pending set's hrBias. Nothing reads hrBias in the live state, so it is no
// longer copied there.
test('RA-38: a withdrawal while set_playing is in flight leaves no hrBias in the live set', async () => {
  const momentRepo = require('../app/repositories/momentRepo');
  const { userId } = await makeUser();
  await grant(userId);
  const s = await engine.start({ userId, payload: startPayload(), deps });
  await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, hrBias: -0.05 }), P.PENDING_SET_TTL_S);
  const real = momentRepo.createSetMoment;
  jest.spyOn(momentRepo, 'createSetMoment').mockImplementationOnce(async (...a) => {
    await withdraw(userId);
    await engine.eraseHrShifts({ userId });
    return real(...a);
  });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  jest.restoreAllMocks();
  expect((await live.get(engine.keyOf.live(userId, s.setId))).hrBias ?? 0).toBe(0);
});

// RA-38, set_start's half: an erasure that runs between set_start's grant read and its pending write finds no
// pending id; set_start reads the grant again after the write and drops the hrBias when the grant moved.
test('RA-38: a withdrawal between set_start\'s grant read and its pending write leaves no hrBias', async () => {
  const ledger = require('../app/services/learning/ledger');
  const { userId } = await makeUser();
  await grant(userId);
  jest.spyOn(ledger, 'energyBias').mockImplementationOnce(async () => ({ bias: 0, hrBias: -0.05 }));
  // the withdrawal and its erasure land just before the pending set is written
  const realSet = live.set.bind(live);
  const prefix = engine.keyOf.pending(userId, '');
  let erasedBefore = null;
  jest.spyOn(live, 'set').mockImplementation(async (k, ...a) => {
    if (erasedBefore == null && String(k).startsWith(prefix)) {
      await withdraw(userId);
      erasedBefore = await engine.eraseHrShifts({ userId });
    }
    return realSet(k, ...a);
  });
  const s = await engine.start({ userId, payload: startPayload(), deps });
  expect(erasedBefore).toEqual({ erased: 0 });
  jest.restoreAllMocks();
  expect(s.ok).toBe(true);
  expect((await engine.pendingOf(userId, s.setId)).hrBias).toBe(0);
});

test('RA-38 control: with the grant unchanged, set_start keeps its hrBias', async () => {
  const ledger = require('../app/services/learning/ledger');
  const { userId } = await makeUser();
  await grant(userId);
  jest.spyOn(ledger, 'energyBias').mockImplementationOnce(async () => ({ bias: 0, hrBias: -0.05 }));
  const s = await engine.start({ userId, payload: startPayload(), deps });
  jest.restoreAllMocks();
  expect((await engine.pendingOf(userId, s.setId)).hrBias).toBe(-0.05);
});

// SEC-379-T3-10: the grant id is compared lower-cased, and a plan or Moment that cannot be read counts as built
// under the erased grant (fail toward erasure).
describe('SEC-379-T3-10: eraseHrShifts({ userId, grantId }) matching', () => {
  test('an upper-case grantId names the same grant', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id).toUpperCase() })).toEqual({ erased: 1 });
    expect(await pending(userId, setId)).toEqual([]);
  });

  test.each([
    ['a Moment read that fails', () => Promise.reject(new Error('store down'))],
    ['no Moment', () => Promise.resolve(null)],
    ['a Moment with no plan', () => Promise.resolve({ plan: null })],
  ])('%s counts as a match', async (_n, read) => {
    const momentRepo = require('../app/repositories/momentRepo');
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const setId = await playingSet(userId);
    await hrOffer(userId, setId);
    jest.spyOn(momentRepo, 'findOwned').mockImplementationOnce(read);
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id) })).toEqual({ erased: 1 });
    jest.restoreAllMocks();
    expect(await pending(userId, setId)).toEqual([]);
  });
});
