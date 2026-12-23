'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-567 (owner ruling 2026-12-22): a health-consent withdrawal erases EVERY heart-rate-derived trace, not only the
// `src:'hr'` MomentRows. On top of those rows:
//   - the heart-rate offer shifts of the playing set (track 3's set engine, through the binding it registers on
//     services/offers/setPort.js): token 'set-hr-shifts';
//   - the offer state of every set (the counter, answers, body-match words, samples; offerStore.scrubUser through
//     consentChannel): token 'offer-state';
//   - the durable offer counters of every moment (`Moment.offers.*`, through track 3's momentRepo.list and
//     momentRepo.mirrorOffers): token 'moment-offers'.
// A failed step is recorded on the withdrawal row ('pending' with its token) and a repeat withdrawal retries it.
// Nothing the user entered goes: `src:'user'` rows, the taps, the answers, the user's own shifts. Another
// account's traces are never touched.
//
// Real Mongo. Track 3's momentRepo is not on this branch, so a stateful stand-in is mounted at its path (virtual):
// it keeps moments and rows as raw documents in their own collections, lists and mirrors with track 3's semantics
// (owner-scoped mirrorOffers({ userId, momentId }, counters); list newest first, `before` exclusive). The set
// engine is a stateful stand-in with track 3's live-state shape (lineShift, hrFolded, pendingShifts with src).

const mockCol = (name) => require('mongoose').connection.collection(name);
jest.mock('../app/repositories/momentRepo', () => {
  const { ObjectId } = require('mongodb');
  const repo = {
    calls: { mirrorOffers: 0, maxListLimit: 0 },
    failMirror: false,
    async appendRow() { return { ok: true }; },
    async eraseHrRows({ userId, before = null }) {
      const filter = { userId: String(userId), src: 'hr' };
      if (before) filter.at = { $lt: new Date(before) };
      return { deleted: (await mockCol('momentrows').deleteMany(filter)).deletedCount };
    },
    async list(userId, { before = null, limit = 20 } = {}) {
      repo.calls.maxListLimit = Math.max(repo.calls.maxListLimit, limit);
      const filter = { userId: new ObjectId(String(userId)) };
      if (before) filter.createdAt = { $lt: new Date(before) };
      return mockCol('moments').find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray();
    },
    async mirrorOffers(owner, { shownCount, declinedDirs, lastShownAtTrack } = {}) {
      if (!owner || typeof owner !== 'object' || !('userId' in owner) || !('momentId' in owner)) {
        throw new TypeError('mirrorOffers({ userId, momentId }, counters)');
      }
      repo.calls.mirrorOffers += 1;
      if (repo.failMirror) throw new Error('mongo down');
      const set = {};
      if (shownCount !== undefined) set['offers.shownCount'] = shownCount;
      if (declinedDirs !== undefined) set['offers.declinedDirs'] = declinedDirs;
      if (lastShownAtTrack !== undefined) set['offers.lastShownAtTrack'] = lastShownAtTrack;
      const r = await mockCol('moments').updateOne(
        { _id: new ObjectId(String(owner.momentId)), userId: new ObjectId(String(owner.userId)) }, { $set: set },
      );
      return { matched: r.matchedCount };
    },
  };
  return repo;
}, { virtual: true });
// Track 3's learningRepo with the owner-approved plan's `deleteHr(userId, { before })` (ids only, kind 'hr' rows;
// `before` bounds createdAt, declared by DELETE_HR_BEFORE): a stateful stand-in over a raw `learningrows` collection
// (virtual: the repo is not on this branch). A test turns the declaration off to stand in for track 3's current
// one-parameter deleteHr.
jest.mock('../app/repositories/learningRepo', () => {
  const { ObjectId } = require('mongodb');
  const repo = {
    failHr: false,
    DELETE_HR_BEFORE: true,
    onDeleteHr: null,
    async deleteHr(userId, { before = null } = {}) {
      if (repo.onDeleteHr) await repo.onDeleteHr(userId);
      if (repo.failHr) throw repo.failHr === true ? new Error('mongo down') : repo.failHr;
      if (typeof userId !== 'string' || !/^[0-9a-f]{24}$/i.test(userId)) return { deleted: 0 };
      const filter = { userId: new ObjectId(userId), kind: 'hr' };
      if (before) filter.createdAt = { $lt: new Date(before) };
      const r = await mockCol('learningrows').deleteMany(filter);
      return { deleted: r.deletedCount };
    },
  };
  return repo;
}, { virtual: true });
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const ConsentRecord = require('../app/models/ConsentRecord');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const setPort = require('../app/services/offers/setPort');
const consentChannel = require('../app/services/offers/consentChannel');
const momentRepo = require('../app/repositories/momentRepo');
const learningRepo = require('../app/repositories/learningRepo');

