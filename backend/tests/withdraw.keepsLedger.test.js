'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// R-18 (DEC-213, ADR-0019): a health-consent withdrawal erases every `src:'hr'` MomentRow in EVERY moment and the
// legacy HR-keyed learning (RewardEvent, PersonalWeights — OPEN-04, until an owner (b) plan drops them), and NEVER
// touches the learning ledger's non-'hr' rows (`learningrows`: taps, answers and steer; kind 'hr' goes under
// 'hr-learning', withdraw.hrDerivedTraces). Real Mongo; the ledger is read as raw
// documents in its own collection, so this holds whatever track 3's model looks like.

const mockCol = (name) => require('mongoose').connection.collection(name);
jest.mock('../app/services/offers/momentPort', () => ({
  present: true,
  async appendRow() {},
  async eraseHrRows({ userId, before }) {
    const filter = { userId: String(userId), src: 'hr' };
    if (before) filter.at = { $lt: before };
    return { deleted: (await mockCol('momentrows').deleteMany(filter)).deletedCount };
  },
  async mirrorOffers() {},
  // BE-567: the port zeroes every moment's durable offer counters (raw documents in their own collection).
  async eraseOffers({ userId, before = null }) {
    const filter = { userId: new (require('mongodb').ObjectId)(String(userId)) };
    if (before) filter.createdAt = { $lt: new Date(before) };
    const r = await require('mongoose').connection.collection('moments')
      .updateMany(filter, { $set: { 'offers.shownCount': 0, 'offers.declinedDirs': [], 'offers.lastShownAtTrack': null } });
    return { cleared: r.modifiedCount };
  },
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const ConsentRecord = require('../app/models/ConsentRecord');
const { RewardEvent } = require('../app/models/RewardEvent');
const { PersonalWeights } = require('../app/models/PersonalWeights');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_ledger' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); });
afterEach(() => infoSpy.mockRestore());

test('after a withdrawal every non-\'hr\' LearningRow survives and every src:hr MomentRow in every moment is gone', async () => {
  const u = new mongoose.Types.ObjectId();
  const bystander = new mongoose.Types.ObjectId();
  const { record } = await recordConsent(u, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });

  await mockCol('learningrows').insertMany([
    { userId: u, momentId: 'm1', facetKey: 'ctx.walking.energy', value: 0.3, weight: 1, kind: 'steer' },
    { userId: u, momentId: 'm2', facetKey: 'tap.pos_high.tempo', value: -0.2, weight: 0.5, kind: 'plan' },
    { userId: u, momentId: 'm2', facetKey: 'after.too_soft.energy', value: 0.4, weight: 1, kind: 'answer', asked: true },
  ]);
  await mockCol('momentrows').insertMany([
    { userId: String(u), momentId: 'm1', src: 'hr', kind: 'offer_accepted', at: new Date() },
    { userId: String(u), momentId: 'm2', src: 'hr', kind: 'body_state', at: new Date() },
    { userId: String(u), momentId: 'm2', src: 'user', kind: 'steer', at: new Date() },
    { userId: String(bystander), momentId: 'b1', src: 'hr', kind: 'offer_declined', at: new Date() },
  ]);
  await RewardEvent.collection.insertOne({ userId: u, bucket: 'x' });
  await PersonalWeights.collection.insertOne({ userId: u });

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: String(record._id) });

  expect(out.erasureFailures).toEqual([]);
  expect(await mockCol('learningrows').countDocuments({ userId: u })).toBe(3);
  expect(await mockCol('momentrows').countDocuments({ userId: String(u), src: 'hr' })).toBe(0);
  expect(await mockCol('momentrows').countDocuments({ userId: String(u), src: 'user' })).toBe(1);
  expect(await mockCol('momentrows').countDocuments({ userId: String(bystander) })).toBe(1);
  expect(await RewardEvent.collection.countDocuments({ userId: u })).toBe(0);
  expect(await PersonalWeights.collection.countDocuments({ userId: u })).toBe(0);
  expect((await ConsentRecord.findOne({ withdrawsGrantId: record._id }).lean()).erasure.state).toBe('done');
});

test('no withdrawal path names the learning ledger (source guard)', () => {
  const dir = path.join(__dirname, '..', 'app', 'services', 'privacy');
  for (const f of ['consent.js', 'learningErasure.js', 'sessionHealthErasure.js', 'wearableErasure.js']) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    expect([f, /LearningRow|learningrows/.test(src.replace(/\/\/.*$/gm, ''))]).toEqual([f, false]);
  }
});

test('a failed HR-row erasure leaves the withdrawal standing and the erasure owed ("pending")', async () => {
  const momentPort = require('../app/services/offers/momentPort');
  const spy = jest.spyOn(momentPort, 'eraseHrRows').mockRejectedValueOnce(new Error('mongo down'));
  const u = new mongoose.Types.ObjectId();
  const { record } = await recordConsent(u, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: String(record._id) });
  expect(out.erasureFailures).toEqual(['hr-rows']);
  const row = await ConsentRecord.findOne({ withdrawsGrantId: record._id }).lean();
  expect(row.status).toBe('withdrawn');
  expect(row.erasure.state).toBe('pending');
  expect(row.erasure.failed).toEqual(['hr-rows']);
  spy.mockRestore();
});
