'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// DEC-208, DEC-209, DEC-213 · S-01…S-08 at the engine, against a real Mongo and the real live store (its
// in-process mode; set.liveStore.test.js proves the Redis mode keeps the same semantics):
// - set_start builds a frozen snapshot into a pending set, creates no Moment and consumes nothing;
// - set_playing creates the Moment and consumes the one-shot choices by compare-and-clear;
// - an edit of the next set never touches the playing one;
// - "רך יותר / חי יותר" shifts the rest of the line from the next track, capped; a steer row is written;
// - a boundary applies due shifts; its cause is never stored;
// - set_end writes the learning rows unless noLearn, and nothing after it is accepted;
// - a heart-rate sample never moves the set.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const setBus = require('../app/services/set/setBus');
const live = require('../app/services/set/liveStore');
const P = require('../app/services/set/params');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const Moment = require('../app/models/Moment');
const MomentRow = require('../app/models/MomentRow');
const LearningRow = require('../app/models/LearningRow');

jest.setTimeout(120000);

let stop;
beforeAll(async () => { stop = await startMongo('kokonada_set_engine'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
let reqSeq = 0;
const startPayload = (over = {}) => ({
  v: 3, reqId: ++reqSeq, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.4, y: -0.3 }],
  contextKey: 'walking', lang: 'he', ...over,
});

async function playingSet(userId, over = {}) {
  const s = await engine.start({ userId, payload: startPayload(over), deps });
  expect(s.ok).toBe(true);
  const p = await engine.playing({ userId, payload: { v: 3, setId: s.setId, startedAt: new Date().toISOString() } });
  expect(p.ok).toBe(true);
  return s.setId;
}

describe('set_start (S-01)', () => {
  test('builds the snapshot into a pending set; creates no Moment; consumes nothing', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 20, dir: 'up', styles: ['jazz'], excludeStyles: [] }, oneShot: { styles: ['rock'], noLearn: true } });
    const r = await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 1 } }), deps });
    expect(r).toMatchObject({ ok: true });
    expect(typeof r.setId).toBe('string');
    expect(r.plan).toMatchObject({ setLenMin: 20, dir: 'up', styles: ['rock'], noLearn: true, fitAskDrawn: false });
    expect(r.plan).not.toHaveProperty('consentGrantId');
    expect(await Moment.countDocuments({ userId })).toBe(0);
    expect((await nextPlanRepo.getOrCreate(userId)).oneShot).toEqual({ styles: ['rock'], noLearn: true });
  });

  test('a stale planVersion is PLAN_VERSION_CONFLICT; a repeat reqId answers the first ack', async () => {
    const { userId } = await makeUser();
    expect(await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 7 } }), deps }))
      .toEqual({ ok: false, code: 'PLAN_VERSION_CONFLICT' });
    const p = startPayload();
    const a = await engine.start({ userId, payload: p, deps });
    const b = await engine.start({ userId, payload: p, deps });
    expect(b).toEqual({ ...a, duplicate: true });
  });

  test('refusals: no provider, bad payloads, a closed context list', async () => {
    const { userId } = await makeUser();
    expect(await engine.start({ userId, payload: startPayload(), deps: { ...deps, resolveProvider: async () => null } }))
      .toEqual({ ok: false, code: 'NO_PROVIDER' });
    expect(await engine.start({ userId, payload: startPayload({ v: 2 }), deps })).toEqual({ ok: false, code: 'UNSUPPORTED_VERSION' });
    expect(await engine.start({ userId, payload: startPayload({ contextKey: 'winding down' }), deps })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(await engine.start({ userId, payload: startPayload({ taps: [] }), deps })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(await engine.start({ userId, payload: startPayload({ taps: [{ x: 2, y: 0 }] }), deps })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
    expect(await engine.start({ userId, payload: startPayload({ reqId: 'x' }), deps })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  });

  test('a heart rate or a note in the payload is never read', async () => {
    const { userId } = await makeUser();
    const a = await engine.start({ userId, payload: startPayload(), deps });
    const b = await engine.start({ userId, payload: { ...startPayload(), heartRate: 170, bpm: 170, textPrompt: 'tired after a run', bodyState: 'brisk' }, deps });
    expect(b.plan.line).toEqual(a.plan.line);
    // The server's own ids and clock are left out: a random hex id can hold "170" by chance.
    const { userId: _owner, plan: { builtAt: _at, ...plan }, ...held } = await live.get(engine.keyOf.pending(userId, b.setId));
    expect(JSON.stringify({ ...held, plan })).not.toMatch(/170|tired|brisk|heart|prompt/i);
  });
});

describe('set_playing (S-03)', () => {
  test('creates the Moment, consumes the one-shot choices, and answers the same ack on a repeat', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: ['rock'], noLearn: true } });
    const s = await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 1 } }), deps });
    const ack = await engine.playing({ userId, payload: { v: 3, setId: s.setId, startedAt: new Date().toISOString() } });
    expect(ack).toEqual({ ok: true, momentId: s.setId, planVersion: 3, consumed: { styles: true, noLearn: true }, offerToken: null, offerTokenExp: null });
    const m = await Moment.findById(s.setId);
    expect(m.status).toBe('playing');
    expect(m.plan.styles).toEqual(['rock']);
    expect(m.tapsList()).toEqual([{ x: 0.4, y: -0.3 }]);
    expect((await nextPlanRepo.getOrCreate(userId)).oneShot).toEqual({ styles: null, noLearn: false });
    expect(await engine.playing({ userId, payload: { v: 3, setId: s.setId, startedAt: new Date().toISOString() } })).toEqual({ ...ack, duplicate: true });
    expect(await Moment.countDocuments({ userId })).toBe(1);
  });

  test('another user cannot play it, and learns nothing: the answer is the unknown id\'s, never NOT_OWNER', async () => {
    const { userId } = await makeUser();
    const other = await makeUser();
    const s = await engine.start({ userId, payload: startPayload(), deps });
    const foreign = await engine.playing({ userId: other.userId, payload: { v: 3, setId: s.setId } });
    const unknown = await engine.playing({ userId: other.userId, payload: { v: 3, setId: new mongoose.Types.ObjectId().toString() } });
    expect(foreign.ok).toBe(false);
    expect(foreign.code).not.toBe('NOT_OWNER');
    expect(foreign).toEqual(unknown);
    expect(foreign).toEqual({ ok: false, code: 'SET_NOT_FOUND' }); // SEC-379-8
    expect(await Moment.exists({ _id: s.setId })).toBeNull();
    expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  });

  test('an edit of the next set during the build and during the set never touches the playing one', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    const s = await engine.start({ userId, payload: startPayload(), deps });
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 60, dir: 'down', styles: ['metal'], excludeStyles: [] }, oneShot: { styles: ['pop'], noLearn: true } });
    const ack = await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    expect(ack.consumed).toEqual({ styles: false, noLearn: false }); // nothing it was built from
    const m = await Moment.findById(s.setId).lean();
    expect(m.plan).toMatchObject({ setLenMin: 40, dir: 'auto', styles: [], noLearn: false });
    await nextPlanRepo.put(userId, 1, { persistent: { setLenMin: 20, dir: 'up', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    const view = await engine.getSetView({ userId, setId: s.setId });
    expect(view.plan).toMatchObject({ setLenMin: 40, dir: 'auto' });
  });

  test('changing variety after set_start does not change the pending set', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir: 'auto', variety: 'varied', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    const s = await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 1 } }), deps });
    expect(s.ok).toBe(true);
    expect(s.plan.variety).toBe('varied');
    await nextPlanRepo.put(userId, 1, { persistent: { setLenMin: 40, dir: 'auto', variety: 'very_close', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    expect((await engine.getSetView({ userId, setId: s.setId })).plan.variety).toBe('varied'); // pending, from the snapshot
    expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
    expect((await Moment.findById(s.setId).lean()).plan.variety).toBe('varied');
    expect((await engine.getSetView({ userId, setId: s.setId })).plan.variety).toBe('varied'); // playing, from the moment
    expect((await nextPlanRepo.getOrCreate(userId)).persistent.variety).toBe('very_close'); // the draft moved on
  });

  test('a repeat set copies the moment\'s variety, not the draft\'s', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir: 'auto', variety: 'very_varied', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    const first = await playingSet(userId, { from: { kind: 'next', planVersion: 1 } });
    await engine.end({ userId, payload: { v: 3, setId: first, reason: 'completed' } });
    await nextPlanRepo.put(userId, 1, { persistent: { setLenMin: 40, dir: 'auto', variety: 'very_close', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    const again = await engine.start({ userId, payload: startPayload({ from: { kind: 'repeat', momentId: first }, taps: undefined }), deps });
    expect(again.ok).toBe(true);
    expect(again.plan.variety).toBe('very_varied');
  });

  test('a failed build (no set_playing) leaves no Moment and the draft untouched', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] }, oneShot: { styles: ['rock'], noLearn: true } });
    await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 1 } }), deps });
    await engine.start({ userId, payload: startPayload({ from: { kind: 'next', planVersion: 1 } }), deps }); // "לנסות שוב"
    expect(await Moment.countDocuments({ userId })).toBe(0);
    expect((await nextPlanRepo.getOrCreate(userId)).oneShot).toEqual({ styles: ['rock'], noLearn: true });
  });
});

