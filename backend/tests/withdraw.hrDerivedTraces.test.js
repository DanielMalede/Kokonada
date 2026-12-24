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
// Real Mongo. Track 3's momentRepo is not on this branch, so a stateful stand-in is mounted at its path (virtual only
// while the file is absent: see withdraw.setPort.test.js for why a virtual mock stops intercepting once it is there):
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
    onEraseHrRows: null,
    async eraseHrRows({ userId, before = null }) {
      if (repo.onEraseHrRows) await repo.onEraseHrRows(userId);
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
}, { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/repositories/momentRepo.js')) });
// Track 3's learningRepo with the owner-approved plan's `deleteHr(userId, { before })` (ids only, kind 'hr' rows;
// `before` bounds createdAt, declared by DELETE_HR_BEFORE): a stateful stand-in over a raw `learningrows` collection
// (virtual only while the repo is absent). A test turns the declaration off to stand in for track 3's current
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
}, { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/repositories/learningRepo.js')) });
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
    calls: [],
    // Track 3 at 849ff75 (ARCH-2): with a grantId, only a set built under that grant is touched; a grantId that is
    // not an id throws before anything is erased. A state's `grantId` is its plan.consentGrantId.
    async eraseHrShifts({ userId, grantId = null }) {
      this.calls.push(grantId === null ? { userId } : { userId, grantId });
      if (this.onErase) await this.onErase(userId);
      if (this.fail) throw new Error('redis down');
      if (grantId !== null && !/^[0-9a-f]{24}$/i.test(String(grantId))) throw new Error('eraseHrShifts: not a grant id');
      const s = live.get(String(userId));
      if (!s) return { erased: 0 };
      if (grantId !== null && s.grantId !== String(grantId)) return { erased: 0 };
      const hrPending = s.pendingShifts.filter((p) => p.src === 'hr').length;
      const erased = hrPending + (s.hrFolded ? 1 : 0);
      const next = {
        ...s,
        lineShift: Math.round((s.lineShift - s.hrFolded) * 1000) / 1000,
        hrFolded: 0,
        pendingShifts: s.pendingShifts.filter((p) => p.src !== 'hr'),
      };
      if ('hrLearn' in s) next.hrLearn = 0; // track 3's learned heart-rate response of the set
      if ('tapWindow' in s) next.tapWindow = null; // track 3's in-process raw window
      live.set(String(userId), next);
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
  momentRepo.onEraseHrRows = null;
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
  jest.doMock('../app/services/set/setEngine', () => ({ eraseUser: async () => ({}) }), { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/services/set/setEngine.js')) });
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
  // every call is recorded, not only the last: an extra erase run before the row would otherwise be hidden by the
  // one that follows it (the mutation check of round 7 flipped the order and this pin stayed green)
  const seen = { shifts: [], learning: [] };
  const rowOnFile = async () => !!(await ConsentRecord.findOne({ withdrawsGrantId: grantId, status: 'withdrawn' }).lean());
  engine.onErase = async () => { seen.shifts.push(await rowOnFile()); };
  learningRepo.onDeleteHr = async () => { seen.learning.push(await rowOnFile()); };
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(out.erasureFailures).toEqual([]);
  expect(seen).toEqual({ shifts: [true], learning: [true] });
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

// BE-674 (track 4's half): the legacy door (a withdrawal that names no grant) keeps the same order as the bound door:
// the withdrawn ConsentRecord is on file before any erase runs (track 3's RA-10 / RA-19 re-read the grant after
// each write).
test('the legacy door (no grantId): the withdrawal row is on file before every erase', async () => {
  const u = new mongoose.Types.ObjectId();
  engine.live.set(String(u), { lineShift: -0.05, hrFolded: -0.05, pendingShifts: [] });
  await grant(u);
  const seen = { hrRows: [], shifts: [], learning: [] }; // every call, not only the last (see the bound door's pin)
  const rowOnFile = async () => !!(await ConsentRecord.findOne({ userId: u, status: 'withdrawn' }).lean());
  momentRepo.onEraseHrRows = async () => { seen.hrRows.push(await rowOnFile()); };
  engine.onErase = async () => { seen.shifts.push(await rowOnFile()); };
  learningRepo.onDeleteHr = async () => { seen.learning.push(await rowOnFile()); };
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE);
  expect(out.erasureFailures).toEqual([]);
  expect(seen).toEqual({ hrRows: [true], shifts: [true], learning: [true] });
});

// BE-672 / ARCH-2 (track 4's half): a withdrawal of a grant a newer one already replaced also erases the traces of a
// set built under the WITHDRAWN grant (it does not run under the newer one): its heart-rate shifts, learned response
// and tap window through track 3's eraseHrShifts({ userId, grantId }), and its offer state through
// scrubOfferState(userId, { grantId }). A set built under the newer grant keeps its own (hrBias is not asserted:
// track 3 zeroes it on every set, SEC-379-T3-8). Withdrawing the CURRENT grant passes no grantId, so a set built
// under the older one is cleared too. The engine and the offer engine are stand-ins here (the offer state is a real
// memory store); the same pins on track 3's real modules need the merged tree (BE-644).
describe('a replaced grant withdrawn: the set built under it loses its traces', () => {
  const { createMemoryStore } = require('../app/services/offers/offerStore');
  let offers;
  let scrubs;
  beforeEach(() => {
    offers = createMemoryStore();
    scrubs = [];
    consentChannel.bindEngine(() => ({
      async publishConsentWithdrawn() {},
      async scrubOfferState(userId, opts) { scrubs.push(opts === undefined ? [userId] : [userId, opts]); return offers.scrubUser(userId, opts); },
    }));
  });

  async function replaced(u) {
    const g1 = await grant(u);
    await ConsentRecord.updateOne({ _id: g1 }, { $set: { grantedAt: new Date(Date.UTC(2026, 10, 1)) } });
    return g1;
  }
  const HR = {
    lineShift: -0.05, hrFolded: -0.05, hrLearn: 0.4, tapWindow: { n: 12 },
    pendingShifts: [{ delta: -0.02, fromIndex: 3, src: 'hr' }, { delta: 0.01, fromIndex: 3, src: 'user' }],
  };
  const ERASED = { lineShift: 0, hrFolded: 0, hrLearn: 0, tapWindow: null, pendingShifts: [{ delta: 0.01, fromIndex: 3, src: 'user' }] };
  const OFFER = { planGrantId: null, shownCount: 2, declinedDirs: ['softer'], matches: { k1: { bodyState: 'quiet' } }, trackIndex: 3 };
  const OFFER_SCRUBBED = { shownCount: 0, declinedDirs: [], matches: {} };
  async function setUnder(u, grantId) {
    engine.live.set(String(u), { ...HR, grantId: String(grantId) });
    await offers.update(String(u), 'set-1', () => ({ state: { ...OFFER, planGrantId: String(grantId) } }), { ttlSec: 600 });
  }
  const offerOf = async (u) => offers.get(String(u), 'set-1');

  test('a set built under G1, then G2 granted, then G1 withdrawn: its shifts, learning, tap window and offer state go', async () => {
    const u = new mongoose.Types.ObjectId();
    const g1 = await replaced(u);
    await setUnder(u, g1);
    await grant(u); // G2
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
    expect(out.newerGrantKept).toBe(true);
    expect(out.erasureFailures).toEqual([]);
    expect(engine.calls).toEqual([{ userId: String(u), grantId: g1 }]);
    expect(scrubs).toEqual([[String(u), { grantId: g1 }]]);
    expect(engine.live.get(String(u))).toEqual({ ...ERASED, grantId: g1 });
    expect(await offerOf(u)).toEqual(expect.objectContaining({ ...OFFER_SCRUBBED, planGrantId: g1, trackIndex: 3 }));
  });

  test('a set built under G2, then G1 withdrawn: the set keeps its shifts, learning and offer state', async () => {
    const u = new mongoose.Types.ObjectId();
    const g1 = await replaced(u);
    const g2 = await grant(u);
    await setUnder(u, g2);
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
    expect(out.erasureFailures).toEqual([]);
    const st = engine.live.get(String(u));
    expect([st.hrLearn, st.hrFolded, st.pendingShifts]).toEqual([HR.hrLearn, HR.hrFolded, HR.pendingShifts]);
    expect(await offerOf(u)).toEqual({ ...OFFER, planGrantId: g2 });
  });

  test('a set built under G1, then G2 granted, then G2 (the current grant) withdrawn: everything goes, no grantId sent', async () => {
    const u = new mongoose.Types.ObjectId();
    const g1 = await replaced(u);
    await setUnder(u, g1);
    const g2 = await grant(u);
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g2 });
    expect(out.newerGrantKept).toBeFalsy();
    expect(out.erasureFailures).toEqual([]);
    expect(engine.calls).toEqual([{ userId: String(u) }]);
    expect(scrubs).toEqual([[String(u)]]);
    expect(engine.live.get(String(u))).toEqual({ ...ERASED, grantId: g1 });
    expect(await offerOf(u)).toEqual(expect.objectContaining({ ...OFFER_SCRUBBED, planGrantId: g1 }));
  });

  // SEC-379-T3-10: the id sent is the STORED grant's, never the request's string; an upper-case id would pass a format
  // check, match no stored (lower-case) id and answer { erased: 0 } as if done.
  test('an upper-case grant id in the request still erases: the stored grant\'s lower-case id is what is sent', async () => {
    const u = new mongoose.Types.ObjectId();
    const g1 = await replaced(u);
    await setUnder(u, g1);
    await grant(u);
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1.toUpperCase() });
    expect(out.erasureFailures).toEqual([]);
    expect(engine.calls).toEqual([{ userId: String(u), grantId: g1 }]);
    expect(scrubs).toEqual([[String(u), { grantId: g1 }]]);
    expect(engine.live.get(String(u))).toEqual({ ...ERASED, grantId: g1 });
  });

  test.each([['set-hr-shifts', () => { engine.fail = true; }, () => { engine.fail = false; }],
    ['offer-state', () => { offers.scrubUser = async () => { throw new Error('redis down'); }; }, () => { delete offers.scrubUser; }]])(
    'the %s step failing is recorded pending and a repeat withdrawal retries it', async (token, arrange, restore) => {
      const realScrub = offers.scrubUser;
      const u = new mongoose.Types.ObjectId();
      const g1 = await replaced(u);
      await setUnder(u, g1);
      await grant(u);
      arrange();
      const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
      const row = await ConsentRecord.findOne({ withdrawsGrantId: g1 }).lean();
      expect(out.erasureFailures).toEqual([token]);
      expect([row.erasure.state, row.erasure.failed]).toEqual(['pending', [token]]);
      restore();
      if (!offers.scrubUser) offers.scrubUser = realScrub;
      const retry = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
      expect(retry.erasureFailures).toEqual([]);
      expect((await ConsentRecord.findOne({ withdrawsGrantId: g1 }).lean()).erasure.state).toBe('done');
      expect(engine.live.get(String(u))).toEqual({ ...ERASED, grantId: g1 });
      expect(await offerOf(u)).toEqual(expect.objectContaining({ ...OFFER_SCRUBBED, planGrantId: g1 }));
    },
  );

  test('in a replaced grant\'s withdrawal set-hr-shifts runs before hr-learning', async () => {
    const u = new mongoose.Types.ObjectId();
    const g1 = await replaced(u);
    await setUnder(u, g1);
    await grant(u);
    const order = [];
    engine.onErase = async () => { order.push('set-hr-shifts'); };
    learningRepo.onDeleteHr = async () => { order.push('hr-learning'); };
    await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
    expect(order).toEqual(['set-hr-shifts', 'hr-learning']);
  });
});

