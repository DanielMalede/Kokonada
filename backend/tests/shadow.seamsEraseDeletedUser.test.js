'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-483: an erase token whose account is gone was 401, which the phone's outbox reads as "sign in again": a deletion whose answer was
// lost, and the queued items of a deleted account, never ended. It now learns that the account is gone, 404 ACCOUNT_GONE, and
// nobody without a token of ours does. The real routes, erasure and token checks, on real MongoDB.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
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
const devices = require('../app/services/auth/devices');
const { signTyped } = require('../app/services/auth/typedTokens');
const { revoke } = require('../app/utils/tokenDenylist');
const { HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_erase_deleted_user' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockRedis.store.clear();
  await Promise.all([User.deleteMany({}), Device.deleteMany({})]);
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
app.use('/api/consent', require('../app/routes/consent'));
app.use((err, req, res, next) => { void next; res.status(500).json({ error: 'server' }); });

const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const deletion = (t) => request(app).delete('/api/auth/account').set(bearer(t)).send({ clientAt: new Date().toISOString() });
const withdrawal = (t) => request(app).post('/api/consent/withdraw').set(bearer(t))
  .send({ purpose: HEALTH_CONSENT_PURPOSE, grantId: String(new mongoose.Types.ObjectId()), clientAt: new Date().toISOString() });
const GONE = [404, { code: 'ACCOUNT_GONE' }];
const REFUSED = [401, { code: 'UNAUTHENTICATED' }];
const told = (r) => [r.status, r.body];

// An account with its active phone, known for longer than a day, and that phone's erase token.
async function account() {
  const did = crypto.randomUUID();
  const user = await User.create({ ssoProvider: 'google', ssoId: crypto.randomUUID(), email: `${did}@example.test`, activeDeviceId: did });
  const past = new Date(Date.now() - 3 * 86400000);
  await Device.create({ userId: user._id, installationId: did, publicKey: 'k', model: 'Pixel 8', platform: 'android', firstSeenAt: past, activeSince: past, knownAt: past });
  return { user, did, eraseToken: (await devices.mintEraseToken(user._id, did)).eraseToken };
}

it('a deletion whose answer was lost: the retry with the same token is told the account is gone', async () => {
  const a = await account();
  expect((await deletion(a.eraseToken)).status).toBe(202);
  expect(await User.countDocuments({})).toBe(0);
  expect(told(await deletion(a.eraseToken))).toEqual(GONE); // the deletion revoked this very token
});

it('what still waits of an account another way deleted is told the same: a withdrawal and a deletion', async () => {
  const a = await account();
  await User.deleteOne({ _id: a.user._id });
  await Device.deleteMany({});
  expect(told(await withdrawal(a.eraseToken))).toEqual(GONE);
  expect(told(await deletion(a.eraseToken))).toEqual(GONE);
});

it('a stranger learns nothing: a forged, expired or other token of a missing account is refused as ever', async () => {
  const id = String(new mongoose.Types.ObjectId());
  const claims = { userId: id, did: 'd', typ: 'erase', jti: 'j' };
  const forged = jwt.sign(claims, 'not-our-secret', { expiresIn: 60 });
  const unsigned = jwt.sign(claims, '', { algorithm: 'none' });
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() - 3_600_000);
  const expired = signTyped('erase', { userId: id, did: 'd' }, 60);
  clock.mockRestore();
  const access = signTyped('access', { userId: id }, 60);
  for (const t of [forged, unsigned, expired, access]) {
    expect(told(await deletion(t))).toEqual(REFUSED);
    expect((await withdrawal(t)).status).toBe(401);
  }
});

it('while the account exists nothing changed: a revoked, a replaced and a soft-deleted account\'s token are 401', async () => {
  const a = await account();
  await revoke(jwt.decode(a.eraseToken).jti, 300);
  expect(told(await deletion(a.eraseToken))).toEqual(REFUSED);
  const b = await account();
  await devices.mintEraseToken(b.user._id, b.did); // a newer one replaces it
  expect(told(await deletion(b.eraseToken))).toEqual(REFUSED);
  const c = await account();
  await User.updateOne({ _id: c.user._id }, { $set: { deletedAt: new Date() } }); // its data is still there: not gone
  expect(told(await deletion(c.eraseToken))).toEqual(REFUSED);
  expect(await User.countDocuments({})).toBe(3);
});