jest.setTimeout(120000);

// A stand-in for track 3's set engine with its live-state shape: `lineShift` is the folded total, `hrFolded` the
// part of it accepted HR offers contributed, `pendingShifts` the shifts not yet reached ({ delta, fromIndex, src }).
function makeSetEngine() {
  const live = new Map(); // userId -> state
  return {
    live,
    fail: false,
    onErase: null,
    async eraseHrShifts({ userId }) {
      if (this.onErase) await this.onErase(userId);
      if (this.fail) throw new Error('redis down');
      const s = live.get(String(userId));
      if (!s) return { erased: 0 };
      const hrPending = s.pendingShifts.filter((p) => p.src === 'hr').length;
      const erased = hrPending + (s.hrFolded ? 1 : 0);
      live.set(String(userId), {
        ...s,
        lineShift: Math.round((s.lineShift - s.hrFolded) * 1000) / 1000,
        hrFolded: 0,
        pendingShifts: s.pendingShifts.filter((p) => p.src !== 'hr'),
      });
      return { erased };
    },
  };
}

let mem;
let infoSpy;
let engine;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_hr_traces' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  engine = makeSetEngine();
  setPort.bind(engine);
  consentChannel.bindEngine(() => null);
  momentRepo.failMirror = false;
  momentRepo.calls.mirrorOffers = 0;
  momentRepo.calls.maxListLimit = 0;
  learningRepo.failHr = false;
  learningRepo.DELETE_HR_BEFORE = true;
  learningRepo.onDeleteHr = null;
  await mockCol('learningrows').deleteMany({});
  await mockCol('moments').deleteMany({});
  await mockCol('momentrows').deleteMany({});
});
afterEach(() => { infoSpy.mockRestore(); setPort.bind(null); });

const OFFERS = { shownCount: 2, declinedDirs: ['softer'], lastShownAtTrack: 4 };
const ZERO = { shownCount: 0, declinedDirs: [], lastShownAtTrack: null };

async function seedMoments(userId, n, { createdAt = (i) => new Date(Date.UTC(2026, 11, 1) + i * 60000), offers = OFFERS } = {}) {
  const docs = Array.from({ length: n }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    userId,
    kind: 'set',
    status: 'ended',
    createdAt: createdAt(i),
    taps: `cipher-taps-${i}`,
    answers: { fit: 'right', reasons: [], howNow: null },
    plan: { consentGrantId: new mongoose.Types.ObjectId() },
    offers: { ...offers },
  }));
  await mockCol('moments').insertMany(docs);
  return docs;
}

async function grant(userId) {
  const { record } = await recordConsent(userId, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  return String(record._id);
}

const withoutOffers = (d) => { const { offers: _offers, ...rest } = d; return rest; };

test('every moment of the user (paged, ties included) loses its offer counters and nothing else; another user\'s stay', async () => {
  const u = new mongoose.Types.ObjectId();
  const bystander = new mongoose.Types.ObjectId();
  const tie = new Date(Date.UTC(2026, 11, 5));
  // 230 moments: more than two pages, and 120 of them share one createdAt (a page boundary falls inside the tie).
  const mine = [
    ...(await seedMoments(u, 110)),
    ...(await seedMoments(u, 120, { createdAt: () => tie })),
  ];
  await seedMoments(bystander, 3);
  const grantId = await grant(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });

  expect(out.erasureFailures).toEqual([]);
  const after = await mockCol('moments').find({ userId: u }).toArray();
  expect(after).toHaveLength(mine.length);
  for (const d of after) expect(d.offers).toEqual(ZERO);
  const byId = new Map(mine.map((d) => [String(d._id), d]));
  for (const d of after) expect(withoutOffers(d)).toEqual(withoutOffers(byId.get(String(d._id))));
  for (const d of await mockCol('moments').find({ userId: bystander }).toArray()) expect(d.offers).toEqual(OFFERS);
  expect((await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean()).erasure.state).toBe('done');
});

