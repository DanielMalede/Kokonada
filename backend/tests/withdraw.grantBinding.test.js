'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// H-23, H-24, H-25 and D-08 on REAL Mongo through the real consent router and controller. A withdrawal names the
// grant it withdraws (DEC-214): the latest grant → today's full withdrawal; an older grant while a newer one
// stands → the newer grant stays current and only body data and `src:'hr'` rows from before the newer grant's
// grantedAt are erased (OPEN-07). A repeat is idempotent. The `erase` token (no `ep`, survives a remote
// sign-out) may withdraw; it opens nothing else. HR rows are erased through track 3's momentRepo contract,
// played here by a stateful double over the real `momentrows` collection.

const mockMomentRows = () => require('mongoose').connection.collection('momentrows');
jest.mock('../app/services/offers/momentPort', () => ({
  present: true,
  async appendRow(row) { await mockMomentRows().insertOne({ ...row, at: new Date() }); },
  async eraseHrRows({ userId, before }) {
    const filter = { userId: String(userId), src: 'hr' };
    if (before) filter.at = { $lt: before };
    const r = await mockMomentRows().deleteMany(filter);
    return { deleted: r.deletedCount };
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
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const BiometricLog = require('../app/models/BiometricLog');
const { signTyped } = require('../app/services/auth/typedTokens');
const Device = require('../app/models/Device');
const { mintEraseToken } = require('../app/services/auth/devices');
const { HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consentState');
const consentRouter = require('../app/routes/consent');

jest.setTimeout(120000);

const app = express();
app.use(express.json());
app.use('/api/consent', consentRouter);

const PURPOSE = HEALTH_CONSENT_PURPOSE;
let mem;
let user;
let infoSpy;

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_binding' });
  await ConsentRecord.init();
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  await Promise.all([User.deleteMany({}), ConsentRecord.deleteMany({}), BiometricLog.deleteMany({}), mockMomentRows().deleteMany({})]);
  user = await User.create({ ssoProvider: 'google', ssoId: `w-${Date.now()}-${Math.random()}`, email: 'w@example.test' });
  // Track 6 (H-45, SEC-382-10): an erase token works only as its registered device's current one, so the phone is
  // registered and its token minted the way the server mints it.
  await Device.deleteMany({});
  await Device.create({ userId: user._id, installationId: 'phone-1', publicKey: 'test-key', firstSeenAt: new Date(), activeSince: new Date() });
  eraseToken = (await mintEraseToken(user._id, 'phone-1')).eraseToken;
});
afterEach(() => infoSpy.mockRestore());

const access = () => ({ Authorization: `Bearer ${signTyped('access', { userId: String(user._id) }, 3600)}` });
let eraseToken;
const erase = () => ({ Authorization: `Bearer ${eraseToken}` });

async function grant() {
  // What the live phone sends (SEC-BP-2: the door records only this version's grant).
  const r = await request(app).post('/api/consent').set(access()).send({ purpose: PURPOSE, dataCategories: ['heart_rate', 'resting_heart_rate'], clientVersion: CURRENT_CONSENT_VERSION });
  expect(r.status).toBe(201);
  return r.body.grantId;
}
const hrRow = (at) => mockMomentRows().insertOne({ userId: String(user._id), momentId: 'm', src: 'hr', kind: 'offer_accepted', at });
const userRow = (at) => mockMomentRows().insertOne({ userId: String(user._id), momentId: 'm', src: 'user', kind: 'steer', at });
const bio = (at) => BiometricLog.create({ userId: user._id, heartRate: 70, source: 'ble_strap', recordedAt: at });

test('H-23 returns the new grantId; H-24 returns the current grantId, and null after a withdrawal', async () => {
  // BE-863: before any grant H-24 says the record is none (never gave consent), not withdrawn.
  const never = await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(access());
  expect(never.body).toEqual({ granted: false, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'none', grantId: null });
  const g = await grant();
  expect(g).toMatch(/^[0-9a-f]{24}$/);
  const s = await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(access());
  expect(s.body).toEqual({ granted: true, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'granted', grantId: g });
  await request(app).post('/api/consent/withdraw').set(access()).send({ purpose: PURPOSE, grantId: g });
  const after = await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(access());
  expect(after.body).toEqual({ granted: false, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'withdrawn', grantId: null });
});

test('withdrawing the latest grant: full erasure of HR rows in every moment, steer rows kept, bound row written', async () => {
  const g = await grant();
  await hrRow(new Date());
  await mockMomentRows().insertOne({ userId: String(user._id), momentId: 'other-moment', src: 'hr', kind: 'body_state', at: new Date() });
  await userRow(new Date());
  await bio(new Date());
  const r = await request(app).post('/api/consent/withdraw').set(access()).set('Idempotency-Key', 'idem-1')
    .send({ purpose: PURPOSE, grantId: g, clientAt: '2026-12-17T09:00:00.000Z', deviceId: 'phone-1' });
  expect(r.status).toBe(200);
  expect(r.body).toEqual({
    granted: false, currentVersion: CURRENT_CONSENT_VERSION, staleVersion: false, record: 'withdrawn', status: 'withdrawn', grantId: g, newerGrantKept: false, erasure: 'done',
  });
  expect(await mockMomentRows().countDocuments({ src: 'hr' })).toBe(0);
  expect(await mockMomentRows().countDocuments({ src: 'user' })).toBe(1);
  expect(await BiometricLog.countDocuments({ userId: user._id })).toBe(0);
  const row = await ConsentRecord.findOne({ userId: user._id, status: 'withdrawn' }).lean();
  expect(String(row.withdrawsGrantId)).toBe(g);
  expect(row.clientAt.toISOString()).toBe('2026-12-17T09:00:00.000Z');
  expect(row.deviceId).toBe('phone-1');
  expect(row.idemKey).toBe('idem-1');
  expect(row.erasure.state).toBe('done');
});

test('a repeat of the same withdrawal is 200 withdrawn and writes one row', async () => {
  const g = await grant();
  const body = { purpose: PURPOSE, grantId: g };
  const r1 = await request(app).post('/api/consent/withdraw').set(access()).send(body);
  const r2 = await request(app).post('/api/consent/withdraw').set(erase()).send(body);
  expect(r1.status).toBe(200);
  expect(r2.status).toBe(200);
  expect(r2.body.status).toBe('withdrawn');
  expect(await ConsentRecord.countDocuments({ userId: user._id, status: 'withdrawn' })).toBe(1);
});

test('two withdrawals of one grant at once: one row (the unique bound index), both answered 200', async () => {
  const g = await grant();
  const body = { purpose: PURPOSE, grantId: g };
  const [a, b] = await Promise.all([
    request(app).post('/api/consent/withdraw').set(access()).send(body),
    request(app).post('/api/consent/withdraw').set(erase()).send(body),
  ]);
  expect([a.status, b.status]).toEqual([200, 200]);
  expect(await ConsentRecord.countDocuments({ userId: user._id, status: 'withdrawn' })).toBe(1);
});

test('a queued withdrawal of an older grant keeps the newer grant and erases only what came before it', async () => {
  const g1 = await grant();
  const t0 = new Date(Date.now() - 60_000);
  await hrRow(t0);
  await bio(t0);
  await new Promise((r) => setTimeout(r, 15));
  const g2 = await grant();
  const g2Row = await ConsentRecord.findById(g2).lean();
  await hrRow(new Date(g2Row.grantedAt.getTime() + 1000));
  await bio(new Date(g2Row.grantedAt.getTime() + 1000));

  const r = await request(app).post('/api/consent/withdraw').set(erase())
    .send({ purpose: PURPOSE, grantId: g1, clientAt: t0.toISOString(), deviceId: 'old-phone' });
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ status: 'withdrawn', grantId: g1, newerGrantKept: true, erasure: 'done', granted: true });

  const s = await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(access());
  expect(s.body).toMatchObject({ granted: true, grantId: g2 });
  expect(await mockMomentRows().countDocuments({ src: 'hr' })).toBe(1);
  expect(await BiometricLog.countDocuments({ userId: user._id })).toBe(1);
});

test('a grant that is not this user\'s, or unknown, is 404 GRANT_NOT_FOUND and writes nothing', async () => {
  await grant();
  const stranger = await User.create({ ssoProvider: 'google', ssoId: `s-${Date.now()}`, email: 's@example.test' });
  const theirs = await ConsentRecord.create({
    userId: stranger._id, purpose: PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(),
  });
  for (const grantId of [String(theirs._id), String(new mongoose.Types.ObjectId()), 'not-an-id']) {
    const r = await request(app).post('/api/consent/withdraw').set(access()).send({ purpose: PURPOSE, grantId });
    expect([r.status, r.body]).toEqual([404, { code: 'GRANT_NOT_FOUND' }]);
  }
  expect(await ConsentRecord.countDocuments({ status: 'withdrawn' })).toBe(0);
});

test('a legacy body without grantId withdraws the latest grant, as today', async () => {
  await grant();
  await hrRow(new Date());
  const r = await request(app).post('/api/consent/withdraw').set(access()).send({ purpose: PURPOSE });
  expect(r.status).toBe(200);
  expect(r.body.granted).toBe(false);
  expect(await mockMomentRows().countDocuments({ src: 'hr' })).toBe(0);
});

test('the erase token withdraws but opens no other consent route', async () => {
  const g = await grant();
  expect((await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(erase())).status).toBe(401);
  expect((await request(app).post('/api/consent').set(erase()).send({ purpose: PURPOSE })).status).toBe(401);
  const r = await request(app).post('/api/consent/withdraw').set(erase()).send({ purpose: PURPOSE, grantId: g });
  expect(r.status).toBe(200);
});

// Round 2 (security-auditor at b09ab81), SEC-380-8: the erase token exists for the health-consent outbox, so it
// may withdraw that purpose only; any other purpose needs the session. Nothing is written for a refused one.
test('SEC-380-8: an erase token withdraws only the health-data purpose', async () => {
  const other = 'marketing_emails';
  const before = await ConsentRecord.countDocuments({});
  for (const body of [{ purpose: other }, { purpose: other, grantId: '64b000000000000000000001' }]) {
    const r = await request(app).post('/api/consent/withdraw').set(erase()).send(body);
    expect([r.status, r.body]).toEqual([403, { code: 'WRONG_TOKEN_TYPE' }]);
  }
  expect(await ConsentRecord.countDocuments({})).toBe(before);
  const g = await grant();
  expect((await request(app).post('/api/consent/withdraw').set(erase()).send({ purpose: PURPOSE, grantId: g })).status).toBe(200);
  expect((await request(app).post('/api/consent/withdraw').set(access()).send({ purpose: other })).status).not.toBe(403);
});

// SEC-BP-12 (security review of the joined server at f8a9912): the erase token is the outbox's, and the outbox always
// names the grant it withdraws. Without a grantId the erase token withdrew the LATEST grant, so a withdrawal queued on
// an old phone took down a newer grant given since and erased its data. Now the erase token must name its grant;
// the access token keeps the legacy body (the case above).
test('SEC-BP-12: an erase token without a grantId is refused and the newer grant stays current', async () => {
  await grant();
  const newer = await grant();
  await hrRow(new Date());
  const before = await ConsentRecord.countDocuments({});
  const r = await request(app).post('/api/consent/withdraw').set(erase()).send({ purpose: PURPOSE });
  expect([r.status, r.body]).toEqual([400, { code: 'GRANT_ID_REQUIRED' }]);
  expect(await ConsentRecord.countDocuments({})).toBe(before);
  expect(await mockMomentRows().countDocuments({ src: 'hr' })).toBe(1);
  const s = await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(access());
  expect(s.body).toEqual(expect.objectContaining({ granted: true, grantId: newer }));
});