describe('steer and boundaries (S-05, S-06)', () => {
  test('a steer shifts the rest from the next track, writes a steer row, and stops at STEER_MAX_CUM', async () => {
    const { userId } = await makeUser();
    const setId = await playingSet(userId);
    const presses = Math.round(P.STEER_MAX_CUM / P.STEER_STEP);
    for (let i = 0; i < presses; i += 1) {
      const a = await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: `r${i}`, msToTrackEnd: 60000 } });
      expect(a).toEqual({ ok: true, appliesFrom: 'next', shift: -1, rev: 0, fromIndex: 1, changed: false }); // BE-417: no songs were built here
    }
    expect(await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'over', msToTrackEnd: 60000 } }))
      .toEqual({ ok: false, code: 'STEER_LIMIT' });
    // Through the repository: d is encrypted at rest (SEC-379-6) and only the hydrated read decrypts it.
    const rows = await require('../app/repositories/momentRepo').rowsOf(userId, setId);
    expect(rows).toHaveLength(presses);
    expect(rows.every((r) => r.src === 'user' && r.kind === 'steer' && r.d === -1 && r.atTrack === 1)).toBe(true);
  });

  test('a late steer applies from the track after next; a repeat reqId is the first ack', async () => {
    const { userId } = await makeUser();
    const setId = await playingSet(userId);
    const p = { v: 3, setId, dir: 'livelier', reqId: 'late', msToTrackEnd: P.LATE_CHANGE_CUTOFF_S * 1000 - 1 };
    const a = await engine.steer({ userId, payload: p });
    expect(a).toEqual({ ok: true, appliesFrom: 'after_next', shift: 1, rev: 0, fromIndex: 2, changed: false });
    expect(await engine.steer({ userId, payload: p })).toEqual({ ...a, duplicate: true });
    expect(await MomentRow.countDocuments({ userId, momentId: setId })).toBe(1);
    expect((await MomentRow.findOne({ userId, momentId: setId })).atTrack).toBe(2);
  });

  test('a boundary applies only the shifts that are due, and its cause is never stored', async () => {
    const { userId } = await makeUser();
    const setId = await playingSet(userId);
    await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'a', msToTrackEnd: 60000 } }); // from 1
    await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'b', msToTrackEnd: 1000 } }); // from 2
    const seen = [];
    const listener = (e) => seen.push(e);
    setBus.on(setBus.EVENTS.SET_BOUNDARY, listener);
    try {
      expect(await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'skip' } })).toEqual({ ok: true, appliedShifts: 1 });
      const s1 = await live.get(engine.keyOf.live(userId, setId));
      expect(s1.lineShift).toBeCloseTo(-P.STEER_STEP);
      expect(await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 2, cause: 'natural' } })).toEqual({ ok: true, appliedShifts: 1 });
      const s2 = await live.get(engine.keyOf.live(userId, setId));
      expect(s2.lineShift).toBeCloseTo(-2 * P.STEER_STEP);
      expect(s2.trackIndex).toBe(2);
      expect(JSON.stringify(s2)).not.toMatch(/skip|natural|previous|cause/);
      const m = await Moment.findById(setId).lean();
      expect(JSON.stringify(m)).not.toMatch(/skip|cause/);
      expect(seen.map((e) => e.toIndex)).toEqual([1, 2]);
      expect(seen.every((e) => !('cause' in e))).toBe(true);
    } finally {
      setBus.off(setBus.EVENTS.SET_BOUNDARY, listener);
    }
    expect(await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 3, cause: 'rewind' } })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  });

  test('an accepted HR offer (line_shift src:hr) moves the line like one press; track 3 writes no row for it', async () => {
    const { userId } = await makeUser();
    // A heart-rate shift needs the grant the set was built under (shadow.setHrShiftConsent.test.js).
    const ConsentRecord = require('../app/models/ConsentRecord');
    const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');
    await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
    const setId = await playingSet(userId);
    setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId, setId, d: -1, src: 'hr', kind: 'offer_accepted', offerId: 'o1' });
    await engine._drain();
    await engine.boundary({ userId, payload: { v: 3, setId, toIndex: 1, cause: 'natural' } });
    expect((await live.get(engine.keyOf.live(userId, setId))).lineShift).toBeCloseTo(-P.OFFER_STEP);
    expect(await MomentRow.countDocuments({ userId, momentId: setId })).toBe(0);
  });

  test('heart-rate samples never move the set', async () => {
    const { userId } = await makeUser();
    const setId = await playingSet(userId);
    const before = await live.get(engine.keyOf.live(userId, setId));
    for (const bpm of [60, 120, 175, 50]) {
      setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 's', source: 'ble_strap', bpm, sampleAt: new Date().toISOString(), settled: true });
    }
    await engine._drain();
    expect(await live.get(engine.keyOf.live(userId, setId))).toEqual(before);
    expect((await Moment.findById(setId).lean()).plan).toEqual((await Moment.findById(setId).lean()).plan);
    expect(await MomentRow.countDocuments({ userId, momentId: setId })).toBe(0);
  });
});

