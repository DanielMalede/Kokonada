'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// RA-33: a client with the string and hash commands the auth services call (tests/helpers/redisHashFake.js).
const mockRedis = require('./helpers/redisHashFake').createRedisFake();
const mockStore = mockRedis.store;
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => ({ byQueue: {}, inFlight: 0 }) }));
jest.mock('../app/utils/userRedisPurge', () => ({ purgeUserKeys: async () => 0 }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));
let mockHook = null;

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const RefreshToken = require('../app/models/RefreshToken');
const mail = require('../app/services/mail');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

// The race made deterministic: the pending squatter is read (the check), and the owner's verify lands right after
// that read and before anything is erased or claimed. `User.findById(...).select(...).lean()` is that read.
const realFindById = User.findById.bind(User);
jest.spyOn(User, 'findById').mockImplementation((...args) => {
  const q = realFindById(...args);
  if (!mockHook) return q;
  const realExec = q.exec.bind(q);
  q.exec = async (...a) => {
    const result = await realExec(...a);
    const h = mockHook;
    mockHook = null;
    await h();
    return result;
  };
  return q;
});

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_squatter' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  mockHook = null;
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, RefreshToken].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
const EMAIL = 'race@example.test';
const PW = 'violet-harbor-trains';

describe('RA-9 · a verify that lands during a Google squatter replacement is never undone', () => {
  const googleSays = () => mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-race', email: EMAIL, email_verified: true, name: '' }) });

  it('the owner\'s verify lands right after the pending check: 409, the verified account keeps its Identity, and one User holds the address', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'en' });
    const code = box.sent.filter((m) => m.kind === 'code').pop().vars.code;
    mockHook = async () => {
      const v = await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: PW, purpose: 'signup' });
      expect(v.status).toBe(200);
    };
    googleSays();
    const g = await request(app).post('/api/auth/google').send({ idToken: 't' });
    expect(g.status).toBe(409);
    expect(g.body).toEqual({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: EMAIL })).toBe(1);
    expect(await User.countDocuments({ email: EMAIL })).toBe(1);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW })).status).toBe(200);
  });

  it('no race: the pending signup is claimed, erased with its codes, and the Google account takes the address', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'en' });
    googleSays();
    const g = await request(app).post('/api/auth/google').send({ idToken: 't' });
    expect(g.status).toBe(200);
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: EMAIL })).toBe(0);
    expect(await AuthCode.countDocuments({})).toBe(0);
    expect(await User.countDocuments({ email: EMAIL })).toBe(1);
    expect((await User.findOne({ email: EMAIL }).lean()).ssoProvider).toBe('google');
  });
});
