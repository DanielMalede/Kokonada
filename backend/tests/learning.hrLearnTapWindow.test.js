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
const sample = (userId, bpm, at, source = 'health_connect') => setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source, bpm, sampleAt: new Date(at).toISOString(), settled: true });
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
  const fold = jest.spyOn(engine, 'recordHrFollow');
  play(userId);
  expect(tap._held()).toBe(0);
  await boundary(userId, setId, 1);
  expect(fold).not.toHaveBeenCalled();
  // the live state's own TTL ran out at the same clock (setLenMin·60 + LIVE_SET_GRACE_S from its last write)
  expect(await live.get(engine.keyOf.live(userId, setId))).toBeNull();
});

test('RA-24: LIVE_SET_GRACE_S is the deadline\'s grace: halfway into it the window still folds', async () => {
  expect(P.LIVE_SET_GRACE_S).toBeGreaterThan(300);
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId, 20);
  clock += (20 * 60 + P.LIVE_SET_GRACE_S / 2) * 1000;
  play(userId);
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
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
  // RA-26 (architect ruling 2): a Health Connect sample is judged at offset 0, so the batch is refused on arrival
  expect(tap._held()).toBe(0);
  play(userId, { slope: -2 });
  expect(tap._held()).toBe(8);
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

// RA-23: the cutoff is server time and a strap sample's time is the phone's. The phone's clock offset is estimated
// from its live strap samples (the second-least arrival − sampleAt, RA-28), and a sample is judged at its time on
// the server's clock. Health Connect samples are judged at offset 0 (RA-26, architect ruling 2).
describe.each([[90], [-90]])('RA-23: a phone clock %p s off the server, on a strap', (skewS) => {
  const dev = (ms) => ms + skewS * 1000;
  function playSkewed(userId, slope = -2) {
    for (let i = 0; i < 8; i += 1) {
      clock += i === 0 ? 1000 : (120 / 7) * 1000;
      sample(userId, 90 + (slope * (120 * i) / 7) / 60, dev(clock), 'ble_strap');
    }
  }

  test('each track still folds once, and the earlier track\'s late tail does not count for the next', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    playSkewed(userId);
    await boundary(userId, setId, 1);
    expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
    const cut = clock;
    // the first track's tail arrives late (rising: -1 if it counted), dated in device time before the boundary
    for (let i = 0; i < 8; i += 1) sample(userId, 80 + i * 5, dev(cut - (8 - i) * 15000), 'ble_strap');
    expect(tap._held()).toBe(0);
    playSkewed(userId);
    await boundary(userId, setId, 2);
    expect(await hrLearn(userId, setId)).toEqual({ sum: 2, n: 2 });
  });
});

test('RA-23: a sample dated beyond HR_LEARN_MAX_SKEW_S in the future is dropped and moves no estimate', async () => {
  expect(P.HR_LEARN_MAX_SKEW_S).toBeGreaterThanOrEqual(90);
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  sample(userId, 200, clock + (P.HR_LEARN_MAX_SKEW_S + 1) * 1000, 'ble_strap');
  expect(tap._held()).toBe(0);
  play(userId, { slope: -2 });
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
});

