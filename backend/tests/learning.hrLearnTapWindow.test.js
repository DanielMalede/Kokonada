'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// #379 round at 9b1639b (RA-9 to RA-12, RA-10's race, SEC-379-T3-3, SEC-379-T3-4, architect R2a/R2c): the learning
// tap's window has edges in time and in position. Real Mongo, the real consent records, the real engine and setBus;
// Redis (absent) and Sentry replaced; the clock is a virtual one the test moves (Date.now), so sample times are real
// device times relative to it.
//  - RA-9: a window dies at its set's deadline, now + (setLenMin·60 + LIVE_SET_GRACE_S) s from set_playing;
//  - RA-10: a follow whose write raced a withdrawal is undone (the grant is read again after the write), and a
//    forgetUser during set_playing's read leaves no window (a per-user erase epoch);
//  - RA-11: a sample dated at or before the window's cutoff is late and dropped: the boundary time for a later track,
//    the opening minus HR_LEARN_OPEN_LAG_S for the first;
//  - RA-12: a repeated or older boundary folds nothing;
//  - SEC-379-T3-3: a failing read raises no unhandled rejection.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const momentRepo = require('../app/repositories/momentRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
const realNow = Date.now.bind(Date);
let clock;
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_learning_hr_tap_window'); });
afterAll(async () => stop());
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });

const grant = async (userId) => { clock += 5; return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(clock), dataCategories: ['heart_rate'] }); };

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId, setLenMin = 20) {
  await nextPlanRepo.getOrCreate(userId);
  await nextPlanRepo.put(userId, 0, { persistent: { setLenMin, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  return s.setId;
}
const sample = (userId, bpm, at) => setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'health_connect', bpm, sampleAt: new Date(at).toISOString(), settled: true });
// One track on the virtual clock: 8 samples over 120 s at `slope` bpm/min, each dated when it is taken, the first
// a second after the track began.
function play(userId, { slope = -2 } = {}) {
  for (let i = 0; i < 8; i += 1) {
    clock += i === 0 ? 1000 : (120 / 7) * 1000;
    sample(userId, 90 + (slope * (120 * i) / 7) / 60, clock);
  }
}
async function boundary(userId, setId, toIndex) {
  await engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } });
  await tap._drain();
  await engine._drain();
}
const hrLearn = async (userId, setId) => (await live.get(engine.keyOf.live(userId, setId))).hrLearn;

test('RA-9: past its deadline a window holds nothing and folds nothing', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId, 20);
  clock += (20 * 60 + P.LIVE_SET_GRACE_S) * 1000 + 1;
  play(userId);
  expect(tap._held()).toBe(0);
  await boundary(userId, setId, 1);
  // the live state's own TTL ran out at the same clock: nothing is left to fold into either way
  const s = await live.get(engine.keyOf.live(userId, setId));
  expect(s == null || s.hrLearn.n === 0).toBe(true);
});

test('RA-9: just inside the deadline the window still counts', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId, 20);
  clock += (20 * 60) * 1000 - 200000;
  play(userId);
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
});

test('RA-11: on the first track, samples older than the opening by more than HR_LEARN_OPEN_LAG_S are dropped', async () => {
  expect(P.HR_LEARN_OPEN_LAG_S).toBeGreaterThan(0);
  const { userId } = await makeUser();
  await grant(userId);
  const opened = clock;
  const setId = await playingSet(userId);
  // a Health Connect batch from before the set: rising, which would read as -1
  for (let i = 0; i < 8; i += 1) sample(userId, 80 + i * 4, opened - P.HR_LEARN_OPEN_LAG_S * 1000 - (8 - i) * 15000);
  sample(userId, 80, opened - P.HR_LEARN_OPEN_LAG_S * 1000); // at the cutoff: late too
  expect(tap._held()).toBe(0);
  play(userId, { slope: -2 });
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
});

test('RA-11: a late batch dated before the boundary never counts for the next track', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  play(userId, { slope: -2 });
  const cut = clock;
  await boundary(userId, setId, 1);
  // the first track's tail arrives late (rising, -1 if it counted), dated before and at the boundary
  for (let i = 0; i < 8; i += 1) sample(userId, 80 + i * 5, cut - (8 - i) * 15000);
  sample(userId, 80, cut);
  expect(tap._held()).toBe(0);
  play(userId, { slope: -2 });
  await boundary(userId, setId, 2);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 2, n: 2 });
});

test('RA-12: a repeated or an older boundary folds nothing and keeps the window', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  play(userId);
  await boundary(userId, setId, 1);
  play(userId);
  await boundary(userId, setId, 1); // a repeat
  await boundary(userId, setId, 0); // an older one
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
  expect(tap._held()).toBe(8); // the second track's samples wait for a newer boundary
  await boundary(userId, setId, 2);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 2, n: 2 });
});

test('RA-10: a withdrawal between the grant check and the write leaves no follow', async () => {
  const { userId } = await makeUser();
  const g = await grant(userId);
  const setId = await playingSet(userId);
  const real = ConsentRecord.latestFor.bind(ConsentRecord);
  const realUpdate = live.update.bind(live);
  let written = false;
  // every read after the follow's write sees the grant withdrawn, as if the withdrawal landed during the write
  jest.spyOn(live, 'update').mockImplementation(async (...a) => { const r = await realUpdate(...a); written = true; return r; });
  jest.spyOn(ConsentRecord, 'latestFor').mockImplementation(async (...a) => (written
    ? { _id: g._id, userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(clock) }
    : real(...a)));
  expect(await engine.recordHrFollow({ userId, setId, follow: 1 })).toEqual({ recorded: 0 });
  expect(written).toBe(true);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 0, n: 0 });
});

test('RA-10: a forgetUser during set_playing\'s read leaves no window (the erase epoch)', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const real = momentRepo.findOwned;
  jest.spyOn(momentRepo, 'findOwned').mockImplementation(async (...a) => {
    const m = await real(...a);
    tap.forgetUser(userId);
    return m;
  });
  const setId = await playingSet(userId);
  jest.restoreAllMocks();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  play(userId);
  expect(tap._held()).toBe(0);
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 0, n: 0 });
});

test('SEC-379-T3-3: a failing read in the tap raises no unhandled rejection', async () => {
  const seen = [];
  const onUnhandled = (r) => seen.push(r);
  process.on('unhandledRejection', onUnhandled);
  try {
    jest.spyOn(momentRepo, 'findOwned').mockRejectedValue(new Error('store down'));
    setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: '64b0000000000000000000c1', setId: '64b0000000000000000000c2', plan: {} });
    await tap._drain().catch(() => {});
    await new Promise((r) => setTimeout(r, 30));
    expect(seen).toEqual([]);
    expect(tap._held()).toBe(0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('SEC-379-T3-3: a failing engine step raises no unhandled rejection either', async () => {
  const seen = [];
  const onUnhandled = (r) => seen.push(r);
  process.on('unhandledRejection', onUnhandled);
  try {
    jest.spyOn(live, 'get').mockRejectedValue(new Error('store down'));
    setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId: '64b0000000000000000000c1', setId: '64b0000000000000000000c2', d: -1, src: 'hr', kind: 'offer_accepted', offerId: 'o' });
    await engine._drain().catch(() => {});
    await new Promise((r) => setTimeout(r, 30));
    expect(seen).toEqual([]);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});
