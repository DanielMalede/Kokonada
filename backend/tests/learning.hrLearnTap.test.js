'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-583 T3 · the heart-rate learning tap. Real Mongo, the real consent records, the real set engine and setBus; only
// Redis (absent: the in-process live store) and Sentry are replaced. The tap holds one track's samples in process
// (owner A2), and at the track's boundary folds its follow into the live state's hrLearn {sum, n} through
// setEngine.recordHrFollow, which admits it only under the grant the set was built with. Behind HR_LEARNING_ENABLED.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const P = require('../app/services/set/params');
const tap = require('../app/services/learning/hrLearnTap');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_learning_hr_tap'); });
afterAll(async () => stop());
// RA-11: a sample counts only when dated after its window's cutoff, so samples are dated on a virtual clock the
// helpers move forward as a track plays (Date.now; `new Date()` with no argument still reads the real clock).
const realNow = Date.now.bind(Date);
let clock;
beforeEach(() => {
  live._resetMemory();
  tap._reset();
  process.env.HR_LEARNING_ENABLED = 'true';
  clock = realNow();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});
afterEach(() => { jest.restoreAllMocks(); delete process.env.HR_LEARNING_ENABLED; });

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId, consentVersion = CURRENT_CONSENT_VERSION) => {
  await tick();
  // the grant's time is the server's clock, which here is the virtual one (SEC-379-T3-11 compares the two)
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion, status: 'granted', grantedAt: new Date(Date.now()), dataCategories: ['heart_rate'] });
};
const withdraw = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date() }); };

const deps = { resolveProvider: async () => 'spotify' };
let req = 0;
async function playingSet(userId, { dir = 'down', contextKey = null, noLearn = false } = {}) {
  await nextPlanRepo.getOrCreate(userId);
  await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir, styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn } });
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 1 }, taps: [{ x: 0.1, y: 0.1 }], contextKey, lang: 'he' }, deps });
  expect(s.ok).toBe(true);
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await tap._drain();
  return s.setId;
}
// One track: n samples over 120 s at `slope` bpm/min, then the boundary into the next track.
async function track(userId, setId, toIndex, { slope = -2, n = 8, bpm0 = 90 } = {}) {
  const t0 = clock + 1000; // the track's first sample, a second after it began
  for (let i = 0; i < n; i += 1) {
    const s = (120 * i) / (n - 1);
    clock = t0 + s * 1000;
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 'sock', source: 'ble_strap', bpm: bpm0 + (slope * s) / 60, sampleAt: new Date(clock).toISOString(), settled: true });
  }
  expect((await engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural' } })).ok).toBe(true);
  await tap._drain();
  await engine._drain();
}
const stateOf = async (userId, setId) => live.get(engine.keyOf.live(userId, setId));

test('under the set\'s own grant, each track\'s follow folds into hrLearn {sum, n}; the line, the shifts and the moment rows are untouched', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const before = await stateOf(userId, setId);
  expect(before.hrLearn).toEqual({ sum: 0, n: 0 });
  await track(userId, setId, 1, { slope: -2 }); // falling under "down": +1
  await track(userId, setId, 2, { slope: -1 }); // +0.5
  await track(userId, setId, 3, { slope: 2 }); // rising under "down": -1
  const after = await stateOf(userId, setId);
  expect(after.hrLearn).toEqual({ sum: 0.5, n: 3 });
  const { hrLearn: _a, trackIndex: _t, boundaryAt: _c, ...restAfter } = after; // boundaryAt: when the last boundary was stored
  const { hrLearn: _b, trackIndex: _u, ...restBefore } = before;
  expect(restAfter).toEqual(restBefore);
  expect(after.lineShift).toBe(0);
  expect(after.pendingShifts).toEqual([]);
});

test('the window is per track: samples before a boundary never count for the next track', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await track(userId, setId, 1, { slope: -2 });
  // the next track has too few samples of its own; the previous ones are gone
  await track(userId, setId, 2, { n: P.HR_LEARN_MIN_SAMPLES - 1 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 1, n: 1 });
});

// RA-16: each lock of the kill switch on its own, so one cannot hide another's absence.
describe('the kill switch, lock by lock', () => {
  const sampleNow = (userId) => { clock += 1000; setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date(clock).toISOString(), settled: true }); };

  test('off at set_playing: no window is opened, even when it is switched on after', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    delete process.env.HR_LEARNING_ENABLED;
    const setId = await playingSet(userId);
    process.env.HR_LEARNING_ENABLED = 'true';
    sampleNow(userId);
    expect(tap._held()).toBe(0);
    await track(userId, setId, 1);
    expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  });

  test('off while samples arrive: none is held', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    await playingSet(userId);
    delete process.env.HR_LEARNING_ENABLED;
    sampleNow(userId);
    expect(tap._held()).toBe(0);
    process.env.HR_LEARNING_ENABLED = 'true';
    sampleNow(userId);
    expect(tap._held()).toBe(1);
  });

  test('off at the boundary: the window is dropped and nothing is folded', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    const recordSpy = jest.spyOn(engine, 'recordHrFollow');
    const t0 = clock + 1000;
    for (let i = 0; i < 8; i += 1) { clock = t0 + i * 17000; setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 90 - i, sampleAt: new Date(clock).toISOString(), settled: true }); }
    delete process.env.HR_LEARNING_ENABLED;
    await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } });
    await tap._drain();
    expect(recordSpy).not.toHaveBeenCalled();
    expect(tap._held()).toBe(0);
    expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  });

  test('off at recordHrFollow itself: nothing is written', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId);
    delete process.env.HR_LEARNING_ENABLED;
    expect(await engine.recordHrFollow({ userId, setId, follow: 0.5 })).toEqual({ recorded: 0 });
    expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  });
});