describe('set_end (S-07)', () => {
  test('ends the moment, writes plan and steer learning, answers fitAsk; nothing after it plays', async () => {
    const { userId } = await makeUser();
    const setId = await playingSet(userId);
    await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'x', msToTrackEnd: 60000 } });
    const ended = [];
    const listener = (e) => ended.push(e);
    setBus.on(setBus.EVENTS.SET_ENDED, listener);
    try {
      const ack = await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } });
      expect(ack).toEqual({ ok: true, momentId: setId, fitAsk: true }); // no stable answers yet → always asked (P-12)
      expect(await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } })).toEqual({ ...ack, duplicate: true });
    } finally {
      setBus.off(setBus.EVENTS.SET_ENDED, listener);
    }
    expect(ended).toEqual([{ userId, setId, reason: 'completed' }]);
    const m = await Moment.findById(setId).lean();
    expect(m.status).toBe('ended');
    expect(m.endedAt).toBeInstanceOf(Date);
    const kinds = new Set((await LearningRow.find({ userId, momentId: setId }).lean()).map((r) => r.kind));
    expect([...kinds].sort()).toEqual(['steer']); // dir 'auto' writes no plan row
    expect(await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'y', msToTrackEnd: 60000 } }))
      .toEqual({ ok: false, code: 'SET_NOT_PLAYING' });
    expect(await engine.end({ userId, payload: { v: 3, setId, reason: 'other_phone' } })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  });

  test('a noLearn set writes no learning row at its end', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 40, dir: 'down', styles: [], excludeStyles: [] }, oneShot: { styles: null, noLearn: true } });
    const setId = await playingSet(userId, { from: { kind: 'next', planVersion: 1 } });
    await engine.steer({ userId, payload: { v: 3, setId, dir: 'softer', reqId: 'z', msToTrackEnd: 60000 } });
    await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
    expect(await LearningRow.countDocuments({ userId })).toBe(0);
  });

  test('repeat: "עוד N דק׳ כאלה" copies the moment plan and consumes nothing', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, { persistent: { setLenMin: 60, dir: 'down', styles: ['jazz'], excludeStyles: [] }, oneShot: { styles: null, noLearn: false } });
    const first = await playingSet(userId, { from: { kind: 'next', planVersion: 1 } });
    await engine.end({ userId, payload: { v: 3, setId: first, reason: 'completed' } });
    await nextPlanRepo.put(userId, 1, { persistent: { setLenMin: 20, dir: 'up', styles: [], excludeStyles: [] }, oneShot: { styles: ['rock'], noLearn: true } });
    const r = await engine.start({ userId, payload: startPayload({ from: { kind: 'repeat', momentId: first }, taps: undefined }), deps });
    expect(r.ok).toBe(true);
    expect(r.plan).toMatchObject({ setLenMin: 60, dir: 'down', styles: ['jazz'] });
    const ack = await engine.playing({ userId, payload: { v: 3, setId: r.setId } });
    expect(ack.consumed).toEqual({ styles: false, noLearn: false });
    expect((await nextPlanRepo.getOrCreate(userId)).oneShot).toEqual({ styles: ['rock'], noLearn: true });
    const other = await makeUser();
    expect(await engine.start({ userId: other.userId, payload: startPayload({ from: { kind: 'repeat', momentId: first } }), deps }))
      .toEqual({ ok: false, code: 'NOT_FOUND' });
  });
});

