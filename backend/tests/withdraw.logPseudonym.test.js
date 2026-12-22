'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// Owner ruling 2026-12-22 (round 4): the `[consent-withdrawal]` accountability line names the user by a KEYED
// pseudonym, never the raw user id. Same user, same pseudonym (an operator can follow one account's withdrawals
// and, holding the key, link it back); different users, different pseudonyms; no 24-hex run anywhere on the line;
// the counts stay. Real Mongo, the real consent service; the moment port is a stateful stand-in.

jest.mock('../app/services/offers/momentPort', () => ({
  present: true,
  async appendRow() {},
  async eraseHrRows() { return { deleted: 0 }; },
  async mirrorOffers() {},
  async eraseOffers() { return { cleared: 0 }; },
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_log_pseudonym' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => { infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {}); });
afterEach(() => infoSpy.mockRestore());

const lines = () => infoSpy.mock.calls.map((c) => String(c[0])).filter((l) => l.startsWith('[consent-withdrawal]'));
const userField = (line) => /^\[consent-withdrawal\] user=(\S+) /.exec(line)?.[1];

async function grantAndWithdraw(userId) {
  const { record } = await recordConsent(userId, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE, { grantId: String(record._id) });
  return lines().at(-1);
}

test('the line names no user id: no 24-hex run, and never the id itself', async () => {
  const u = new mongoose.Types.ObjectId();
  const line = await grantAndWithdraw(u);
  expect(line).not.toMatch(/[0-9a-fA-F]{24}/);
  expect(line).not.toContain(String(u));
  expect(userField(line)).toMatch(/^u-[A-Za-z0-9_-]{22}$/);
});

test('the same user always gets the same pseudonym, and different users different ones', async () => {
  const u = new mongoose.Types.ObjectId();
  const v = new mongoose.Types.ObjectId();
  const first = userField(await grantAndWithdraw(u));
  const again = userField(await grantAndWithdraw(u));
  const other = userField(await grantAndWithdraw(v));
  expect(again).toBe(first);
  expect(other).not.toBe(first);
});

test('the counts stay on the line', async () => {
  const line = await grantAndWithdraw(new mongoose.Types.ObjectId());
  expect(line).toMatch(new RegExp(`^\\[consent-withdrawal\\] user=u-[A-Za-z0-9_-]{22} purpose=${HEALTH_CONSENT_PURPOSE} `
    + 'providerErasureFailures=\\d+ learningJobs=\\S+ learning=\\S+ rewardEvents=\\d+ personalWeights=\\d+ '
    + 'sessionHealth=\\S+ sessions=\\d+ sessionTargets=\\d+ serveEvents=\\d+ redisKeys=\\d+ sessionHealthFailed=\\S+ stateJobs=\\S+$'));
});

// SEC-380 S3 (security-auditor at 8b29441): a missing id must not hash the words "null" or "undefined" into a
// pseudonym that looks like a real user's; it names nobody, as `u-none`.
test('a missing user id names nobody: u-none, never a hash of "null" or "undefined"', () => {
  const { userLogId } = require('../app/services/privacy/logId');
  expect(userLogId(null)).toBe('u-none');
  expect(userLogId(undefined)).toBe('u-none');
  expect(userLogId('')).toBe('u-none');
  expect(userLogId('   ')).toBe('u-none');
  expect(userLogId('null')).toMatch(/^u-[A-Za-z0-9_-]{22}$/);
});
