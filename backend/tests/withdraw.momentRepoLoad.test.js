'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// SEC-380 re-review at af0689b (S2): the moment port treats track 3's momentRepo as ABSENT only when the repo file
// itself is not there. A repo that is there but fails to load (a dependency inside it is missing, or it throws)
// is a failed erasure, recorded on the withdrawal row ('hr-rows', 'moment-offers'), never an erasure of nothing
// recorded as done.
//
// The repo is mounted at its path (virtual only while track 3's file is absent; see withdraw.setPort.test.js) and throws on load the way Node
// does when one of ITS requires is missing: MODULE_NOT_FOUND, with the repo in the require stack.

jest.mock('../app/repositories/momentRepo', () => {
  const err = new Error("Cannot find module 'missing-dependency'\nRequire stack:\n- /srv/app/repositories/momentRepo.js");
  err.code = 'MODULE_NOT_FOUND';
  throw err;
}, { virtual: !require('fs').existsSync(require('path').join(__dirname, '../app/repositories/momentRepo.js')) });
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const ConsentRecord = require('../app/models/ConsentRecord');
const momentPort = require('../app/services/offers/momentPort');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_repo_load' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); });
afterEach(() => infoSpy.mockRestore());

test('a repo whose own require fails makes each port call throw, not answer "nothing to erase"', async () => {
  await expect(momentPort.eraseHrRows({ userId: 'u', before: null })).rejects.toThrow(/missing-dependency/);
  await expect(momentPort.eraseOffers({ userId: 'u' })).rejects.toThrow(/missing-dependency/);
});

test('the withdrawal records hr-rows and moment-offers as owed', async () => {
  const u = new mongoose.Types.ObjectId();
  const { record } = await recordConsent(u, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId: String(record._id) });
  expect(out.erasureFailures).toEqual(expect.arrayContaining(['hr-rows', 'moment-offers']));
  const row = await ConsentRecord.findOne({ withdrawsGrantId: record._id }).lean();
  expect([row.status, row.erasure.state]).toEqual(['withdrawn', 'pending']);
});
