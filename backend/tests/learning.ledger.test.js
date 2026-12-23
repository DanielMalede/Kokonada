'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// ADR-0019 / DEC-213 / D-05 against a REAL Mongo: the learning is a ledger of rows, one per facet per moment,
// and the model is a pure fold of the live rows. Forgetting a moment removes exactly what it taught; forgetting
// a facet removes that facet's rows only; a reset removes every row and keeps the moments. Never learned, by
// construction: offers and their answers, skips, "לא הסגנון", "ואיך עכשיו?". Heart rate only as BE-583's `hr` row
// (learning.hrLedger.test.js): one per condition per set, 30 days, never a raw value. A noLearn set writes
// nothing. A row past its expiry counts for nothing, before the TTL monitor removes it.

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const LearningRow = require('../app/models/LearningRow');
const learningRepo = require('../app/repositories/learningRepo');
const Moment = require('../app/models/Moment');
const ledger = require('../app/services/learning/ledger');
const { fold } = require('../app/services/learning/fold');
const facets = require('../app/services/learning/facets');
const P = require('../app/services/set/params');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_learning_ledger' });
  await Promise.all([LearningRow.init(), Moment.init()]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([LearningRow.deleteMany({}), Moment.deleteMany({})]);
});

// RA-3: from the clock, never a calendar day (the suite builds the real TTL index; shadow.learningLedgerClock.test.js).
// Half past the hour, an hour ago: in the past, inside every window, and the moments a test spreads over a few
// minutes share one hour bucket.
const T0 = new Date(Math.floor(Date.now() / 3600e3) * 3600e3 - 3600e3 + 30 * 60e3);
const oid = () => new mongoose.Types.ObjectId();

function plan(over = {}) {
  return {
    v: 1, setLenMin: 40, dir: 'down', line: { start: 0.5, end: 0.2, shape: 'ease_down' }, styles: ['jazz'],
    excludeStyles: [], noLearn: false, fitAskDrawn: true, consentGrantId: null, lang: 'he',
    source: { kind: 'next', fromMomentId: null }, builtAt: T0, ...over,
  };
}

async function makeMoment(userId, over = {}) {
  return Moment.create({
    userId, kind: 'set', status: 'ended', createdAt: T0, endedAt: T0, taps: [{ x: 0.5, y: 0.6 }],
    contextKey: 'walking', plan: plan(over.plan), ...over.doc,
  });
}

const steer = (d, n = 1) => Array.from({ length: n }, () => ({ src: 'user', kind: 'steer', d }));

