'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// H-38…H-42 for email accounts (security F4, F7, F11; OPEN-20). Change password: the current password, counted
// against the login throttle; every other phone signs out. Change email: the current password and a code to the
// new address; mail 9 to the OLD address with a single-use undo valid 7 days; the undo restores the address,
// signs out everywhere and sends a reset code to the restored address. "Not me" also starts a reset.
// Real: MongoDB in memory, argon2, the auth router, the memory mail transport.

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
const tokenService = require('../app/services/auth/tokenService');
const P = require('../app/services/auth/params');
const devices = require('../app/services/auth/devices');
const { signedInstallation } = require('./helpers/installationProof');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_email_change' });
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
const OLD = 'old@example.test';
const NEW = 'new@example.test';
const PW = 'violet-harbor-trains';
const lastCode = (purpose, to) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose && (!to || m.to === to)).pop()?.vars.code;

// The account's first phone, signed up with its installation: known at once (D-11), so these flows need no step-up
// (SEC-382-4 makes a session with no phone step up while mail is deliverable; auth.sensitiveRoutes covers that).
let lastPhone = null;
async function installation(email) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { nonce } = await devices.issueNonce();
  lastPhone = { installationId: crypto.randomUUID(), privateKey };
  return {
    installationId: lastPhone.installationId, publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\npassword:${email}\n${nonce}`), privateKey).toString('base64'),
  };
}

async function account(email = OLD) {
  await request(app).post('/api/auth/signup').send({ email, password: PW, lang: 'he' });
  const res = await request(app).post('/api/auth/verify').send({ email, code: lastCode('signup', email), password: PW, purpose: 'signup', installation: await installation(email) });
  expect(res.status).toBe(200);
  return res.body;
}

describe('H-38 · change password', () => {
  it('the current password, then a new session here and every other session signed out; mail "password changed"', async () => {
    const here = await account();
    const user = await User.findOne({ email: OLD });
    const other = await tokenService.issueSession(user._id, { ep: user.authEpoch, did: null });
    const NEW_PW = 'quiet-meadow-lanterns';
    const res = await request(app).post('/api/auth/password/change').set(bearer(here.token)).send({ currentPassword: PW, newPassword: NEW_PW });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: other.refreshToken })).body.code).toBe('SESSION_REVOKED');
    expect((await request(app).get('/api/auth/me').set(bearer(res.body.token))).status).toBe(200);
    expect(box.sent.map((m) => m.kind)).toContain('password_changed');
    expect((await request(app).post('/api/auth/login').send({ email: OLD, password: NEW_PW })).status).toBe(200);
  });

  it('a wrong current password is 401 WRONG_PASSWORD and counts against the login throttle', async () => {
    const here = await account();
    const throttle = require('../app/services/auth/loginThrottle');
    for (let i = 0; i < throttle.FREE_PER_PAIR + 1; i += 1) {
      const res = await request(app).post('/api/auth/password/change').set(bearer(here.token)).send({ currentPassword: 'not-the-password', newPassword: 'quiet-meadow-lanterns' });
      expect(res.body).toEqual({ code: 'WRONG_PASSWORD' });
    }
    const limited = await request(app).post('/api/auth/password/change').set(bearer(here.token)).send({ currentPassword: PW, newPassword: 'quiet-meadow-lanterns' });
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMITED');
  });

  it('a Google account has no password to change: 409 GOOGLE_ACCOUNT', async () => {
    const u = await User.create({ ssoProvider: 'google', ssoId: 'g-1', email: 'g@example.test', emailVerified: true });
    const s = await tokenService.issueSession(u._id, { ep: 0, did: null });
    const res = await request(app).post('/api/auth/password/change').set(bearer(s.token)).send({ currentPassword: PW, newPassword: 'quiet-meadow-lanterns' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'GOOGLE_ACCOUNT' });
  });
});

// BE-856 (W-3): the same order as H-42 (auth.revokeOthers.test.js has it with real sockets).
describe('H-38 and H-40 answer the phone that asked before any socket is told', () => {
  const channel = require('../app/services/auth/authChannel');
  const sessions = require('../app/services/auth/sessions');
  const epochs = require('../app/services/auth/epoch');
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['H-38', 'password_reset', async (here) => ['/api/auth/password/change', { currentPassword: PW, newPassword: 'quiet-meadow-lanterns' }, here]],
    ['H-40', 'email_changed', async (here) => {
      await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: PW, newEmail: NEW });
      return ['/api/auth/email/change/confirm', { code: lastCode('email_change', NEW) }, here];
    }],
  ])('%s', async (_name, reason, ask) => {
    const [path, body, here] = await ask(await account());
    const user = await User.findOne({});
    const other = await tokenService.issueSession(user._id, { ep: user.authEpoch, did: null });
    const did = lastPhone.installationId;
    const order = [];
    const real = sessions.issueFor;
    jest.spyOn(channel, 'publish').mockImplementation(async (m) => { order.push(['told', m]); });
    jest.spyOn(sessions, 'issueFor').mockImplementation(async (...args) => {
      // A refresh with the old pair, between the revoke and the answer.
      order.push(['refresh', (await request(app).post('/api/auth/refresh').send({ refreshToken: here.refreshToken })).body.code]);
      const s = await real(...args);
      order.push(['session']);
      return s;
    });
    const res = await request(app).post(path).set(bearer(here.token)).send(body);
    expect(res.status).toBe(200);
    for (let i = 0; i < 100 && order.length < 3; i += 1) await new Promise((r) => setTimeout(r, 10));
    const ep = epochs.userEpoch(await User.findOne({}));
    expect(order).toEqual([
      ['refresh', 'SESSION_REVOKED'], ['session'],
      ['told', { userId: user._id, ep, reason, keepDid: did, keepJti: expect.any(String) }],
    ]);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: other.refreshToken })).body.code).toBe('SESSION_REVOKED');
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: res.body.refreshToken })).status).toBe(200);
  });
});

describe('H-39…H-41 · change email with a 7-day undo', () => {
  async function changed() {
    const here = await account();
    const req1 = await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: PW, newEmail: NEW });
    expect(req1.status).toBe(202);
    const code = lastCode('email_change', NEW);
    expect(code).toMatch(/^\d{6}$/);
    const res = await request(app).post('/api/auth/email/change/confirm').set(bearer(here.token)).send({ code });
    expect(res.status).toBe(200);
    return { here, res };
  }

  it('the code to the new address moves the account; mail 9 goes to the OLD address with an undo; others sign out', async () => {
    const { here, res } = await changed();
    expect(res.body.user.email).toBe(NEW);
    const u = await User.findOne({ email: NEW }).lean();
    expect(u).not.toBeNull();
    expect(await User.findOne({ email: OLD })).toBeNull();
    expect((await request(app).post('/api/auth/login').send({ email: NEW, password: PW })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: OLD, password: PW })).status).toBe(401);
    const notice = box.sent.find((m) => m.kind === 'email_changed');
    expect(notice).toEqual(expect.objectContaining({ to: OLD, vars: expect.objectContaining({ undoToken: expect.stringMatching(/^keu_/), at: expect.any(String) }) }));
    expect(Date.parse(notice.vars.undoUntil) - Date.now()).toBeGreaterThan((P.EMAIL_UNDO_DAYS - 1) * 86400000);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: here.refreshToken })).body.code).toBe('SESSION_REVOKED');
    // Stored hashed and encrypted: neither address nor the undo token in the clear.
    const raw = JSON.stringify(await EmailChange.collection.findOne({}));
    for (const clear of [OLD, NEW, notice.vars.undoToken]) expect(raw).not.toContain(clear);
  });

  it('the undo restores the old address, signs out everywhere and sends a reset code there; single use', async () => {
    const { res } = await changed();
    const undoToken = box.sent.find((m) => m.kind === 'email_changed').vars.undoToken;
    box.sent.length = 0;
    const undo = await request(app).post('/api/auth/email/change/undo').send({ undoToken });
    expect(undo.status).toBe(200);
    expect(undo.body).toEqual({ restored: true });
    expect(await User.findOne({ email: OLD })).not.toBeNull();
    expect((await request(app).get('/api/auth/me').set(bearer(res.body.token))).status).toBe(401);
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'code', to: OLD, vars: expect.objectContaining({ purpose: 'reset' }) })]);
    expect((await request(app).post('/api/auth/login').send({ email: OLD, password: PW })).status).toBe(200);
    const again = await request(app).post('/api/auth/email/change/undo').send({ undoToken });
    expect(again.status).toBe(410);
    expect(again.body).toEqual({ code: 'UNDO_EXPIRED' });
  });

  it('after 7 days the undo is 410 UNDO_EXPIRED', async () => {
    await changed();
    const undoToken = box.sent.find((m) => m.kind === 'email_changed').vars.undoToken;
    await EmailChange.updateMany({}, { $set: { undoUntil: new Date(Date.now() - 1000) } });
    const res = await request(app).post('/api/auth/email/change/undo').send({ undoToken });
    expect(res.status).toBe(410);
  });

  it('a wrong current password is 401 WRONG_PASSWORD and no code is sent', async () => {
    const here = await account();
    box.sent.length = 0;
    const res = await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: 'not-the-password', newEmail: NEW });
    expect(res.body).toEqual({ code: 'WRONG_PASSWORD' });
    expect(box.sent).toHaveLength(0);
  });

  it('a Google account\'s email comes from Google: 409 GOOGLE_ACCOUNT', async () => {
    const u = await User.create({ ssoProvider: 'google', ssoId: 'g-2', email: 'g2@example.test', emailVerified: true });
    const s = await tokenService.issueSession(u._id, { ep: 0, did: null });
    const res = await request(app).post('/api/auth/email/change/request').set(bearer(s.token)).send({ currentPassword: PW, newEmail: NEW });
    expect(res.body).toEqual({ code: 'GOOGLE_ACCOUNT' });
  });

  it('a new address that already has an account: the same 202, no code, an "already has an account" mail to it', async () => {
    await account(NEW);
    const here = await account(OLD);
    box.sent.length = 0;
    const res = await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: PW, newEmail: NEW });
    expect(res.status).toBe(202);
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'account_exists', to: NEW })]);
  });

  // RA-11: the "already has an account" mail goes to a stranger's mailbox, so it is counted through the same P-25
  // limits as the code a free address gets: the 30 s cooldown and the five sends an hour. Both answers stay alike.
  it('RA-11: six rapid requests to a taken address send one mail (the cooldown), all answered 202', async () => {
    await account(NEW);
    const here = await account(OLD);
    box.sent.length = 0;
    for (let i = 0; i < 6; i += 1) {
      const res = await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: PW, newEmail: NEW });
      expect(res.status).toBe(202);
    }
    expect(box.sent.filter((m) => m.kind === 'account_exists')).toHaveLength(1);
  });

  it('RA-11: with five sends in the last hour already, a taken address gets no mail and the answer is 429 SENDS_LIMITED, as for a free one', async () => {
    await account(NEW);
    const here = await account(OLD);
    box.sent.length = 0;
    const codes = require('../app/services/auth/codes');
    const now = Date.now();
    for (let i = 0; i < 5; i += 1) {
      await codes.issue({ emailHash: codes.emailHash(NEW), purpose: 'email_change', now: new Date(now - (50 - i * 5) * 60 * 1000 + 1000) });
    }
    const res = await request(app).post('/api/auth/email/change/request').set(bearer(here.token)).send({ currentPassword: PW, newEmail: NEW });
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('SENDS_LIMITED');
    expect(box.sent).toHaveLength(0);
  });
});

describe('H-42 · not me, on an email account', () => {
  it('also starts a reset: a reset code to the account email', async () => {
    const here = await account();
    box.sent.length = 0;
    const res = await request(app).post('/api/auth/sessions/revoke-others').set(bearer(here.token)).send({
      reason: 'not_me',
      installation: signedInstallation(lastPhone, { nonce: (await devices.issueNonce()).nonce, purpose: 'sign_out_others', account: `user:${here.user.id}`, withKey: false }),
    });
    expect(res.status).toBe(200);
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'code', to: OLD, vars: expect.objectContaining({ purpose: 'reset' }) })]);
  });
});
