'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// BE-583 T4 · the ledger's `hr` rows, against a REAL Mongo (owner 2026-12-22: B1, A2, C2; DEC-213 as refined).
//  - writeSetEnd takes the set's heart-rate value (hrResponse.setValue, in [-1, 1]) and writes ONE `hr` row per
//    condition: value = the plan direction's sign × the value (the body confirmed the chosen way: the same sign as
//    the plan row; it resisted: the other), weight LEARN_WEIGHTS.hr, expiring HR_ROW_RETENTION_DAYS (30) after the
//    moment. Only for a down/up set with no context or `resting`, never for a noLearn set; a retry replaces them.
//  - energyBias returns { bias, hrBias }: `bias` from the other rows exactly as before; `hrBias` only when asked for
//    (`hr: true`), from the `hr` rows alone, capped at LEARN_HR_BIAS_MAX and never taking |bias + hrBias| past
//    LEARN_BIAS_MAX.
//  - learningRepo.deleteHr removes a user's `hr` rows and nothing else.

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const LearningRow = require('../app/models/LearningRow');
const learningRepo = require('../app/repositories/learningRepo');
const Moment = require('../app/models/Moment');
const ledger = require('../app/services/learning/ledger');
const facets = require('../app/services/learning/facets');
const P = require('../app/services/set/params');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_learning_hr_ledger' });
  await Promise.all([LearningRow.init(), Moment.init()]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([LearningRow.deleteMany({}), Moment.deleteMany({})]);
});

// From the clock (RA-3): half past the hour, an hour ago.
const T0 = new Date(Math.floor(Date.now() / 3600e3) * 3600e3 - 3600e3 + 30 * 60e3);
const DAY = 86400000;
const oid = () => new mongoose.Types.ObjectId();

async function makeMoment(userId, { dir = 'down', contextKey = null, noLearn = false } = {}) {
  return Moment.create({
    userId, kind: 'set', status: 'ended', createdAt: T0, endedAt: T0, taps: [{ x: 0.5, y: 0.6 }], contextKey,
    plan: {
      v: 1, setLenMin: 40, dir, line: { start: 0.5, end: 0.2, shape: 'ease_down' }, styles: [], excludeStyles: [],
      noLearn, fitAskDrawn: false, consentGrantId: null, lang: 'he', source: { kind: 'next', fromMomentId: null }, builtAt: T0,
    },
  });
}
const condsOf = (m) => facets.condsOf({ taps: m.tapsList(), contextKey: m.contextKey, styles: m.plan.styles, createdAt: m.createdAt });

describe('writeSetEnd with a heart-rate value', () => {
  test('one hr row per condition: the direction\'s sign × the value, weight LEARN_WEIGHTS.hr, 30 days', async () => {
    const userId = oid();
    const m = await makeMoment(userId, { dir: 'down' });
    await ledger.writeSetEnd({ moment: m, rows: [], hr: 0.5 });
    const hr = await learningRepo.rowsOf(userId, { kind: 'hr' });
    expect(hr.map((r) => r.facetKey).sort()).toEqual(condsOf(m).map((c) => `${c}.energy`).sort());
    for (const r of hr) {
      expect(r.value).toBe(-0.5);
      expect(r.weight).toBe(P.LEARN_WEIGHTS.hr);
      expect(r.asked).toBeNull();
      expect(r.createdAt.getTime()).toBe(T0.getTime());
      expect(r.expiresAt.getTime()).toBe(T0.getTime() + P.HR_ROW_RETENTION_DAYS * DAY);
    }
    // the plan rows are written as before, 90 days
    const planRows = await learningRepo.rowsOf(userId, { kind: 'plan' });
    expect(planRows).toHaveLength(condsOf(m).length);
    expect(planRows[0].expiresAt.getTime()).toBe(T0.getTime() + P.LEARN_RETENTION_DAYS * DAY);
  });

  test('"up" keeps the sign; a body that resisted writes the other sign', async () => {
    const a = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(a, { dir: 'up', contextKey: 'resting' }), rows: [], hr: 0.75 });
    expect((await learningRepo.rowsOf(a, { kind: 'hr' })).every((r) => r.value === 0.75)).toBe(true);
    const b = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(b, { dir: 'down' }), rows: [], hr: -1 });
    expect((await learningRepo.rowsOf(b, { kind: 'hr' })).every((r) => r.value === 1)).toBe(true);
  });

  test('a retried set end replaces its hr rows; a retry without a value removes them', async () => {
    const userId = oid();
    const m = await makeMoment(userId);
    await ledger.writeSetEnd({ moment: m, rows: [], hr: 0.5 });
    await ledger.writeSetEnd({ moment: m, rows: [], hr: 0.25 });
    const hr = await learningRepo.rowsOf(userId, { kind: 'hr' });
    expect(hr).toHaveLength(condsOf(m).length);
    expect(hr.every((r) => r.value === -0.25)).toBe(true);
    await ledger.writeSetEnd({ moment: m, rows: [] });
    expect(await LearningRow.countDocuments({ userId, kind: 'hr' })).toBe(0);
  });

  test.each([
    ['no value', {}, undefined],
    ['null', {}, null],
    ['NaN', {}, NaN],
    ['out of range', {}, 1.5],
    ['a string', {}, '0.5'],
    ['an auto set', { dir: 'auto' }, 0.5],
    ['a walking set', { contextKey: 'walking' }, 0.5],
    ['a noLearn set', { noLearn: true }, 0.5],
  ])('%s writes no hr row', async (_name, opts, hr) => {
    const userId = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(userId, opts), rows: [], hr });
    expect(await LearningRow.countDocuments({ userId, kind: 'hr' })).toBe(0);
  });

  test('the model refuses an hr row kept past HR_ROW_RETENTION_DAYS', async () => {
    const base = { userId: oid(), momentId: oid(), facetKey: 'ctx.walking.energy', value: 0.5, weight: 0.5, kind: 'hr', createdAt: T0 };
    await expect(learningRepo.insertRows([{ ...base, expiresAt: new Date(T0.getTime() + P.HR_ROW_RETENTION_DAYS * DAY + 1) }])).rejects.toThrow(/30 days|hr rows/);
    await expect(learningRepo.insertRows([{ ...base, expiresAt: new Date(T0.getTime() + P.HR_ROW_RETENTION_DAYS * DAY) }])).resolves.toBe(1);
  });
});