test('RA-20: an older set_playing whose read resolves after a newer one\'s opens nothing; the newer window stands', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const older = await playingSet(userId);
  expect((await engine.end({ userId, payload: { v: 3, setId: older, reason: 'user_stopped' } })).ok).toBe(true);
  const real = momentRepo.findOwned;
  let release;
  const gate = new Promise((r) => { release = r; });
  let calls = 0;
  let othersOpen = 0;
  jest.spyOn(momentRepo, 'findOwned').mockImplementation(async (...a) => {
    calls += 1;
    if (calls === 1) {
      const m = await real(...a);
      await gate; // the older read is held until the newer set_playing has been read
      return m;
    }
    othersOpen += 1;
    try { return await real(...a); } finally { othersOpen -= 1; }
  });
  // a replayed set_playing of the older set, read first and answered last
  setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: String(userId), setId: older, plan: {} });
  const draft = await nextPlanRepo.getOrCreate(userId);
  const put = await nextPlanRepo.put(userId, draft.planVersion, { persistent: { setLenMin: 20, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: put.planVersion ?? draft.planVersion + 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  // every read after the held one (the newer set_playing's among them) has answered
  do await new Promise((r) => setTimeout(r, 5)); while (othersOpen > 0);
  await new Promise((r) => setTimeout(r, 5));
  release();
  await tap._drain();
  jest.restoreAllMocks();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  play(userId, { slope: -2 });
  expect(tap._held()).toBe(8);
  await boundary(userId, s.setId, 1);
  expect(await hrLearn(userId, s.setId)).toEqual({ sum: 1, n: 1 });
});

test('RA-25 / SEC-379-T3-7: no per-user bookkeeping outlives a set_playing read or a withdrawal', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (let i = 0; i < 5; i += 1) tap.forgetUser(`64b00000000000000000${String(1000 + i)}`);
  tap.forgetUser(userId);
  setBus.emit(setBus.EVENTS.SET_ENDED, { userId: String(userId), setId, reason: 'user_stopped' });
  await tap._drain();
  expect(tap._bookkeeping()).toBe(0);
});

// RA-28 (architect ruling 2): one strap sample dated ahead (here +200 s, inside HR_LEARN_MAX_SKEW_S) must not set the
// offset (the second-least lag is the offset once there are two), and the outlier itself goes at the boundary (its
// time on the server's clock is more than HR_LEARN_LEAD_S after it arrived).
describe.each([['first'], ['mid-track']])('RA-28: one strap sample dated 200 s ahead, %s', (where) => {
  function playStrap(userId, { aheadAt = -1 } = {}) {
    for (let i = 0; i < 8; i += 1) {
      clock += i === 0 ? 1000 : (120 / 7) * 1000;
      if (i === aheadAt) sample(userId, 200, clock + 200000, 'ble_strap');
      sample(userId, 90 + (-2 * (120 * i) / 7) / 60, clock, 'ble_strap');
    }
  }

  test('the track it falls in, and the normal track after it, each fold exactly once at +1', async () => {
    expect(P.HR_LEARN_LEAD_S).toBeGreaterThan(0);
    expect(P.HR_LEARN_LEAD_S).toBeLessThan(60);
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    playStrap(userId, { aheadAt: where === 'first' ? 0 : 4 });
    await boundary(userId, setId, 1);
    expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
    playStrap(userId);
    expect(tap._held()).toBe(8);
    await boundary(userId, setId, 2);
    expect(await hrLearn(userId, setId)).toEqual({ sum: 2, n: 2 });
  });
});

test('RA-26: a Health Connect sample is judged at offset 0 even when the strap gives an offset', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  // a strap on a phone clock 90 s behind: its offset is +90 s
  for (let i = 0; i < 8; i += 1) {
    clock += i === 0 ? 1000 : (120 / 7) * 1000;
    sample(userId, 90 + (-2 * (120 * i) / 7) / 60, clock - 90000, 'ble_strap');
  }
  const cut = clock;
  await boundary(userId, setId, 1);
  // a Health Connect record of the first track (rising: -1 if it counted), arriving 60 s after the boundary and
  // stamped by its own device 80 to 45 s before it: each lag (105 s or more) exceeds the strap's 90 s, so on the
  // strap's offset it would land after the boundary; at offset 0 it is late
  clock += 60000;
  for (let i = 0; i < 8; i += 1) sample(userId, 80 + i * 5, cut - 80000 + i * 5000);
  expect(tap._held()).toBe(0);
});

// ── #379 round 5 at 849ff75 (resilience RA-37 to RA-42; security SEC-379-T3-8, T3-10, T3-11, T3-12) ──────────────