// RA-17: a live state written before hrLearn and hrBias existed (an older deploy's set still playing).
test('a live state with no hrLearn or hrBias: a follow folds from zero, the erase clears it, the end writes no hr row', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await live.update(engine.keyOf.live(userId, setId), (cur) => {
    const { hrLearn: _l, hrBias: _b, ...old } = cur;
    return old;
  }, 3600);
  const old = await stateOf(userId, setId);
  expect(old).not.toHaveProperty('hrLearn');
  expect(old).not.toHaveProperty('hrBias');
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
  expect(await engine.recordHrFollow({ userId, setId, follow: 0.5 })).toEqual({ recorded: 1 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0.5, n: 1 });
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  await live.update(engine.keyOf.live(userId, setId), (cur) => {
    const { hrLearn: _l, hrBias: _b, ...o } = cur;
    return o;
  }, 3600);
  expect((await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } })).ok).toBe(true);
  expect(await require('../app/models/LearningRow').countDocuments({ userId, kind: 'hr' })).toBe(0);
});

test('no grant, a withdrawal, a newer grant, or a grant on an older consent version: nothing is recorded (T0)', async () => {
  const cases = [
    async () => ({}),
    async (userId) => { await grant(userId); return { after: () => withdraw(userId) }; },
    async (userId) => { await grant(userId); return { after: async () => { await withdraw(userId); await grant(userId); } }; },
    async (userId) => { await grant(userId, CURRENT_CONSENT_VERSION - 1); return {}; },
  ];
  for (const setup of cases) {
    const { userId } = await makeUser();
    const { after } = await setup(userId);
    const setId = await playingSet(userId);
    if (after) await after();
    await track(userId, setId, 1);
    expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  }
});

test('only a down or up set, with no context or resting, is ever watched; a noLearn set never', async () => {
  for (const opts of [{ dir: 'auto' }, { dir: 'down', contextKey: 'walking' }, { dir: 'up', contextKey: 'running' }, { dir: 'down', noLearn: true }]) {
    const { userId } = await makeUser();
    await grant(userId);
    const setId = await playingSet(userId, opts);
    await track(userId, setId, 1);
    expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  }
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId, { dir: 'up', contextKey: 'resting' });
  await track(userId, setId, 1, { slope: 2 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 1, n: 1 });
});

test('a paused stretch drops its samples; a sample of another user, or while no set plays, is never held', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  const other = (await makeUser()).userId;
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: other, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date().toISOString(), settled: true });
  expect(tap._held()).toBe(0);
  await engine.playback({ userId, payload: { v: 3, setId, state: 'paused', at: new Date().toISOString() } });
  await track(userId, setId, 1);
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0, n: 0 });
  await engine.playback({ userId, payload: { v: 3, setId, state: 'playing', at: new Date().toISOString() } });
  await track(userId, setId, 2, { slope: -2 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 1, n: 1 });
});

test('the end of a set, or a withdrawal\'s eraseHrShifts, drops the in-process window', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  await playingSet(userId);
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date().toISOString(), settled: true });
  expect(tap._held()).toBe(1);
  await engine.eraseHrShifts({ userId });
  expect(tap._held()).toBe(0);
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date().toISOString(), settled: true });
  expect(tap._held()).toBe(0);

  const u2 = (await makeUser()).userId;
  await grant(u2);
  const s2 = await playingSet(u2);
  setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: u2, socketId: 's', source: 'ble_strap', bpm: 80, sampleAt: new Date().toISOString(), settled: true });
  expect(tap._held()).toBe(1);
  await engine.end({ userId: u2, payload: { v: 3, setId: s2, reason: 'user_stopped' } });
  expect(tap._held()).toBe(0);
});

test('recordHrFollow refuses a value outside [-1, 1], a set that is not playing, and another user\'s set', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  for (const follow of [NaN, 2, -1.5, '0.5', null]) {
    expect(await engine.recordHrFollow({ userId, setId, follow })).toEqual({ recorded: 0 });
  }
  const other = (await makeUser()).userId;
  await grant(other);
  expect(await engine.recordHrFollow({ userId: other, setId, follow: 0.5 })).toEqual({ recorded: 0 });
  expect(await engine.recordHrFollow({ userId, setId, follow: 0.5 })).toEqual({ recorded: 1 });
  expect((await stateOf(userId, setId)).hrLearn).toEqual({ sum: 0.5, n: 1 });
});