describe('energyBias { bias, hrBias }', () => {
  async function seed(userId, { steerNet = 0, hr = null, n = 4, dir = 'down' }) {
    for (let i = 0; i < n; i += 1) {
      const m = await makeMoment(userId, { dir });
      const rows = Array.from({ length: Math.abs(steerNet) }, () => ({ src: 'user', kind: 'steer', d: Math.sign(steerNet) }));
      await ledger.writeSetEnd({ moment: m, rows, hr });
    }
    return condsOf(await makeMoment(oid(), { dir }));
  }

  test('bias ignores hr rows: the same as without them', async () => {
    const a = oid();
    const conds = await seed(a, { hr: 1 });
    const b = oid();
    await seed(b, {});
    const withHr = await ledger.energyBias({ userId: a, conds, now: T0 });
    const without = await ledger.energyBias({ userId: b, conds, now: T0 });
    expect(withHr.bias).toBe(without.bias);
    expect(withHr.hrBias).toBe(0); // not asked for
  });

  test('hr: true folds the hr rows alone, scaled to LEARN_HR_BIAS_MAX', async () => {
    const userId = oid();
    // up sets the body resisted: hr value -0.5 on every condition; the plan rows hold bias at +LEARN_BIAS_MAX, so a
    // negative hrBias fits whole (a down set's hrBias would be cut to 0 here: its plan rows hold bias at -MAX)
    const conds = await seed(userId, { hr: -0.5, dir: 'up' });
    const r = await ledger.energyBias({ userId, conds, now: T0, hr: true });
    expect(r.bias).toBe(P.LEARN_BIAS_MAX);
    expect(r.hrBias).toBe(Math.round(-0.5 * P.LEARN_HR_BIAS_MAX * 1000) / 1000);
    expect(Math.abs(r.hrBias)).toBeLessThanOrEqual(P.LEARN_HR_BIAS_MAX);
  });

  test('|bias + hrBias| never passes LEARN_BIAS_MAX', async () => {
    const userId = oid();
    // up sets, three presses up each, the body followed: bias at its cap, and the hr rows push the same way
    const conds = await seed(userId, { steerNet: 3, hr: 1, dir: 'up' });
    const r = await ledger.energyBias({ userId, conds, now: T0, hr: true });
    expect(r.bias).toBe(P.LEARN_BIAS_MAX);
    expect(r.hrBias).toBe(0);
    // and the other way
    const v = oid();
    const vConds = await seed(v, { steerNet: -3, hr: 1, dir: 'down' });
    const rv = await ledger.energyBias({ userId: v, conds: vConds, now: T0, hr: true });
    expect(rv.bias).toBe(-P.LEARN_BIAS_MAX);
    expect(rv.hrBias).toBe(0);
  });

  test('an hrBias that fits under the cap is kept whole', async () => {
    const userId = oid();
    // up sets, no presses: bias 0.12 × 1 = at cap? plan rows alone are +1 → cap; so use down plan rows resisted
    const conds = await seed(userId, { steerNet: 1, hr: -1, dir: 'down' }); // plan -1 (w .5), steer +1/3 (w 1), hr +1
    const r = await ledger.energyBias({ userId, conds, now: T0, hr: true });
    expect(Math.abs(r.bias)).toBeLessThan(P.LEARN_BIAS_MAX - P.LEARN_HR_BIAS_MAX);
    expect(r.hrBias).toBe(P.LEARN_HR_BIAS_MAX);
  });

  test('an hr row past its 30 days counts for nothing', async () => {
    const userId = oid();
    const conds = await seed(userId, { hr: 1 });
    const later = new Date(T0.getTime() + P.HR_ROW_RETENTION_DAYS * DAY + 1);
    const r = await ledger.energyBias({ userId, conds, now: later, hr: true });
    expect(r.hrBias).toBe(0);
  });
});

