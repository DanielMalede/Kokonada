'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-876 (SEC-BP-22; owner ruling 2026-12-22: a withdrawal erases every heart-rate trace). A sentence report whose key
// speaks of the heart rate or the strap is a heart-rate trace: the withdrawal of health-data consent deletes it, in every
// moment, and only the withdrawing account's. A report of any other sentence stays (90 days, H-13). Which keys tell of
// the body is one closed decision per reportable key; a key added without a decision fails here. Real Mongo.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const SentenceReport = require('../app/models/SentenceReport');
const { withdrawConsent, recordConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_sentence_report_withdrawal' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); });
afterEach(() => { infoSpy.mockRestore(); });

test('every reportable key has a decision: whether it tells of the heart rate or the strap', () => {
  const { SENTENCE_KEYS, HEALTH_TELLING } = SentenceReport;
  expect(Object.keys(HEALTH_TELLING).sort()).toEqual([...SENTENCE_KEYS].sort());
  for (const k of SENTENCE_KEYS) expect(typeof HEALTH_TELLING[k]).toBe('boolean');
  // The decision as made: the strap's settling sentence names the strap and the heart-rate offers; the others name the
  // marks, the context and the direction.
  expect(SENTENCE_KEYS.filter((k) => HEALTH_TELLING[k])).toEqual(['rcpt.head.bleWarm']);
  expect(SentenceReport.HEALTH_TELLING_KEYS).toEqual(['rcpt.head.bleWarm']);
});

test('a withdrawal deletes the withdrawing account\'s health-telling reports, in every moment; the rest and other accounts\' stay', async () => {
  const a = await User.create({ ssoProvider: 'google', ssoId: `a-${Date.now()}`, email: 'a@example.test' });
  const b = await User.create({ ssoProvider: 'google', ssoId: `b-${Date.now()}`, email: 'b@example.test' });
  await recordConsent(a._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  await recordConsent(b._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  const m1 = new mongoose.Types.ObjectId();
  const m2 = new mongoose.Types.ObjectId();
  const mb = new mongoose.Types.ObjectId();
  await SentenceReport.create([
    { userId: a._id, momentId: m1, sentenceKey: 'rcpt.head.bleWarm', reason: 'untrue' },
    { userId: a._id, momentId: m2, sentenceKey: 'rcpt.head.bleWarm', reason: 'other' },
    { userId: a._id, momentId: m1, sentenceKey: 'rcpt.head.down', reason: 'untrue' },
    { userId: b._id, momentId: mb, sentenceKey: 'rcpt.head.bleWarm', reason: 'untrue' },
  ]);

  const failures = await withdrawConsent(a._id, HEALTH_CONSENT_PURPOSE);

  expect(await SentenceReport.countDocuments({ userId: a._id, sentenceKey: 'rcpt.head.bleWarm' })).toBe(0);
  expect((await SentenceReport.find({ userId: a._id }).lean()).map((r) => r.sentenceKey)).toEqual(['rcpt.head.down']);
  expect(await SentenceReport.countDocuments({ userId: b._id })).toBe(1);
  expect(failures ?? []).not.toContain('sentence-reports');
});