// A. RA-37: the boundary judges a strap sample on the server's clock, so the slope must be computed on that clock too.
test('RA-37: strap then Health Connect in one track share the server clock in the slope', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const t0 = clock;
  for (let i = 0; i < 8; i += 1) {
    const s = 1 + 17 * i;
    clock = t0 + s * 1000;
    const strap = i < 4; // the phone's clock is 150 s ahead
    sample(userId, 90 - (2 * s) / 60, strap ? clock + 150000 : clock, strap ? 'ble_strap' : 'health_connect');
  }
  await boundary(userId, setId, 1);
  expect(await hrLearn(userId, setId)).toEqual({ sum: 1, n: 1 });
});

// C. RA-39 with SEC-379-T3-8: with a grantId, the window, hrLearn, the folded shift and the pending shifts go only
// for a set built under that grant; hrBias goes on the user's pending and live sets whatever their grant (it is
// learned from `hr` rows the erased grant's sets may have written).
describe.each([['the erased grant', true], ['a newer grant', false]])('RA-39: a set built under %s', (_n, own) => {
  test('its window, hrLearn and folded shift go only when the grant is its own; its hrBias goes either way', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    if (!own) await grant(userId);
    const setId = await playingSet(userId);
    play(userId);
    await boundary(userId, setId, 1);
    play(userId);
    expect(tap._held()).toBe(8);
    const key = engine.keyOf.live(userId, setId);
    await live.update(key, (c) => ({ ...c, hrBias: -0.05, hrFolded: -0.1, lineShift: -0.1 }), 3600);
    if (own) await grant(userId);
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id) })).toEqual({ erased: own ? 1 : 0 });
    const s = await live.get(key);
    expect(tap._held()).toBe(own ? 0 : 8);
    expect(s.hrLearn).toEqual(own ? { sum: 0, n: 0 } : { sum: 1, n: 1 });
    expect([s.hrBias, s.hrFolded, s.lineShift]).toEqual(own ? [0, 0, 0] : [0, -0.1, -0.1]);
  });

  test('a pending set\'s hrBias goes whatever its grant', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    if (!own) await grant(userId);
    await nextPlanRepo.getOrCreate(userId);
    const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
    expect(s.ok).toBe(true);
    await live.update(engine.keyOf.pending(userId, s.setId), (p) => ({ ...p, hrBias: -0.05 }), P.PENDING_SET_TTL_S);
    if (own) await grant(userId);
    expect(await engine.eraseHrShifts({ userId, grantId: String(g1._id) })).toEqual({ erased: own ? 1 : 0 });
    expect((await engine.pendingOf(userId, s.setId)).hrBias).toBe(0);
  });
});

// D. RA-40: the timer itself runs the sweep, every 60 s (liveStore's own 60 s sweep may be captured too; harmless).
test('RA-40: the timer itself runs the sweep, every 60 s', async () => {
  const spy = jest.spyOn(global, 'setInterval');
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  clock += 1000;
  sample(userId, 80, clock);
  expect(tap._held()).toBe(1);
  const sweeps = spy.mock.calls.filter(([, ms]) => ms === 60000).map(([fn]) => fn);
  expect(sweeps.length).toBeGreaterThan(0);
  clock += (20 * 60 + P.LIVE_SET_GRACE_S) * 1000 + 1;
  sweeps.forEach((fn) => fn());
  expect(tap._held()).toBe(0);
});