// SEC-379-10: H-08's stop is the owner's alone; another user's call with the setId stops nothing.
test('stopForDeletion by another user leaves the owner\'s pending and playing sets as they were', async () => {
  const a = await makeUser();
  const b = await makeUser();
  const pending = await engine.start({ userId: a.userId, payload: startPayload(), deps });
  expect(await engine.stopForDeletion({ userId: b.userId, setId: pending.setId })).toEqual({ stopped: false });
  expect(await live.get(engine.keyOf.pending(a.userId, pending.setId))).not.toBeNull();
  expect((await engine.playing({ userId: a.userId, payload: { v: 3, setId: pending.setId } })).ok).toBe(true);
  const ended = [];
  const onEnded = (e) => ended.push(e);
  setBus.on(setBus.EVENTS.SET_ENDED, onEnded);
  try {
    expect(await engine.stopForDeletion({ userId: b.userId, setId: pending.setId })).toEqual({ stopped: false });
  } finally {
    setBus.off(setBus.EVENTS.SET_ENDED, onEnded);
  }
  expect(ended).toEqual([]);
  expect((await live.get(engine.keyOf.live(a.userId, pending.setId))).status).toBe('playing');
});

// SEC-379-9: the set_playing idempotency record never holds the offer token. A repeat re-mints one only while the
// grant the set was built under is still current; after a withdrawal it answers offerToken: null.
describe('set_playing offer token (SEC-379-9)', () => {
  const ConsentRecord = require('../app/models/ConsentRecord');
  const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');
  const grant = (userId) => ConsentRecord.create({
    userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'],
  });
  const withdraw = (userId) => ConsentRecord.create({
    userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(),
  });
  beforeEach(() => { process.env.HR_OFFERS_ENABLED = 'true'; });
  afterEach(() => { delete process.env.HR_OFFERS_ENABLED; });

  test('the record holds no token; a repeat under a current grant gets a fresh one; after a withdrawal it gets null', async () => {
    const { userId } = await makeUser();
    await grant(userId);
    await new Promise((r) => setTimeout(r, 5));
    const s = await engine.start({ userId, payload: startPayload(), deps });
    const first = await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    expect(first.ok).toBe(true);
    expect(typeof first.offerToken).toBe('string');
    expect(first.offerToken.length).toBeGreaterThan(20);

    const records = await Promise.all((await live.keys(`idem:${userId}:`)).map((k) => live.get(k)));
    const stored = JSON.stringify(records);
    expect(stored).not.toContain(first.offerToken);
    expect(stored).not.toMatch(/offerToken"\s*:\s*"/);

    const again = await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    expect(again).toMatchObject({ ok: true, duplicate: true, momentId: s.setId });
    expect(typeof again.offerToken).toBe('string');

    await new Promise((r) => setTimeout(r, 5));
    await withdraw(userId);
    const late = await engine.playing({ userId, payload: { v: 3, setId: s.setId } });
    expect(late).toMatchObject({ ok: true, duplicate: true, momentId: s.setId, offerToken: null, offerTokenExp: null });
  });
});

test('RA-332: a press whose stored answer timed out, sent again with the same reqId, counts once', async () => {
  const { userId } = await makeUser();
  const setId = await playingSet(userId);
  const payload = { v: 3, setId, dir: 'softer', reqId: 'lost', msToTrackEnd: 60000 };
  const realSet = live.set;
  let failed = false;
  const spy = jest.spyOn(live, 'set').mockImplementation(async (key, value, ttl) => {
    await realSet(key, value, ttl); // it ran; only its answer is lost
    if (!failed && key.includes(':steer_set:')) { failed = true; throw new Error('Command timed out'); }
  });
  try {
    await expect(engine.steer({ userId, payload })).rejects.toThrow('Command timed out');
    expect(failed).toBe(true);
    expect((await engine.steer({ userId, payload })).ok).toBe(true);
  } finally { spy.mockRestore(); }
  expect(await MomentRow.countDocuments({ userId, momentId: setId, kind: 'steer' })).toBe(1);
});
