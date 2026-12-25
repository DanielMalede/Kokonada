'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// #382 resilience round 3 and security SEC-382-15: RA-38 (an undo never goes to an address a finished undo left
// behind) and RA-39 (a Google claim that wins before verify's User write answers CODE_EXPIRED, never 500).
const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockRedis = require('./helpers/redisHashFake').createRedisFake();
const mockStore = mockRedis.store;
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => ({ byQueue: {}, inFlight: 0 }) }));
jest.mock('../app/utils/userRedisPurge', () => ({ purgeUserKeys: async () => 0 }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const RefreshToken = require('../app/models/RefreshToken');
const Device = require('../app/models/Device');
const EmailChange = require('../app/models/EmailChange');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(240000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_round3' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  mockStore.clear();
  require('../app/services/auth/loginThrottle').resetForTests();
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, RefreshToken, Device, EmailChange].map((m) => m.deleteMany({})));
});
afterEach(() => { delete process.env.EMAIL_ACCOUNTS_ENABLED; mail.resetTransportForTests(); jest.restoreAllMocks(); });

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const A = 'owner@example.test';
const B = 'taker-b@example.test';
const C = 'taker-c@example.test';
const D = 'taker-d@example.test';
const PW = 'violet-harbor-trains';
const lastCode = (purpose, to) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose && m.to === to).pop()?.vars.code;
const undoFor = (to) => box.sent.filter((m) => m.kind === 'email_changed' && m.to === to).pop()?.vars.undoToken;
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

// One phone: the same installation id and key each time, with a fresh nonce. An undo signs every phone out ("not me",
// devices.revokeOthers), so a later sign-in from this same phone is unknown again for 24 hours and its email change
// needs the step-up (RA-42).
function phone() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return { installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), privateKey };
}
async function installation(email, p = phone()) {
  const { nonce } = await devices.issueNonce();
  return {
    installationId: p.installationId, publicKey: p.publicKey,
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\npassword:${email}\n${nonce}`), p.privateKey).toString('base64'),
  };
}
async function account(email, p = phone()) {
  await request(app).post('/api/auth/signup').send({ email, password: PW, lang: 'en' });
  const res = await request(app).post('/api/auth/verify').send({ email, code: lastCode('signup', email), password: PW, purpose: 'signup', installation: await installation(email, p) });
  expect(res.status).toBe(200);
  return res.body;
}
// The email step-up a phone not yet known needs (H-43): the 6-digit code to the account's address, then its token.
async function stepUp(token) {
  expect((await request(app).post('/api/auth/step-up/code').set(bearer(token)).send({ action: 'email' })).status).toBe(202);
  const code = box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === 'step_up').pop().vars.code;
  const res = await request(app).post('/api/auth/step-up/verify').set(bearer(token)).send({ action: 'email', code });
  expect(res.status).toBe(200);
  return { 'X-Step-Up-Token': res.body.stepUpToken };
}
async function change(token, to, extra = {}) {
  expect((await request(app).post('/api/auth/email/change/request').set({ ...bearer(token), ...extra }).send({ currentPassword: PW, newEmail: to })).status).toBe(202);
  const res = await request(app).post('/api/auth/email/change/confirm').set(bearer(token)).send({ code: lastCode('email_change', to) });
  expect(res.status).toBe(200);
  return res.body;
}

describe('RA-38 · an undo never goes to an address a finished undo left behind', () => {
  it('A->B, B->C, the B->C link spent (back to A), then A->D; with A->B out of its window the A->D undo still ends at A, nothing to B', async () => {
    const mine = phone();
    const here = await account(A, mine);
    const s1 = await change(here.token, B);
    await change(s1.token, C);
    expect((await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoFor(B) })).status).toBe(200);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);

    const login = await request(app).post('/api/auth/login').send({ email: A, password: PW, installation: await installation(A, mine) });
    expect(login.status).toBe(200);
    // The undo signed every phone out ("not me"), so this sign-in is from a phone the account does not know yet.
    await change(login.body.token, D, await stepUp(login.body.token));
    const undoAD = undoFor(A); // the latest link to A: the A->D one

    // A->B leaves its window; B->C (spent, oldEmail B) is still inside it.
    const rows = await EmailChange.find({ userId: here.user.id, confirmedAt: { $ne: null } }).sort({ createdAt: 1 });
    expect(rows[0].oldEmail).toBe(A);
    expect(rows[1].oldEmail).toBe(B);
    await EmailChange.updateOne({ _id: rows[0]._id }, { $set: { undoUntil: new Date(Date.now() - 1000) } });

    const before = box.sent.length;
    const res = await request(app).post('/api/auth/email/change/undo').send({ undoToken: undoAD });
    expect(res.status).toBe(200);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect((await Identity.findOne({ provider: 'password', userId: here.user.id }).lean()).providerUserId).toBe(A);
    const after = box.sent.slice(before).filter((m) => m.kind === 'code' && m.vars.purpose === 'reset');
    expect(after.filter((m) => m.to === B || m.to === C)).toHaveLength(0);
  });
});

describe('RA-39 · the claim wins before verify writes: CODE_EXPIRED, never 500', () => {
  it('verify waits before its User write until the Google sign-in has claimed the pending signup', async () => {
    await request(app).post('/api/auth/signup').send({ email: A, password: PW, lang: 'en' });
    const code = lastCode('signup', A);
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-r39', email: A, email_verified: true, name: '' }) });
    const reached = deferred();
    const go = deferred();
    const realFOAU = User.findOneAndUpdate.bind(User);
    let armed = true;
    jest.spyOn(User, 'findOneAndUpdate').mockImplementation((...args) => {
      if (!armed) return realFOAU(...args);
      armed = false;
      reached.resolve();
      return go.promise.then(() => realFOAU(...args));
    });
    const verifyP = request(app).post('/api/auth/verify').send({ email: A, code, password: PW, purpose: 'signup' }).then((r) => r);
    await reached.promise;
    const google = await request(app).post('/api/auth/google').send({ idToken: 't' });
    go.resolve();
    const verify = await verifyP;
    jest.restoreAllMocks();
    expect(google.status).toBe(200);
    expect(verify.status).toBe(400);
    expect(verify.body.code).toBe('CODE_EXPIRED');
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: A })).toBe(0);
    expect(await User.countDocuments({ email: A })).toBe(1);
  });
});
