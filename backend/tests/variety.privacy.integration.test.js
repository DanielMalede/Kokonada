'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// "כמה גיוון" (docs/contracts D-06, T4): the saved variety is a closed music preference on the account's own
// draft. It leaves with the export (Art. 15) and with the account (Art. 17), on a real Mongo, through the real
// export service and the real deletion controller: no code was added to either, so this pins that the
// collection-wide paths still carry the new field.

jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn() }));
jest.mock('apple-signin-auth', () => ({ verifyIdToken: jest.fn() }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const NextPlan = require('../app/models/NextPlan');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const { exportUserData } = require('../app/services/privacy/userDataExport');
const { deleteAccount } = require('../app/controllers/authController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_variety_privacy' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem?.stop();
});
beforeEach(() => {
  for (const level of ['log', 'info', 'warn', 'error']) jest.spyOn(console, level).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const res = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });
const draft = (variety) => ({
  persistent: { setLenMin: 40, dir: 'auto', variety, styles: [], excludeStyles: [] },
  oneShot: { styles: null, noLearn: false },
});

async function userWithVariety(email, variety) {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${email}`, email });
  await nextPlanRepo.getOrCreate(user._id);
  await nextPlanRepo.put(user._id, 0, draft(variety));
  return user;
}

test('the export carries nextPlan.persistent.variety', async () => {
  const user = await userWithVariety('variety-export@example.com', 'very_varied');
  const other = await userWithVariety('variety-other@example.com', 'very_close');
  const out = await exportUserData(user._id);
  expect(out.collections.nextplans).toHaveLength(1);
  expect(out.collections.nextplans[0].persistent.variety).toBe('very_varied');
  expect(JSON.stringify(out)).not.toContain(String(other._id));
});

test('deletion leaves no NextPlan, and not another account\'s', async () => {
  const user = await userWithVariety('variety-delete@example.com', 'varied');
  const bystander = await userWithVariety('variety-bystander@example.com', 'close');
  await deleteAccount({ user: { _id: user._id }, auth: {} }, res(), jest.fn());
  expect(await User.exists({ _id: user._id })).toBeNull();
  expect(await NextPlan.countDocuments({ userId: user._id })).toBe(0);
  expect(await mongoose.connection.collection('nextplans').countDocuments({ userId: user._id })).toBe(0);
  expect((await NextPlan.findOne({ userId: bystander._id }).lean()).persistent.variety).toBe('close');
});