// Security lead at 849ff75 (consent.js, the replaced-grant cut): the bound is the newer grant's grantedAt, exclusive. A
// row of a moment created 1 ms before it goes; one created at it stays with the newer grant. A moment created inside
// the milliseconds between G2's grantedAt and its commit, under G1, would keep its rows: BE-648 owes a grant-scoped
// erasure for that edge (track 3's deleteHrOfMoment for the moments whose plan names the withdrawn grant).
test('the replaced-grant cut is the newer grant\'s grantedAt, exclusive', async () => {
  const u = new mongoose.Types.ObjectId();
  const g1 = await grant(u);
  await ConsentRecord.updateOne({ _id: g1 }, { $set: { grantedAt: new Date(Date.UTC(2026, 10, 1)) } });
  const g2 = await grant(u);
  const cut = (await ConsentRecord.findById(g2).lean()).grantedAt;
  const seenBefore = [];
  learningRepo.onDeleteHr = async () => {};
  const realDelete = learningRepo.deleteHr;
  learningRepo.deleteHr = async function deleteHr(userId, opts) { seenBefore.push(opts && opts.before); return realDelete.call(this, userId, opts); };
  try {
    const row = (createdAt) => ({ _id: new mongoose.Types.ObjectId(), userId: u, kind: 'hr', facetKey: 't', d: 0.1, createdAt });
    const justBefore = row(new Date(cut.getTime() - 1));
    const atCut = row(new Date(cut.getTime()));
    await mockCol('learningrows').insertMany([justBefore, atCut]);
    const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
    expect(out.erasureFailures).toEqual([]);
    expect(seenBefore.map((d) => d.getTime())).toEqual([cut.getTime()]);
    expect((await mockCol('learningrows').find({ userId: u }).toArray()).map((r) => String(r._id))).toEqual([String(atCut._id)]);
  } finally {
    learningRepo.deleteHr = realDelete;
  }
});