test('the playing set loses its HR offer shifts, pending and folded; the user\'s own shifts stay', async () => {
  const u = new mongoose.Types.ObjectId();
  const bystander = new mongoose.Types.ObjectId();
  engine.live.set(String(u), {
    lineShift: 0.1, // a user press (+0.15) and an accepted HR offer (-0.05), folded
    hrFolded: -0.05,
    pendingShifts: [{ delta: 0.15, fromIndex: 5, src: 'user' }, { delta: -0.05, fromIndex: 5, src: 'hr' }],
  });
  const theirs = { lineShift: -0.05, hrFolded: -0.05, pendingShifts: [{ delta: 0.05, fromIndex: 2, src: 'hr' }] };
  engine.live.set(String(bystander), theirs);
  const grantId = await grant(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });

  expect(out.erasureFailures).toEqual([]);
  expect(engine.live.get(String(u))).toEqual({
    lineShift: 0.15, hrFolded: 0, pendingShifts: [{ delta: 0.15, fromIndex: 5, src: 'user' }],
  });
  expect(engine.live.get(String(bystander))).toBe(theirs);
});

test('a user with no heart-rate data loses nothing they entered', async () => {
  const u = new mongoose.Types.ObjectId();
  const mine = await seedMoments(u, 3, { offers: ZERO });
  await mockCol('momentrows').insertMany([
    { userId: String(u), momentId: String(mine[0]._id), src: 'user', kind: 'steer', d: 1, at: new Date() },
    { userId: String(u), momentId: String(mine[1]._id), src: 'user', kind: 'steer', d: -1, at: new Date() },
  ]);
  const userOnly = { lineShift: 0.15, hrFolded: 0, pendingShifts: [{ delta: -0.15, fromIndex: 3, src: 'user' }] };
  engine.live.set(String(u), userOnly);
  const rowsBefore = await mockCol('momentrows').find({ userId: String(u) }).toArray();
  const grantId = await grant(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });

  expect(out.erasureFailures).toEqual([]);
  expect(await mockCol('moments').find({ userId: u }).sort({ createdAt: 1 }).toArray()).toEqual(mine);
  expect(await mockCol('momentrows').find({ userId: String(u) }).toArray()).toEqual(rowsBefore);
  expect(engine.live.get(String(u))).toEqual(userOnly);
  expect(momentRepo.calls.mirrorOffers).toBe(0); // counters already at zero: nothing is rewritten
});

// Resilience lead on #380 (momentPort.js:72-86): a page that brings nothing new (a run of equal createdAt values
// longer than the page) is read again twice as long. The doubling has a ceiling (OFFERS_PAGE_CEILING, 1600): past it
// the step fails and the withdrawal records 'moment-offers' as owed, never a read that grows without bound.
test('a tie run longer than the page ceiling stops at the ceiling and records moment-offers as owed', async () => {
  const u = new mongoose.Types.ObjectId();
  const tie = new Date(Date.UTC(2026, 11, 5));
  await seedMoments(u, 1700, { createdAt: () => tie });
  const grantId = await grant(u);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  const row = await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean();
  expect(out.erasureFailures).toEqual(['moment-offers']);
  expect([row.erasure.state, row.erasure.failed]).toEqual(['pending', ['moment-offers']]);
  expect(momentRepo.calls.maxListLimit).toBe(1600);
});

test('a tie run that fits under the ceiling is still read whole', async () => {
  const u = new mongoose.Types.ObjectId();
  const tie = new Date(Date.UTC(2026, 11, 6));
  await seedMoments(u, 1500, { createdAt: () => tie });
  const grantId = await grant(u);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(out.erasureFailures).toEqual([]);
  expect(await mockCol('moments').countDocuments({ userId: u, 'offers.shownCount': { $ne: 0 } })).toBe(0);
  expect(momentRepo.calls.maxListLimit).toBe(1600);
});

// Owner-approved heart-rate learning plan (T5): the learning ledger stays except kind 'hr', which the withdrawal
// erases through track 3's learningRepo.deleteHr (token 'hr-learning'). Another user's rows and every other kind stay.
test('the user\'s kind-hr learning rows go; their other kinds and another user\'s rows stay', async () => {
  const u = new mongoose.Types.ObjectId();
  const other = new mongoose.Types.ObjectId();
  const row = (userId, kind) => ({ _id: new mongoose.Types.ObjectId(), userId, kind, facetKey: `tag-${kind}`, d: 0.1 });
  const keep = [row(u, 'plan'), row(u, 'steer'), row(u, 'answer'), row(other, 'hr')];
  await mockCol('learningrows').insertMany([...keep, row(u, 'hr'), row(u, 'hr')]);
  const grantId = await grant(u);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(out.erasureFailures).toEqual([]);
  expect(await mockCol('learningrows').find({}).sort({ _id: 1 }).toArray()).toEqual(keep.sort((a, b) => String(a._id).localeCompare(String(b._id))));
});

