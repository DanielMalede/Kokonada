'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// #382 resilience round 2 (RA-27, RA-28, RA-29, RA-34). Real Mongo, real argon2, the real router; the races are made
// deterministic by hooks placed exactly where the auditor found the gap.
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
const codes = require('../app/services/auth/codes');
const accountChanges = require('../app/services/auth/accountChanges');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(240000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_t6_round2' });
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
  jest.restoreAllMocks();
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
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

async function installation() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { nonce } = await devices.issueNonce();
  return {
    installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(nonce), privateKey).toString('base64'),
  };
}
async function account(email) {
  await request(app).post('/api/auth/signup').send({ email, password: PW, lang: 'en' });
  const res = await request(app).post('/api/auth/verify').send({ email, code: lastCode('signup', email), password: PW, purpose: 'signup', installation: await installation() });
  expect(res.status).toBe(200);
  return res.body;
}
async function change(token, to) {
  expect((await request(app).post('/api/auth/email/change/request').set(bearer(token)).send({ currentPassword: PW, newEmail: to })).status).toBe(202);
  const res = await request(app).post('/api/auth/email/change/confirm').set(bearer(token)).send({ code: lastCode('email_change', to) });
  expect(res.status).toBe(200);
  return res.body;
}

describe('RA-27 · a verify that lands while a Google sign-in claims the squatter never 500s and never loses the account', () => {
  it('the Google claim runs between the verify\'s two writes: verify answers 200 or CODE_EXPIRED, never 500; one User holds the address', async () => {
    await request(app).post('/api/auth/signup').send({ email: A, password: PW, lang: 'en' });
    const code = lastCode('signup', A);
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-r27', email: A, email_verified: true, name: '' }) });

    // Hook 1: the Google request reads the pending squatter, then waits.
    const squatterRead = deferred();
    const releaseGoogle = deferred();
    let armedRead = true;
    const realFindById = User.findById.bind(User);
    jest.spyOn(User, 'findById').mockImplementation((...args) => {
      const q = realFindById(...args);
      if (!armedRead) return q;
      armedRead = false;
      const realExec = q.exec.bind(q);
      q.exec = async (...a) => { const r = await realExec(...a); squatterRead.resolve(); await releaseGoogle.promise; return r; };
      return q;
    });
    const googleResponse = request(app).post('/api/auth/google').send({ idToken: 't' }).then((r) => r);
    await squatterRead.promise;

    // Hook 2: after the verify's write to the Identity that clears its pending marker, the Google request goes on and ends.
    const realUpdateOne = Identity.updateOne.bind(Identity);
    jest.spyOn(Identity, 'updateOne').mockImplementation(async (...args) => {
      const r = await realUpdateOne(...args);
      if (args[1] && args[1].$unset && 'signupPendingAt' in args[1].$unset) { releaseGoogle.resolve(); await googleResponse; }
      return r;
    });
    const verify = await request(app).post('/api/auth/verify').send({ email: A, code, password: PW, purpose: 'signup' });
    jest.restoreAllMocks();
    const google = await googleResponse;

    expect(verify.status).not.toBe(500);
    expect(google.status).not.toBe(500);
    expect(await User.countDocuments({ email: A })).toBe(1);
    if (verify.status === 200) {
      expect(google.status).toBe(409);
      expect(await Identity.countDocuments({ provider: 'password', providerUserId: A })).toBe(1);
      expect((await request(app).post('/api/auth/login').send({ email: A, password: PW })).status).toBe(200);
    } else {
      expect(verify.body.code).toBe('CODE_EXPIRED');
      expect(google.status).toBe(200);
      expect(await Identity.countDocuments({ provider: 'password', providerUserId: A })).toBe(0);
    }
  });
});

describe('RA-28 · two undos spent at the same moment end at the owner\'s address', () => {
  it('the owner\'s A->B link and the later B->C link, both past their claim: the account ends at A, and no reset code goes to B', async () => {
    const here = await account(A);
    const s1 = await change(here.token, B);
    const undoA = undoFor(A);
    await change(s1.token, C);
    const undoB = undoFor(B);

    // Both requests claim their own row, then wait at the read of the other live links until both have got there.
    const realFind = EmailChange.find.bind(EmailChange);
    let arrived = 0;
    const both = deferred();
    jest.spyOn(EmailChange, 'find').mockImplementation((...args) => {
      const q = realFind(...args);
      arrived += 1;
      if (arrived === 2) both.resolve();
      return Promise.race([both.promise, new Promise((r) => setTimeout(r, 3000))]).then(() => q);
    });
    const [r1, r2] = await Promise.all([
      request(app).post('/api/auth/email/change/undo').send({ undoToken: undoA }),
      request(app).post('/api/auth/email/change/undo').send({ undoToken: undoB }),
    ]);
    jest.restoreAllMocks();

    expect([r1.status, r2.status].every((s) => s === 200 || s === 410)).toBe(true);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
    expect(box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === 'reset' && m.to === B)).toHaveLength(0);
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: A })).toBe(1);
  });
});

describe('RA-29 · moveAddress puts the Identity back when the User write conflicts', () => {
  it('a User write that hits a taken (provider, ssoId) after the Identity moved: false, and the Identity is where it was', async () => {
    const here = await account(A);
    // Another account holds the (password, B) key on its User but has no Identity of that address.
    await User.create({ ssoProvider: 'password', ssoId: B, email: 'someone-else@example.test', emailVerified: true });
    expect(await accountChanges.moveAddress(here.user.id, A, B)).toBe(false);
    const identity = await Identity.findOne({ provider: 'password', userId: here.user.id }).lean();
    expect(identity.providerUserId).toBe(A);
    expect(identity.email).toBe(A);
    expect((await User.findById(here.user.id).lean()).email).toBe(A);
  });
});

describe('RA-34 · the send chain holds across many rounds of simultaneous sends', () => {
  it('25 rounds of 8 simultaneous codes.issue make exactly one code each', async () => {
    const T0 = new Date('2026-12-17T10:00:00Z');
    const bad = [];
    for (let round = 0; round < 25; round += 1) {
      const eh = codes.emailHash(`storm-${round}@example.test`);
      const out = await Promise.all(Array.from({ length: 8 }, () => codes.issue({ emailHash: eh, purpose: 'reset', now: T0 })));
      const issued = out.filter((o) => o.issued).length;
      const rows = await AuthCode.countDocuments({ emailHash: eh, purpose: 'reset' });
      if (issued !== 1 || rows !== 1) bad.push({ round, issued, rows });
    }
    expect(bad).toEqual([]);
  });
});