describe('learningRepo.deleteHr', () => {
  test('removes the user\'s hr rows and nothing else; a bad id deletes nothing', async () => {
    const a = oid();
    const b = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(a), rows: [{ src: 'user', kind: 'steer', d: 1 }], hr: 0.5 });
    await ledger.writeSetEnd({ moment: await makeMoment(b), rows: [], hr: 0.5 });
    const aOther = await LearningRow.countDocuments({ userId: a, kind: { $ne: 'hr' } });
    expect(aOther).toBeGreaterThan(0);
    for (const bad of [undefined, null, '', { $ne: null }, 'x'.repeat(24)]) {
      expect(await learningRepo.deleteHr(bad)).toEqual({ deleted: 0 });
    }
    const r = await learningRepo.deleteHr(String(a));
    expect(r.deleted).toBeGreaterThan(0);
    expect(await LearningRow.countDocuments({ userId: a, kind: 'hr' })).toBe(0);
    expect(await LearningRow.countDocuments({ userId: a, kind: { $ne: 'hr' } })).toBe(aOther);
    expect(await LearningRow.countDocuments({ userId: b, kind: 'hr' })).toBeGreaterThan(0);
  });
});

describe('learningRepo.deleteHr(userId, { before }) (track 4\'s replaced-grant withdrawal)', () => {
  const HOUR = 3600e3;
  const row = (userId, createdAt, kind = 'hr') => ({
    userId, momentId: oid(), facetKey: 'ctx.walking.energy', value: 0.5, weight: 0.5, kind, createdAt,
    expiresAt: new Date(createdAt.getTime() + (kind === 'hr' ? P.HR_ROW_RETENTION_DAYS : P.LEARN_RETENTION_DAYS) * DAY),
  });
  const t = (h) => new Date(T0.getTime() + h * HOUR);

  test('its arity is 2, so a caller can tell the `before` form is supported', () => {
    expect(learningRepo.deleteHr.length).toBe(2);
  });

  test('with `before`: only the user\'s hr rows created before it go; later hr rows, other kinds and other users stay', async () => {
    const a = oid();
    const b = oid();
    await learningRepo.insertRows([row(a, t(-3)), row(a, t(-2)), row(a, t(-1)), row(a, t(-3), 'plan'), row(b, t(-3))]);
    expect(await learningRepo.deleteHr(String(a), { before: t(-1) })).toEqual({ deleted: 2 });
    expect((await LearningRow.find({ userId: a, kind: 'hr' }).lean()).map((r) => r.createdAt.getTime())).toEqual([t(-1).getTime()]);
    expect(await LearningRow.countDocuments({ userId: a, kind: 'plan' })).toBe(1);
    expect(await LearningRow.countDocuments({ userId: b, kind: 'hr' })).toBe(1);
    // no argument: every hr row of the user, as before
    expect(await learningRepo.deleteHr(String(a))).toEqual({ deleted: 1 });
    expect(await LearningRow.countDocuments({ userId: a, kind: 'hr' })).toBe(0);
    expect(await LearningRow.countDocuments({ userId: b, kind: 'hr' })).toBe(1);
  });

  test.each([['a string', 'yesterday'], ['an invalid Date', new Date('nope')], ['a number', 0], ['an object', { $gt: 0 }], ['null', null], ['undefined (RA-30: a present key is never read as no bound)', undefined]])(
    '`before` as %s deletes nothing and throws DELETE_HR_BAD_BEFORE, so the erasure step cannot pass silently (RA-22)', async (_n, before) => {
      const a = oid();
      await learningRepo.insertRows([row(a, t(-3))]);
      await expect(learningRepo.deleteHr(String(a), { before })).rejects.toMatchObject({ code: 'DELETE_HR_BAD_BEFORE' });
      expect(await LearningRow.countDocuments({ userId: a, kind: 'hr' })).toBe(1);
    },
  );

  test('an empty options object deletes every hr row of the user, as no argument does', async () => {
    const a = oid();
    await learningRepo.insertRows([row(a, t(-3)), row(a, t(-1))]);
    expect(await learningRepo.deleteHr(String(a), {})).toEqual({ deleted: 2 });
  });
});