// RA-42: a grantId erasure frees only that grant's window, and frees it even when the live key is already gone.
describe('RA-42: forgetUser is scoped in the grantId form', () => {
  test('a G2 set that opens while G1\'s erasure reads the moment keeps its window', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const s1 = await playingSet(userId);
    play(userId);
    await grant(userId); // G2 replaces G1
    const real = momentRepo.findOwned;
    let armed = true;
    let s2 = null;
    jest.spyOn(momentRepo, 'findOwned').mockImplementation(async (...a) => {
      if (!armed) return real(...a);
      armed = false;
      const m = await real(...a);
      expect((await engine.end({ userId, payload: { v: 3, setId: s1, reason: 'user_stopped' } })).ok).toBe(true);
      const d = await nextPlanRepo.getOrCreate(userId);
      const st = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: d.planVersion }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps });
      expect((await engine.playing({ userId, payload: { v: 3, setId: st.setId } })).ok).toBe(true);
      await tap._drain();
      s2 = st.setId;
      play(userId);
      return m;
    });
    await engine.eraseHrShifts({ userId, grantId: String(g1._id) });
    expect(s2).not.toBeNull();
    expect(tap._held()).toBe(8);
    await boundary(userId, s2, 1);
    expect(await hrLearn(userId, s2)).toEqual({ sum: 1, n: 1 });
  });

  test('with the live key already gone, G1\'s erasure still frees G1\'s window', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const setId = await playingSet(userId);
    play(userId);
    expect(tap._held()).toBe(8);
    await live.del(engine.keyOf.live(userId, setId));
    await engine.eraseHrShifts({ userId, grantId: String(g1._id) });
    expect(tap._held()).toBe(0);
  });

  test('forgetUser(userId, { setId }) frees only that set\'s window', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    play(userId);
    tap.forgetUser(userId, { setId: '64b000000000000000000001' });
    expect(tap._held()).toBe(8);
    tap.forgetUser(userId, { setId });
    expect(tap._held()).toBe(0);
  });

  test('forgetUser(userId, { grantId }) during set_playing\'s read opens no window of that grant', async () => {
    const { userId } = await makeUser();
    const g1 = await grant(userId);
    const real = momentRepo.findOwned;
    jest.spyOn(momentRepo, 'findOwned').mockImplementation(async (...a) => {
      const m = await real(...a);
      tap.forgetUser(userId, { grantId: String(g1._id).toUpperCase() });
      return m;
    });
    await playingSet(userId);
    jest.restoreAllMocks();
    jest.spyOn(Date, 'now').mockImplementation(() => clock);
    play(userId);
    expect(tap._held()).toBe(0);
    expect(tap._bookkeeping()).toBe(0);
  });
});

// SEC-379-T3-11: the first track's cutoff is the later of the opening minus HR_LEARN_OPEN_LAG_S and the grant's own
// grantedAt: a sample taken before the user granted is never held.
test('SEC-379-T3-11: a Health Connect sample dated before the grant was given is dropped', async () => {
  const { userId } = await makeUser();
  const g = await grant(userId);
  const at = g.grantedAt.getTime();
  await playingSet(userId);
  clock += 2000;
  sample(userId, 80, at - 1000);
  expect(tap._held()).toBe(0);
  sample(userId, 80, at + 1000);
  expect(tap._held()).toBe(1);
});

// SEC-379-T3-12: a push refused for lack of consent also forgets the tap's window (nothing sensed stays in memory
// without a current grant).
test('SEC-379-T3-12: a biometric_push refused for lack of consent forgets the tap\'s window', async () => {
  // eslint-disable-next-line global-require
  const handler = require('../app/sockets/biometricHandler');
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  play(userId);
  expect(tap._held()).toBe(8);
  clock += 5;
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(clock) });
  const handlers = new Map();
  handler.registerBiometricHandler({ id: 'sock-t3-12', data: { user: { _id: userId }, wire: 3 }, on: (ev, fn) => handlers.set(ev, fn), emit: () => {} });
  await handlers.get('biometric_push')({ source: 'ble_strap', raw: { bpm: 80, sampleAt: new Date(clock).toISOString(), settled: true } });
  expect(tap._held()).toBe(0);
  expect(tap._bookkeeping()).toBe(0);
});

// RA-41 (pin): a phone clock step of 60 s either way in the middle of a strap track folds the right sign or nothing,
// never the wrong sign.
describe.each([[60], [-60]])('RA-41: the phone clock steps %p s in mid-track', (stepS) => {
  test('the track folds the right sign or nothing', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    for (let i = 0; i < 8; i += 1) {
      clock += i === 0 ? 1000 : (120 / 7) * 1000;
      sample(userId, 90 + (-2 * (120 * i) / 7) / 60, i < 4 ? clock : clock + stepS * 1000, 'ble_strap');
    }
    await boundary(userId, setId, 1);
    const l = await hrLearn(userId, setId);
    expect(l.n === 0 || l.sum > 0).toBe(true);
  });
});
