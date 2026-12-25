'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// RA-5, RA-6 (#382): the H-41 undo gives the owner back the address he lost, whatever happened after it.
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
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const RefreshToken = require('../app/models/RefreshToken');
const Device = require('../app/models/Device');
const EmailChange = require('../app/models/EmailChange');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const accountChanges = require('../app/services/auth/accountChanges');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_undo' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  require('../app/services/auth/loginThrottle').resetForTests();
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, RefreshToken, Device, EmailChange].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const A = 'owner@example.test';
const B = 'taker-b@example.test';
const C = 'taker-c@example.test';
const PW = 'violet-harbor-trains';
const lastCode = (purpose, to) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose && m.to === to).pop()?.vars.code;
const undoFor = (to) => box.sent.filter((m) => m.kind === 'email_changed' && m.to === to).pop()?.vars.undoToken;

async function installation(email) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { nonce } = await devices.issueNonce();
  return {
    installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\npassword:${email}\n${nonce}`), privateKey).toString('base64'),
  };
}
async function account(email) {
  await request(app).post('/api/auth/signup').send({ email, password: PW, lang: 'en' });
  const res = await request(app).post('/api/auth/verify').send({ email, code: lastCode('signup', email), password: PW, purpose: 'signup', installation: await installation(email) });
  expect(res.status).toBe(200);
  return res.body;
}
async function change(token, to) {
  expect((await request(app).post('/api/auth/email/change/request').set(bearer(token)).send({ currentPassword: PW, newEmail: to })).status).toBe(202);
  const res = await request(app).post('/api/auth/email/change/confirm').set(bearer(token)).send({ code: lastCode('email_change', to) });
  expect(res.status).toBe(200);
  return res.body;
}

describe('RA-5 · the owner\'s undo outranks every later change', () => {
  it('after the owner undoes A->B, the undo of the later B->C (mailed to B) moves nothing', async () => {
    const here = await account(A);
    const s1 = await change(here.token, B);
    const undoA = undoFor(A);
    await change(s1.token, C);
    const undoB = undoFor(B);
    expect((await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoA })).status).toBe(200);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    const replay = await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoB });
    expect(replay.status).toBe(410);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect(box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === 'reset' && m.to === B)).toHaveLength(0);
  });

  it('the attacker spending the later undo first still gives the account back to the owner, never to B', async () => {
    const here = await account(A);
    const s1 = await change(here.token, B);
    const undoA = undoFor(A);
    await change(s1.token, C);
    const undoB = undoFor(B);
    expect((await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoB })).status).toBe(200);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect((await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoA })).status).toBe(410);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect(box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === 'reset' && m.to === B)).toHaveLength(0);
  });
});

describe('RA-6 · a pending signup on the old address does not block the undo', () => {
  it('the undo restores A although someone started, and never finished, a signup for A', async () => {
    const here = await account(A);
    await change(here.token, B);
    const undoA = undoFor(A);
    expect((await request(app).post('/api/auth/signup').send({ email: A, password: 'squatter-long-secret', lang: 'en' })).status).toBe(202);
    const res = await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoA });
    expect(res.status).toBe(200);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect(await User.countDocuments({ email: A })).toBe(1);
    expect((await request(app).post('/api/auth/login').send({ email: A, password: PW })).status).toBe(200);
  });
});

describe('RA-21 · a move that meets a taken Identity leaves the account exactly as it was', () => {
  it('moveAddress answers false and neither the User nor its Identity changed', async () => {
    const here = await account(A);
    await Identity.create({ provider: 'password', providerUserId: B, userId: new mongoose.Types.ObjectId(), email: B, emailVerified: true });
    expect(await accountChanges.moveAddress(here.user.id, A, B)).toBe(false);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    const id = await Identity.findOne({ provider: 'password', userId: here.user.id }).lean();
    expect(id.providerUserId).toBe(A);
  });
});