describe('learningRepo.deleteHrOfMoment (RA-19: a set end whose grant moved during its write)', () => {
  const row = (userId, momentId, kind = 'hr') => ({
    userId, momentId, facetKey: 'ctx.walking.energy', value: 0.5, weight: 0.5, kind, createdAt: T0,
    expiresAt: new Date(T0.getTime() + (kind === 'hr' ? P.HR_ROW_RETENTION_DAYS : P.LEARN_RETENTION_DAYS) * DAY),
  });

  test('only that moment\'s hr rows of that user go: its plan rows, the user\'s other moments and another user stay', async () => {
    const a = oid();
    const b = oid();
    const m1 = oid();
    const m2 = oid();
    await learningRepo.insertRows([row(a, m1), row(a, m1), row(a, m1, 'plan'), row(a, m2), row(b, m1)]);
    expect(await learningRepo.deleteHrOfMoment(String(a), String(m1))).toEqual({ deleted: 2 });
    expect(await LearningRow.countDocuments({ userId: a, momentId: m1, kind: 'hr' })).toBe(0);
    expect(await LearningRow.countDocuments({ userId: a, momentId: m1, kind: 'plan' })).toBe(1);
    expect(await LearningRow.countDocuments({ userId: a, momentId: m2, kind: 'hr' })).toBe(1);
    expect(await LearningRow.countDocuments({ userId: b, kind: 'hr' })).toBe(1);
  });

  test.each([[undefined, 'm'], ['nope', 'm'], ['u', undefined], ['u', { $ne: null }]])('ids that are not ObjectIds (%p, %p) delete nothing', async (u, m) => {
    const a = oid();
    const m1 = oid();
    await learningRepo.insertRows([row(a, m1)]);
    const uid = u === 'u' ? String(a) : u;
    const mid = m === 'm' ? String(m1) : m;
    expect(await learningRepo.deleteHrOfMoment(uid, mid)).toEqual({ deleted: 0 });
    expect(await LearningRow.countDocuments({ userId: a, kind: 'hr' })).toBe(1);
  });
});

describe('H-09 fromHeart (owner D, 2026-12-22)', () => {
  test('a facet a live hr row informs says fromHeart: true; the others false', async () => {
    const userId = oid();
    for (let i = 0; i < P.LEARN_MIN_N; i += 1) await ledger.writeSetEnd({ moment: await makeMoment(userId), rows: [], hr: 1 });
    const other = oid();
    for (let i = 0; i < P.LEARN_MIN_N; i += 1) await ledger.writeSetEnd({ moment: await makeMoment(other), rows: [] });
    const withHr = (await ledger.learned({ userId, now: T0 })).facets;
    const without = (await ledger.learned({ userId: other, now: T0 })).facets;
    expect(withHr.length).toBeGreaterThan(0);
    expect(withHr.every((f) => f.fromHeart === true)).toBe(true);
    expect(without.length).toBeGreaterThan(0);
    expect(without.every((f) => f.fromHeart === false)).toBe(true);
    expect(Object.keys(withHr[0]).sort()).toEqual(['copyKey', 'facetKey', 'fromAnswers', 'fromHeart', 'fromMoments']);
  });

  test('once the hr rows are gone (deleteHr, or past 30 days) the facet says fromHeart: false', async () => {
    const userId = oid();
    for (let i = 0; i < P.LEARN_MIN_N; i += 1) await ledger.writeSetEnd({ moment: await makeMoment(userId), rows: [], hr: 1 });
    const later = new Date(T0.getTime() + P.HR_ROW_RETENTION_DAYS * DAY + 1);
    const afterThirty = (await ledger.learned({ userId, now: later })).facets;
    expect(afterThirty.length).toBeGreaterThan(0); // RA-18: the plan rows (90 days) still show the facets
    expect(afterThirty.every((f) => f.fromHeart === false)).toBe(true);
    await learningRepo.deleteHr(String(userId));
    const now = (await ledger.learned({ userId, now: T0 })).facets;
    expect(now.length).toBeGreaterThan(0);
    expect(now.every((f) => f.fromHeart === false)).toBe(true);
  });
});