describe('learning ledger (ADR-0019)', () => {
  // SEC-379-5: the facet key says which mood quadrant, context and hour a user's music moved with. At rest it is a
  // keyed pseudonym, per user, so a raw read of the collection names no condition; the ledger still groups by it.
  test('a raw read of the collection holds no facet key in clear; two users\' same facet are stored apart', async () => {
    const a = oid();
    const b = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(a), rows: steer(-1, 2) });
    await ledger.writeAnswer({ moment: await makeMoment(a), answers: { fit: 'no', reasons: ['too_soft'], mode: 'asked' }, now: T0 });
    await ledger.writeSetEnd({ moment: await makeMoment(b), rows: [] });
    const raw = await LearningRow.collection.find({}).toArray();
    expect(raw.length).toBeGreaterThan(0);
    const text = JSON.stringify(raw);
    expect(text).not.toMatch(/tap\.|ctx\.|time\.|style\.|after\.|\.energy|\.fit|walking|jazz|pos_high/);
    const tagsOf = (u) => new Set(raw.filter((r) => String(r.userId) === String(u)).map((r) => r.facetKey));
    for (const t of tagsOf(a)) expect(tagsOf(b).has(t)).toBe(false);
    // The ledger still reads it: the folded facets come back by name.
    const { bias } = await ledger.energyBias({ userId: a, conds: ['ctx.walking'], now: T0 });
    expect(bias).toBeLessThan(0);
  });

  test('the subject\'s own export names each facet, never the stored tag (SEC-379-5)', async () => {
    const { exportUserData } = require('../app/services/privacy/userDataExport');
    const userId = oid();
    await ledger.writeSetEnd({ moment: await makeMoment(userId), rows: [] });
    const errors = jest.spyOn(console, 'log').mockImplementation(() => {});
    let out;
    try {
      out = await exportUserData(userId);
    } finally {
      errors.mockRestore();
    }
    const exported = out.collections.learningrows;
    expect(exported.length).toBe(await LearningRow.countDocuments({ userId }));
    expect(exported.map((r) => r.facetKey)).toEqual(expect.arrayContaining(['ctx.walking.energy', 'style.jazz.energy']));
    expect(exported.every((r) => facets.isFacetKey(r.facetKey))).toBe(true);
  });

  test('a set end writes plan rows and steer rows for each condition the moment had', async () => {
    const userId = oid();
    const m = await makeMoment(userId);
    await ledger.writeSetEnd({ moment: m, rows: steer(-1, 2) });
    const rows = await learningRepo.rowsOf(userId); // facets named again (stored as pseudonyms, SEC-379-5)
    expect(rows).toHaveLength(await LearningRow.countDocuments({ userId }));
    const keys = rows.map((r) => `${r.kind}:${r.facetKey}`).sort();
    const conds = facets.condsOf({ taps: m.tapsList(), contextKey: 'walking', styles: ['jazz'], createdAt: T0 });
    expect(conds).toEqual(expect.arrayContaining(['tap.pos_high', 'ctx.walking', 'style.jazz']));
    for (const c of conds) {
      expect(keys).toContain(`plan:${c}.energy`);
      expect(keys).toContain(`steer:${c}.energy`);
    }
    const s = rows.find((r) => r.kind === 'steer');
    expect(s.value).toBeLessThan(0); // two "softer" presses
    expect(s.weight).toBe(P.LEARN_WEIGHTS.steer);
    expect(rows.find((r) => r.kind === 'plan').weight).toBe(P.LEARN_WEIGHTS.plan);
    for (const r of rows) {
      expect(r.createdAt.getTime()).toBe(T0.getTime());
      expect(r.expiresAt.getTime()).toBe(T0.getTime() + P.LEARN_RETENTION_DAYS * 86400000);
    }
  });

  test('deleting a moment removes exactly what it taught, nothing else', async () => {
    const userId = oid();
    const a = await makeMoment(userId);
    const b = await makeMoment(userId, { plan: { dir: 'up', line: { start: 0.5, end: 0.8, shape: 'ease_up' } } });
    await ledger.writeSetEnd({ moment: a, rows: steer(-1, 3) });
    await ledger.writeSetEnd({ moment: b, rows: steer(1, 1) });
    await ledger.writeAnswer({ moment: b, answers: { fit: 'yes', reasons: [], mode: 'asked' }, now: T0 });

    const bRowsBefore = await LearningRow.find({ userId, momentId: b._id }).sort({ _id: 1 }).lean();
    const onlyB = fold(bRowsBefore, T0);

    const { deleted } = await ledger.forgetMoment({ userId, momentId: a._id });
    expect(deleted).toBeGreaterThan(0);
    const left = await LearningRow.find({ userId }).sort({ _id: 1 }).lean();
    expect(left).toEqual(bRowsBefore);
    expect(fold(left, T0)).toEqual(onlyB);
  });

  test('forgetting a facet removes that facet in every moment, and only it (OPEN-03)', async () => {
    const userId = oid();
    const a = await makeMoment(userId);
    const b = await makeMoment(userId);
    await ledger.writeSetEnd({ moment: a, rows: [] });
    await ledger.writeSetEnd({ moment: b, rows: [] });
    const total = await LearningRow.countDocuments({ userId });
    const target = 'ctx.walking.energy';
    const facetRows = async () => (await learningRepo.rowsOf(userId)).filter((r) => r.facetKey === target).length;
    const n = await facetRows();
    expect(n).toBe(2);
    await ledger.forgetFacet({ userId, facetKey: target });
    expect(await facetRows()).toBe(0);
    expect(await LearningRow.countDocuments({ userId })).toBe(total - n);
  });

  test('a reset removes every row of the user and keeps the moments and other users', async () => {
    const userId = oid();
    const other = oid();
    const m = await makeMoment(userId);
    const o = await makeMoment(other);
    await ledger.writeSetEnd({ moment: m, rows: steer(1) });
    await ledger.writeSetEnd({ moment: o, rows: steer(1) });
    await ledger.reset({ userId });
    expect(await LearningRow.countDocuments({ userId })).toBe(0);
    expect(await LearningRow.countDocuments({ userId: other })).toBeGreaterThan(0);
    expect(await Moment.countDocuments({ userId })).toBe(1);
  });

  test('a noLearn set writes nothing, at its end or for its answers', async () => {
    const userId = oid();
    const m = await makeMoment(userId, { plan: { noLearn: true, fitAskDrawn: false } });
    await ledger.writeSetEnd({ moment: m, rows: steer(-1, 2) });
    await ledger.writeAnswer({ moment: m, answers: { fit: 'no', reasons: ['too_soft'], mode: 'volunteered' }, now: T0 });
    expect(await LearningRow.countDocuments({ userId })).toBe(0);
  });

  test('never learned: "לא הסגנון", "ואיך עכשיו?", offer answers, skips', async () => {
    const userId = oid();
    const m = await makeMoment(userId);
    await ledger.writeAnswer({
      moment: m,
      answers: { fit: 'partial', reasons: ['not_style', 'too_lively'], howNow: { x: 0.9, y: 0.9 }, mode: 'asked' },
      now: T0,
    });
    const rows = await learningRepo.rowsOf(userId);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows).toHaveLength(await LearningRow.countDocuments({ userId }));
    expect(rows.every((r) => r.kind === 'answer')).toBe(true);
    const keys = rows.map((r) => r.facetKey);
    expect(keys.some((k) => /not_style|style\.\w+\.fit$/.test(k) && k.includes('not_style'))).toBe(false);
    expect(keys.some((k) => /how/i.test(k))).toBe(false);
    expect(keys.filter((k) => k.endsWith('.fit')).length).toBeGreaterThan(0);
    expect(rows.find((r) => r.facetKey.endsWith('.energy')).value).toBeLessThan(0); // too_lively → softer
    expect(rows.every((r) => r.asked === true)).toBe(true);

    // offer answers and skips: the step rows are steer only; anything else handed in is never a row
    const before = await LearningRow.countDocuments({ userId });
    const m2 = await makeMoment(userId);
    await ledger.writeSetEnd({
      moment: m2,
      rows: [
        { src: 'hr', kind: 'offer_accepted', d: -1 },
        { src: 'hr', kind: 'offer_declined', d: 1 },
        { src: 'hr', kind: 'start_offer_accepted', d: -1 },
        { kind: 'skip' },
      ],
    });
    const m2rows = await learningRepo.rowsOf(userId, { momentId: m2._id });
    expect(m2rows.every((r) => r.kind === 'plan')).toBe(true);
    expect(await LearningRow.countDocuments({ userId })).toBe(before + m2rows.length);
  });

  test('the schema refuses every never-learned facet and kind', async () => {
    const base = { userId: oid(), momentId: oid(), value: 0.5, weight: 1, createdAt: T0, expiresAt: T0 };
    // The grammar is enforced at the ledger's only door, before a facet is pseudonymized (SEC-379-5).
    for (const facetKey of [
      'hr.high.energy', 'body.brisk.energy', 'offer.softer.energy', 'skip.energy', 'tap.pos_low.not_style',
      'after.not_style.energy', 'howNow.energy', 'track.abc.energy', 'artist.x.energy', 'ctx.winding down.energy',
      'style.jazz.heart', 'ctx.walking',
    ]) {
      await expect(learningRepo.insertRows([{ ...base, facetKey, kind: 'plan' }])).rejects.toThrow();
    }
    // The model refuses any facet key in clear, valid or not: only a pseudonym is ever stored.
    for (const facetKey of ['ctx.walking.energy', 'tap.neg_low.energy', 'hr.high.energy']) {
      await expect(LearningRow.create({ ...base, facetKey, kind: 'plan' })).rejects.toThrow();
    }
    // BE-583: 'hr' is a kind now, and its own rules are pinned in learning.hrLedger.test.js.
    for (const kind of ['offer', 'skip', 'howNow', 'not_style', 'heart', 'bpm']) {
      await expect(learningRepo.insertRows([{ ...base, facetKey: 'ctx.walking.energy', kind }])).rejects.toThrow();
    }
    await expect(learningRepo.insertRows([{ ...base, facetKey: 'ctx.walking.energy', kind: 'plan', value: 2 }])).rejects.toThrow();
    await expect(learningRepo.insertRows([{ ...base, facetKey: 'ctx.walking.energy', kind: 'plan', weight: 0 }])).rejects.toThrow();
    expect(await LearningRow.countDocuments({ userId: base.userId })).toBe(0);
    const paths = Object.keys(LearningRow.schema.paths).join(' ');
    expect(paths).not.toMatch(/heart|bpm|offer|skip|track|artist|note|howNow/i);
  });

  test('a row past its expiry contributes nothing to the fold, before the TTL removes it', async () => {
    const rows = [
      { momentId: 'a', facetKey: 'ctx.walking.energy', value: 1, weight: 1, kind: 'steer', expiresAt: new Date(T0.getTime() - 1) },
      { momentId: 'b', facetKey: 'ctx.walking.energy', value: -1, weight: 1, kind: 'steer', expiresAt: new Date(T0.getTime() + 1000) },
    ];
    const f = fold(rows, T0);
    expect(f['ctx.walking.energy']).toEqual({ value: -1, weight: 1, fromMoments: 1, fromAnswers: 0 });
  });

  test('every row expires LEARN_RETENTION_DAYS (90) after its moment, for an adult, from a set end and from an answer (owner ruling 2026-12-22)', async () => {
    expect(P.LEARN_RETENTION_DAYS).toBe(90);
    const userId = oid();
    const m = await makeMoment(userId);
    await ledger.writeSetEnd({ moment: m, rows: steer(1) });
    await ledger.writeAnswer({ moment: m, answers: { fit: 'yes', reasons: [], mode: 'asked' }, now: T0 });
    const rows = await LearningRow.find({ userId }).lean();
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.kind)).size).toBeGreaterThan(1);
    for (const r of rows) {
      expect(r.expiresAt.getTime()).toBe(T0.getTime() + 90 * 86400000);
    }
  });

  // Owner ruling 2026-12-22 (round 2): an answer given after its moment's 90-day window is kept on the moment for
  // display, and teaches nothing: the row it would write would already be expired.
  test('an answer given after its moment\'s window writes no learning row; one inside the window still does', async () => {
    const userId = oid();
    const m = await makeMoment(userId);
    const edge = T0.getTime() + P.LEARN_RETENTION_DAYS * 86400000;
    const late = await ledger.writeAnswer({ moment: m, answers: { fit: 'no', reasons: ['too_soft'], mode: 'asked' }, now: new Date(edge) });
    expect(late).toEqual({ written: 0 });
    expect(await LearningRow.countDocuments({ userId })).toBe(0);
    const inTime = await ledger.writeAnswer({ moment: m, answers: { fit: 'no', reasons: ['too_soft'], mode: 'asked' }, now: new Date(edge - 1) });
    expect(inTime.written).toBeGreaterThan(0);
    expect(await LearningRow.countDocuments({ userId, kind: 'answer' })).toBe(inTime.written);
  });

  test('there is no 16–17 window: no age seam is read and no minor retention constant exists', async () => {
    expect(P.LEARN_RETENTION_DAYS_ADULT).toBeUndefined();
    expect(P.LEARN_RETENTION_DAYS_MINOR).toBeUndefined();
    const userId = oid();
    const m = await makeMoment(userId);
    // a stray isMinorAt (the old injection point) is ignored: every row is 90 days
    await ledger.writeSetEnd({ moment: m, rows: [], isMinorAt: async () => true });
    const r = await LearningRow.findOne({ userId }).lean();
    expect(r.expiresAt.getTime()).toBe(T0.getTime() + 90 * 86400000);
  });

  test('"מה Kokonada למדה" shows a facet only from LEARN_MIN_N moments, with a copy key and no sentence', async () => {
    const userId = oid();
    for (let i = 0; i < P.LEARN_MIN_N - 1; i += 1) {
      const m = await makeMoment(userId);
      await ledger.writeSetEnd({ moment: m, rows: steer(-1) });
    }
    expect((await ledger.learned({ userId, now: T0 })).facets).toEqual([]);
    const m = await makeMoment(userId);
    await ledger.writeSetEnd({ moment: m, rows: steer(-1) });
    const { facets: shown } = await ledger.learned({ userId, now: T0 });
    const walking = shown.find((f) => f.facetKey === 'ctx.walking.energy');
    expect(walking).toEqual({ facetKey: 'ctx.walking.energy', copyKey: 'learned.ctx.walking.energy.softer', fromMoments: P.LEARN_MIN_N, fromAnswers: 0, fromHeart: false });
  });

  test('the energy bias for a new set folds the matching conditions only, capped', async () => {
    const userId = oid();
    for (let i = 0; i < 4; i += 1) {
      const m = await makeMoment(userId);
      await ledger.writeSetEnd({ moment: m, rows: steer(1, 3) });
    }
    const match = await ledger.energyBias({ userId, conds: ['ctx.walking'], now: T0 });
    const none = await ledger.energyBias({ userId, conds: ['ctx.running'], now: T0 });
    expect(match.bias).toBeGreaterThan(0);
    expect(match.bias).toBeLessThanOrEqual(P.LEARN_BIAS_MAX);
    expect(none).toEqual({ bias: 0, hrBias: 0 });
    // BE-583: no `hr` rows, or no `hr: true`, is no hrBias
    expect(match.hrBias).toBe(0);
  });
  test('"התאים?" is drawn always before answers are stable, one set in three after, never with noLearn (P-12, P-13)', async () => {
    const userId = oid();
    expect(await ledger.drawFitAsk({ userId, noLearn: true, rng: () => 0 })).toBe(false);
    expect(await ledger.drawFitAsk({ userId, noLearn: false, rng: () => 0.99 })).toBe(true);
    for (let i = 0; i < P.FIT_STABLE_MIN_ASKED; i += 1) {
      const m = await makeMoment(userId, { doc: { createdAt: new Date(T0.getTime() + i * 60000) } });
      await ledger.writeAnswer({ moment: m, answers: { fit: 'yes', reasons: [], mode: 'asked' }, now: T0 });
    }
    // volunteered answers never count toward stability
    const v = await makeMoment(userId);
    await ledger.writeAnswer({ moment: v, answers: { fit: 'no', reasons: [], mode: 'volunteered' }, now: T0 });
    expect(await ledger.drawFitAsk({ userId, noLearn: false, rng: () => P.FIT_ASK_RATE_STABLE + 0.01, now: T0 })).toBe(false);
    expect(await ledger.drawFitAsk({ userId, noLearn: false, rng: () => P.FIT_ASK_RATE_STABLE - 0.01, now: T0 })).toBe(true);
  });
});