describe('a failed step is recorded under its own token, and a repeat withdrawal retries it', () => {
  async function withdrawFailing(arrange, restore) {
    const u = new mongoose.Types.ObjectId();
    await seedMoments(u, 2);
    engine.live.set(String(u), { lineShift: -0.05, hrFolded: -0.05, pendingShifts: [] });
    const grantId = await grant(u);
    arrange();
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
    const row = await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean();
    restore();
    const retry = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
    const retried = await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean();
    return { u, out, row, retry, retried };
  }

  test('set-hr-shifts', async () => {
    const r = await withdrawFailing(() => { engine.fail = true; }, () => { engine.fail = false; });
    expect(r.out.erasureFailures).toEqual(['set-hr-shifts']);
    expect([r.row.status, r.row.erasure.state, r.row.erasure.failed]).toEqual(['withdrawn', 'pending', ['set-hr-shifts']]);
    expect(r.retry.erasureFailures).toEqual([]);
    expect(r.retried.erasure.state).toBe('done');
    expect(engine.live.get(String(r.u))).toEqual({ lineShift: 0, hrFolded: 0, pendingShifts: [] });
  });

  test('moment-offers', async () => {
    const r = await withdrawFailing(() => { momentRepo.failMirror = true; }, () => { momentRepo.failMirror = false; });
    expect(r.out.erasureFailures).toEqual(['moment-offers']);
    expect([r.row.erasure.state, r.row.erasure.failed]).toEqual(['pending', ['moment-offers']]);
    expect(r.retried.erasure.state).toBe('done');
    for (const d of await mockCol('moments').find({ userId: r.u }).toArray()) expect(d.offers).toEqual(ZERO);
  });

  test('hr-learning', async () => {
    const r = await withdrawFailing(() => { learningRepo.failHr = true; }, () => { learningRepo.failHr = false; });
    expect(r.out.erasureFailures).toEqual(['hr-learning']);
    expect([r.row.erasure.state, r.row.erasure.failed]).toEqual(['pending', ['hr-learning']]);
    expect(r.retry.erasureFailures).toEqual([]);
    expect(r.retried.erasure.state).toBe('done');
  });

  test('offer-state', async () => {
    let scrubs = 0;
    const offerEngine = {
      fail: true,
      async publishConsentWithdrawn() {},
      async scrubOfferState() { scrubs += 1; if (this.fail) throw new Error('redis down'); return 0; },
    };
    const r = await withdrawFailing(() => consentChannel.bindEngine(() => offerEngine), () => { offerEngine.fail = false; });
    expect(r.out.erasureFailures).toEqual(['offer-state']);
    expect([r.row.erasure.state, r.row.erasure.failed]).toEqual(['pending', ['offer-state']]);
    expect(r.retried.erasure.state).toBe('done');
    expect(scrubs).toBe(2);
  });
});

// RA-31: setPort resolves the engine module itself; one that ships without eraseHrShifts is owed, never a skip.
test('a set engine that ships without eraseHrShifts is an owed erasure, never a silent skip', async () => {
  setPort.bind(null);
  jest.doMock('../app/services/set/setEngine', () => ({ eraseUser: async () => ({}) }), { virtual: true });
  try {
    const u = new mongoose.Types.ObjectId();
    const grantId = await grant(u);
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
    expect(out.erasureFailures).toEqual(['set-hr-shifts']);
  } finally {
    jest.dontMock('../app/services/set/setEngine');
  }
});

test('with no set engine on the build there is no live set to hold a shift: nothing owed', async () => {
  setPort.bind(null);
  const u = new mongoose.Types.ObjectId();
  const grantId = await grant(u);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(out.erasureFailures).toEqual([]);
});

test('a withdrawal of an OLDER grant (a newer one kept) zeroes the counters of the moments before the newer grant only', async () => {
  const u = new mongoose.Types.ObjectId();
  const old = await grant(u);
  await ConsentRecord.updateOne({ _id: old }, { $set: { grantedAt: new Date(Date.UTC(2026, 10, 1)) } });
  const early = await seedMoments(u, 2, { createdAt: (i) => new Date(Date.UTC(2026, 10, 2 + i)) });
  // A version re-grant replaces the old grant without a withdrawal; the moments after it ran under it.
  const newer = await grant(u);
  const cut = (await ConsentRecord.findById(newer).lean());
  const late = await seedMoments(u, 2, { createdAt: (i) => new Date(cut.grantedAt.getTime() + 60000 * (i + 1)) });

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: old });

  expect(out.newerGrantKept).toBe(true);
  expect(out.erasureFailures).toEqual([]);
  for (const d of early) expect((await mockCol('moments').findOne({ _id: d._id })).offers).toEqual(ZERO);
  for (const d of late) expect((await mockCol('moments').findOne({ _id: d._id })).offers).toEqual(OFFERS);
});

