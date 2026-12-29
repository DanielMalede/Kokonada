'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-913: the phone's Device row holds the erase token a deletion is retried with. It went in the same batch as the other data,
// so a deletion that stopped half way left an account that its own phone's token could no longer delete (401). It goes last now,
// after the account itself (BE-916: a failed delete of the account left the same 401). The real routes, erasure and token checks, on real MongoDB; only one delete is made to fail, once.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockRedis = require('./helpers/redisHashFake').createRedisFake();
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => ({ byQueue: {}, inFlight: 0 }) }));
jest.mock('../app/utils/userRedisPurge', () => ({ purgeUserKeys: async () => 0 }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const DeletionReceipt = require('../app/models/DeletionReceipt');
const devices = require('../app/services/auth/devices');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_erasure_device_last' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockRedis.store.clear();
  await Promise.all([User.deleteMany({}), Device.deleteMany({}), DeletionReceipt.deleteMany({})]);
});
afterEach(() => jest.restoreAllMocks());

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
app.use((err, req, res, next) => { void next; res.status(500).json({ error: 'server' }); });

const deletion = (t) => request(app).delete('/api/auth/account').set({ Authorization: `Bearer ${t}` }).send({ clientAt: new Date().toISOString() });

// An account with its active phone, known for longer than a day, and that phone's erase token.
async function account() {
  const did = crypto.randomUUID();
  const user = await User.create({ ssoProvider: 'google', ssoId: crypto.randomUUID(), email: `${did}@example.test`, activeDeviceId: did });
  const past = new Date(Date.now() - 3 * 86400000);
  await Device.create({ userId: user._id, installationId: did, publicKey: 'k', model: 'Pixel 8', platform: 'android', firstSeenAt: past, activeSince: past, knownAt: past });
  return { user, eraseToken: (await devices.mintEraseToken(user._id, did)).eraseToken };
}

// MusicProfile is one of the batch; ConsentRecord is the last delete before the Device's own.
it.each(['MusicProfile', 'ConsentRecord'])('a deletion that stops at %s is finished by a retry with the same erase token', async (name) => {
  const a = await account();
  jest.spyOn(mongoose.models[name], 'deleteMany').mockRejectedValueOnce(new Error('the database went away'));

  expect((await deletion(a.eraseToken)).status).toBe(500);
  expect(await User.countDocuments({ _id: a.user._id })).toBe(1);
  expect(await Device.countDocuments({ userId: a.user._id })).toBe(1);

  expect((await deletion(a.eraseToken)).status).toBe(202);
  expect(await User.countDocuments({ _id: a.user._id })).toBe(0);
  expect(await Device.countDocuments({ userId: a.user._id })).toBe(0);
});

it('BE-916: a deletion that stops at the account itself is finished by a retry with the same erase token', async () => {
  const a = await account();
  jest.spyOn(User, 'deleteOne').mockRejectedValueOnce(new Error('the database went away'));

  expect((await deletion(a.eraseToken)).status).toBe(500);
  expect(await User.countDocuments({ _id: a.user._id })).toBe(1);

  expect((await deletion(a.eraseToken)).status).toBe(202);
  expect(await User.countDocuments({ _id: a.user._id })).toBe(0);
  expect(await Device.countDocuments({ userId: a.user._id })).toBe(0);
});

it('BE-916: a Device delete that fails once, after the account is gone, is done again: no row of the phone stays', async () => {
  const a = await account();
  jest.spyOn(Device, 'deleteMany').mockRejectedValueOnce(new Error('the database went away'));

  expect((await deletion(a.eraseToken)).status).toBe(202);
  expect(await User.countDocuments({ _id: a.user._id })).toBe(0);
  expect(await Device.countDocuments({ userId: a.user._id })).toBe(0);
});

// BE-921 (SEC-BP-33, RA-336). The phone reads "done" as "everything is deleted", so the receipt says it only once the row is gone.
describe('the account is gone and its Device row cannot be deleted', () => {
  const rows = (a) => Device.countDocuments({ userId: a.user._id });
  const lost = () => jest.fn().mockRejectedValueOnce(new Error('the database went away')).mockRejectedValueOnce(new Error('the database went away'));
  const status = (receipt) => request(app).get('/api/auth/account/deletion-status').set({ Authorization: `Bearer ${receipt}` }).then((r) => r.body.state);

  it('202, the token is revoked, the receipt is pending; the server finishes on its own and then it is done', async () => {
    const a = await account();
    const real = Device.deleteMany.bind(Device);
    const failing = lost();
    jest.spyOn(Device, 'deleteMany').mockImplementation((...q) => failing(...q) ?? real(...q));

    const res = await deletion(a.eraseToken);
    expect(res.status).toBe(202);
    expect(await User.countDocuments({ _id: a.user._id })).toBe(0);
    expect(mockRedis.store.size).toBeGreaterThan(0); // the erase token's mark
    expect(require('../app/config/sentry').captureException).toHaveBeenCalledTimes(1);
    expect([await rows(a), await status(res.body.receipt)]).toEqual([1, 'pending']);

    for (let i = 0; i < 100 && (await status(res.body.receipt)) !== 'done'; i += 1) await new Promise((r) => { setTimeout(r, 100); });
    expect([await rows(a), await status(res.body.receipt)]).toEqual([0, 'done']);
  });

  it('the phone\'s retry, told ACCOUNT_GONE, clears the row; when that fails too it is still told', async () => {
    const a = await account();
    await User.deleteOne({ _id: a.user._id }); // as a server that stopped between the two deletes leaves it
    jest.spyOn(Device, 'deleteMany').mockRejectedValueOnce(new Error('the database went away'));

    let res = await deletion(a.eraseToken);
    expect([res.status, res.body, await rows(a)]).toEqual([404, { code: 'ACCOUNT_GONE' }, 1]);
    res = await deletion(a.eraseToken);
    expect([res.status, res.body, await rows(a)]).toEqual([404, { code: 'ACCOUNT_GONE' }, 0]);
  });
});

it('the order: every other collection, then the account, then the Device', async () => {
  const a = await account();
  const deletes = Object.entries(mongoose.models).map(([name, model]) => [name, jest.spyOn(model, 'deleteMany')]);
  const theAccount = jest.spyOn(User, 'deleteOne');

  expect((await deletion(a.eraseToken)).status).toBe(202);

  const at = Object.fromEntries(deletes.filter(([, s]) => s.mock.calls.length).map(([name, s]) => [name, s.mock.invocationCallOrder.at(-1)]));
  const { Device: device, ...others } = at;
  expect(Object.keys(others).length).toBeGreaterThanOrEqual(22); // the rest of the cascade: the check is not vacuous
  expect(others).toHaveProperty('ConsentRecord');
  expect(Math.max(...Object.values(others))).toBeLessThan(theAccount.mock.invocationCallOrder[0]);
  expect(theAccount.mock.invocationCallOrder[0]).toBeLessThan(device);
});
