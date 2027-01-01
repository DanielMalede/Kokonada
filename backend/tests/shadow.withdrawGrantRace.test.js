'use strict';

// RA-5 (resilience audit of #380 at 2720e83): withdrawBoundGrant reads the current state, then writes the
// withdrawal row. A grant that lands between the two (another phone, a re-consent) was not yet "newer" when the
// state was read, so the withdrawal row was written as an ordinary one, became the latest row, and the newer
// grant, which the user had just given, read as withdrawn. After the write, a granted row created after the
// target and not after the withdrawal row marks the withdrawal superseded and takes the older-grant path.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

jest.mock('../app/services/offers/momentPort', () => ({
  present: true, async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {},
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

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { getConsentStatusWithGrant } = require('../app/services/privacy/consentState');

jest.setTimeout(120000);
let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_ra5_withdraw_race' });
  await ConsentRecord.init();
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });

test('RA-5: a grant landing between the bound withdrawal\'s state read and its row stays current', async () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const user = await User.create({ ssoProvider: 'google', ssoId: `ra5-${Date.now()}`, email: 'ra5@example.test' });
  const first = await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  const g1 = String(first.record._id);
  let g2 = null;
  const realCreate = ConsentRecord.create.bind(ConsentRecord);
  const spy = jest.spyOn(ConsentRecord, 'create').mockImplementationOnce(async (doc) => {
    const second = await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
    g2 = String(second.record._id);
    await new Promise((r) => setTimeout(r, 5));
    return realCreate(doc);
  });
  await withdrawConsent(user._id, HEALTH_CONSENT_PURPOSE, { grantId: g1 });
  spy.mockRestore();
  info.mockRestore();
  const status = await getConsentStatusWithGrant(user._id, HEALTH_CONSENT_PURPOSE);
  expect(g2).not.toBeNull();
  expect(status.granted).toBe(true);
  expect(status.grantId).toBe(g2);
  // The withdrawal row is kept, marked superseded, so it never decides the current state.
  const row = await ConsentRecord.findOne({ withdrawsGrantId: g1 }).lean();
  expect(row.supersededTarget).toBe(true);
});

test('RA-5: with no grant in between, the bound withdrawal of the current grant still withdraws it', async () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const user = await User.create({ ssoProvider: 'google', ssoId: `ra5b-${Date.now()}`, email: 'ra5b@example.test' });
  const first = await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  await withdrawConsent(user._id, HEALTH_CONSENT_PURPOSE, { grantId: String(first.record._id) });
  info.mockRestore();
  const status = await getConsentStatusWithGrant(user._id, HEALTH_CONSENT_PURPOSE);
  expect(status.granted).toBe(false);
  expect(status.grantId).toBeNull();
});

// RA-20 (resilience audit of #380 at bb1d9bd): the RA-5 query matched ANY grant created between the target and the
// withdrawal row, so a grant the user had himself withdrawn since (g2, withdrawn before g1 is) read as "a grant
// that raced in": the g1 withdrawal was marked superseded and took the older-grant path (a partial erasure)
// although nothing is current. Only a grant created after the state was read, and not itself withdrawn, counts.
test('RA-20: grant g1, grant g2, withdraw g2, withdraw g1: nothing is current and the g1 withdrawal is an ordinary one', async () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const gap = () => new Promise((r) => setTimeout(r, 5));
  const user = await User.create({ ssoProvider: 'google', ssoId: `ra20-${Date.now()}`, email: 'ra20@example.test' });
  const first = await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  await gap();
  const second = await recordConsent(user._id, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  await gap();
  await withdrawConsent(user._id, HEALTH_CONSENT_PURPOSE, { grantId: String(second.record._id) });
  await gap();
  await withdrawConsent(user._id, HEALTH_CONSENT_PURPOSE, { grantId: String(first.record._id) });
  info.mockRestore();
  const status = await getConsentStatusWithGrant(user._id, HEALTH_CONSENT_PURPOSE);
  expect(status.granted).toBe(false);
  const w1 = await ConsentRecord.findOne({ withdrawsGrantId: first.record._id }).lean();
  expect(w1).not.toBeNull();
  expect(w1.supersededTarget).not.toBe(true);
});