// RA-35 / security S2 at 5ff6f0e: the replaced grant's era of heart-rate learning goes too, bounded by the newer
// grant ('hr-learning' in eraseBefore). T6 → owner (b).
async function olderGrantWithLearning(u) {
  const old = await grant(u);
  await ConsentRecord.updateOne({ _id: old }, { $set: { grantedAt: new Date(Date.UTC(2026, 10, 1)) } });
  const newer = await grant(u);
  const cut = (await ConsentRecord.findById(newer).lean()).grantedAt;
  const row = (kind, createdAt) => ({ _id: new mongoose.Types.ObjectId(), userId: u, kind, facetKey: `tag-${kind}`, d: 0.1, createdAt });
  const oldHr = [row('hr', new Date(Date.UTC(2026, 10, 3))), row('hr', new Date(Date.UTC(2026, 10, 4)))];
  const kept = [row('hr', new Date(cut.getTime() + 60000)), row('plan', new Date(Date.UTC(2026, 10, 3)))];
  await mockCol('learningrows').insertMany([...oldHr, ...kept]);
  return { old, kept };
}
const byId = (a, b) => String(a._id).localeCompare(String(b._id));

test('a withdrawal of an OLDER grant erases that era\'s hr learning rows; the newer era\'s and other kinds stay', async () => {
  const u = new mongoose.Types.ObjectId();
  const { old, kept } = await olderGrantWithLearning(u);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: old });
  expect(out.newerGrantKept).toBe(true);
  expect(out.erasureFailures).toEqual([]);
  expect((await mockCol('learningrows').find({ userId: u }).toArray()).sort(byId)).toEqual([...kept].sort(byId));
});

test('an OLDER grant withdrawn on a deleteHr that does not declare the bound: hr-learning owed, nothing deleted', async () => {
  learningRepo.DELETE_HR_BEFORE = false;
  const u = new mongoose.Types.ObjectId();
  const { old } = await olderGrantWithLearning(u);
  const before = (await mockCol('learningrows').find({ userId: u }).toArray()).sort(byId);
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: old });
  const row = await ConsentRecord.findOne({ withdrawsGrantId: old }).lean();
  expect(out.erasureFailures).toEqual(['hr-learning']);
  expect([row.erasure.state, row.erasure.failed]).toEqual(['pending', ['hr-learning']]);
  expect((await mockCol('learningrows').find({ userId: u }).toArray()).sort(byId)).toEqual(before);
});

// Track 3's race fixes (its RA-10, RA-19) re-read the grant after each write, so they depend on this order: the
// withdrawn ConsentRecord is on file BEFORE eraseHrShifts and deleteHr run.
test('the withdrawal row is written before the set engine and the learning ledger erase', async () => {
  const u = new mongoose.Types.ObjectId();
  engine.live.set(String(u), { lineShift: -0.05, hrFolded: -0.05, pendingShifts: [] });
  const grantId = await grant(u);
  const seen = {};
  const rowOnFile = async () => !!(await ConsentRecord.findOne({ withdrawsGrantId: grantId, status: 'withdrawn' }).lean());
  engine.onErase = async () => { seen.shifts = await rowOnFile(); };
  learningRepo.onDeleteHr = async () => { seen.learning = await rowOnFile(); };
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(out.erasureFailures).toEqual([]);
  expect(seen).toEqual({ shifts: true, learning: true });
});

// Track 3's RA-22: an invalid bound makes deleteHr throw a coded DELETE_HR_BAD_BEFORE. The throw is the step's
// failure (recorded pending, retried by a repeat withdrawal), never swallowed as an erasure of nothing.
test('a coded DELETE_HR_BAD_BEFORE from deleteHr records hr-learning pending, and a repeat withdrawal retries it', async () => {
  const u = new mongoose.Types.ObjectId();
  await mockCol('learningrows').insertMany([{ _id: new mongoose.Types.ObjectId(), userId: u, kind: 'hr', facetKey: 't', d: 0.1 }]);
  const grantId = await grant(u);
  learningRepo.failHr = Object.assign(new Error('deleteHr: bad before'), { code: 'DELETE_HR_BAD_BEFORE' });
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  const row = await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean();
  expect(out.erasureFailures).toEqual(['hr-learning']);
  expect([row.erasure.state, row.erasure.failed]).toEqual(['pending', ['hr-learning']]);
  learningRepo.failHr = false;
  const retry = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(retry.erasureFailures).toEqual([]);
  expect(await mockCol('learningrows').countDocuments({ userId: u })).toBe(0);
});
