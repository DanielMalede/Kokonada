'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-873 (SEC-BP-19): a sign-out (H-53) ends every refresh family of the phone its access token names, also when the request
// brings no refresh token, and one that is being renewed at that moment. Real: MongoDB in memory, the auth router, the devices
// and token services.

jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const express = require('express');
const request = require('supertest');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const Device = require('../app/models/Device');
const RefreshToken = require('../app/models/RefreshToken');
const User = require('../app/models/User');
const tokenService = require('../app/services/auth/tokenService');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(120000);
const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass, nonceLimiter: pass }));

let stop;
beforeAll(async () => { stop = await startMongo('kokonada_sign_out_families'); });
afterAll(async () => stop());
afterEach(() => jest.restoreAllMocks());

const A = 'phone-a';
async function account() {
  const { userId } = await makeUser();
  const at = new Date();
  await Device.create({ userId, installationId: A, publicKey: 'k', firstSeenAt: at, activeSince: at });
  await User.updateOne({ _id: userId }, { $set: { activeDeviceId: A } });
  return userId;
}
const session = (userId, did = A) => tokenService.issueSession(userId, { ep: 0, did });
const logout = (s, body = {}) => request(app).post('/api/auth/logout').set({ Authorization: `Bearer ${s.token}` }).send(body);
const refresh = (s) => request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken });

it('without a refresh token in the request, the phone\'s refresh is refused from then on', async () => {
  const userId = await account();
  const s = await session(userId);
  expect((await logout(s)).status).toBe(200);
  expect((await refresh(s)).status).toBe(401);
});

it('every family of the phone ends, whichever one was sent; another phone\'s and another account\'s stay', async () => {
  const userId = await account();
  const [first, second, elsewhere] = [await session(userId), await session(userId), await session(userId, 'phone-b')];
  const noa = await session(await account()); // the same phone, another account
  expect((await logout(second, { refreshToken: second.refreshToken })).status).toBe(200);
  expect([(await refresh(first)).status, (await refresh(second)).status]).toEqual([401, 401]);
  expect([(await refresh(elsewhere)).status, (await refresh(noa)).status]).toEqual([200, 200]);
});

it('a refresh that is under way while the phone signs out is refused, and what it stored is no way in', async () => {
  const userId = await account();
  const s = await session(userId);
  const create = RefreshToken.create.bind(RefreshToken);
  // The sign-out runs whole between the claim of the old token and the store of the new one.
  jest.spyOn(RefreshToken, 'create').mockImplementationOnce(async (doc) => {
    expect((await logout(s)).status).toBe(200);
    return create(doc);
  });
  expect((await refresh(s)).status).toBe(401);
  expect(await RefreshToken.countDocuments({ userId, status: 'active' })).toBe(0);
});

it('a session of no phone (the website) signs out as before: the family it sent, no other', async () => {
  const userId = await account();
  const [web, other, phone] = [await session(userId, null), await session(userId, null), await session(userId)];
  expect((await logout(web, { refreshToken: web.refreshToken })).status).toBe(200);
  expect([(await refresh(web)).status, (await refresh(other)).status, (await refresh(phone)).status]).toEqual([401, 200, 200]);
});
