'use strict';

// The production assembly of the offer engine: with no Redis it runs on the in-process store and bus; it delivers
// only to this instance's sockets of the user, and only to wire >= 3 (socket.md § Versioning); the current grant
// is the newest granted, current-version ConsentRecord (real Mongo); a withdrawal published here reaches the
// user's local sockets as S-16.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

const mockSockets = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({
    local: { in: (room) => ({ fetchSockets: async () => mockSockets.filter((s) => s.room === room) }) },
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis in this test'); } }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const ConsentRecord = require('../app/models/ConsentRecord');
const { recordConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const runtime = require('../app/services/offers');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_offer_runtime' });
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await mongoose.disconnect(); await mem.stop(); });

const sock = (userId, wire) => {
  const s = { room: `user:${userId}`, data: { wire }, got: [], emit(e, p) { this.got.push({ e, p }); } };
  mockSockets.push(s);
  return s;
};

test('the current grant is the newest granted row, and null after a withdrawal row', async () => {
  const u = new mongoose.Types.ObjectId();
  expect(await runtime.currentGrantId(u)).toBeNull();
  const { record } = await recordConsent(u, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  expect(await runtime.currentGrantId(u)).toBe(String(record._id));
  await ConsentRecord.create({ userId: u, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: 1, status: 'withdrawn', withdrawnAt: new Date() });
  expect(await runtime.currentGrantId(u)).toBeNull();
});

test('local delivery reaches the user\'s wire-3 sockets only; a withdrawal reaches them as consent_withdrawn', async () => {
  const u = String(new mongoose.Types.ObjectId());
  const other = String(new mongoose.Types.ObjectId());
  const a3 = sock(u, 3);
  const a2 = sock(u, 2);
  const o3 = sock(other, 3);
  const engine = runtime.getOfferEngine();
  expect(runtime.getOfferEngine()).toBe(engine); // one per process
  await engine.publishConsentWithdrawn({ userId: u, grantId: 'g', at: '2026-12-17T10:00:00.000Z' });
  expect(a3.got).toEqual([{ e: 'consent_withdrawn', p: { v: 3, grantId: 'g', at: '2026-12-17T10:00:00.000Z' } }]);
  expect(a2.got).toEqual([]);
  expect(o3.got).toEqual([]);
});

test('the feature flag is read live, default off', () => {
  delete process.env.HR_OFFERS_ENABLED;
  expect(runtime.hrOffersEnabled()).toBe(false);
  process.env.HR_OFFERS_ENABLED = 'true';
  expect(runtime.hrOffersEnabled()).toBe(true);
  process.env.HR_OFFERS_ENABLED = 'TRUE';
  expect(runtime.hrOffersEnabled()).toBe(false);
  delete process.env.HR_OFFERS_ENABLED;
});
