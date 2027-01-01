'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';
delete process.env.REDIS_URL;

// RA-17 (#382): DELETE /api/auth/account on real Mongo with the REAL erasure cascade: the one-time codes of the
// account's address that carry no userId (a reset code asked before any account row knew it) go with the account.
const crypto = require('crypto');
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
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const Device = require('../app/models/Device');
const EmailChange = require('../app/models/EmailChange');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const codes = require('../app/services/auth/codes');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_erase_route' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, Device, EmailChange].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
const EMAIL = 'erase-me@example.test';
const OTHER = 'keep-me@example.test';
const PW = 'violet-harbor-trains';

async function installation() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { nonce } = await devices.issueNonce();
  return {
    installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\npassword:${EMAIL}\n${nonce}`), privateKey).toString('base64'),
  };
}

describe('RA-17 · the real cascade erases the codes of the account\'s address', () => {
  it('a reset code with no userId is gone after DELETE account; another address\'s stays; so do the account\'s rows', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'en' });
    const code = box.sent.filter((m) => m.kind === 'code').pop().vars.code;
    const session = await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: PW, purpose: 'signup', installation: await installation() });
    expect(session.status).toBe(200);
    await codes.issue({ emailHash: codes.emailHash(EMAIL), purpose: 'reset' }); // no userId
    await codes.issue({ emailHash: codes.emailHash(OTHER), purpose: 'reset' });
    expect(await AuthCode.countDocuments({ emailHash: codes.emailHash(EMAIL), userId: null })).toBeGreaterThan(0);

    const res = await request(app).delete('/api/auth/account').set({ Authorization: `Bearer ${session.body.token}` }).send({});
    expect(res.status).toBe(202);

    expect(await AuthCode.countDocuments({ emailHash: codes.emailHash(EMAIL) })).toBe(0);
    expect(await AuthCode.countDocuments({ emailHash: codes.emailHash(OTHER) })).toBe(1);
    expect(await User.countDocuments({ email: EMAIL })).toBe(0);
    expect(await Identity.countDocuments({ providerUserId: EMAIL })).toBe(0);
    expect(await Device.countDocuments({})).toBe(0);
  });
});
