'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// H-30…H-37 and P-31: email and password accounts, behind EMAIL_ACCOUNTS_ENABLED (off until a mail provider
// exists, OPEN-17). Signup always answers 202 and issues no token before the code is verified; login refuses an
// unverified account only after the password checked out; a reset gives a single-use reset token that is never
// a session; a reset signs every phone out and cancels every open code. Real: MongoDB in memory, argon2, the
// auth router, the memory mail transport (never wired in production).

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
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
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_email_account' });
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
  await Promise.all([User, Identity, AuthCode, RefreshToken, Device].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

const EMAIL = 'dana@example.test';
const PW = 'violet-harbor-trains';
const lastCode = (purpose) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose).pop()?.vars.code;
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

function newPhone() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return { installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), privateKey };
}
async function installation(phone, email = EMAIL, model = 'Pixel 8') {
  const { nonce } = await devices.issueNonce();
  return { installationId: phone.installationId, publicKey: phone.publicKey, model, nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\npassword:${email}\n${nonce}`), phone.privateKey).toString('base64') };
}

async function verifiedAccount(email = EMAIL, password = PW) {
  expect((await request(app).post('/api/auth/signup').send({ email, password, lang: 'he' })).status).toBe(202);
  const res = await request(app).post('/api/auth/verify').send({ email, code: lastCode('signup'), password, purpose: 'signup', installation: await installation(newPhone(), email) });
  expect(res.status).toBe(200);
  return res.body;
}

describe('P-31 · EMAIL_ACCOUNTS_ENABLED off', () => {
  it.each([
    ['post', '/api/auth/signup', { email: EMAIL, password: PW, lang: 'he' }],
    ['post', '/api/auth/login', { email: EMAIL, password: PW }],
    ['post', '/api/auth/verify', { email: EMAIL, code: '123456', purpose: 'signup' }],
    ['post', '/api/auth/code/resend', { email: EMAIL, purpose: 'signup' }],
    ['post', '/api/auth/password/reset/request', { email: EMAIL }],
    ['post', '/api/auth/password/reset/verify', { email: EMAIL, code: '123456' }],
  ])('%s %s answers 404 NOT_FOUND and sends nothing', async (method, path, body) => {
    delete process.env.EMAIL_ACCOUNTS_ENABLED;
    const res = await request(app)[method](path).send(body);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: 'NOT_FOUND' });
    expect(box.sent).toHaveLength(0);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('H-30 · signup', () => {
  it('always 202 {}, no token, a signup code to the address, an unverified account', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email: ' Dana@Example.TEST ', password: PW, lang: 'he' });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({});
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'code', to: EMAIL, lang: 'he', vars: expect.objectContaining({ purpose: 'signup' }) })]);
    const u = await User.findOne({ email: EMAIL }).lean();
    expect(u.emailVerified).toBe(false);
    expect(await RefreshToken.countDocuments()).toBe(0);
  });

  it('an email that already has an account answers the same 202 {} and mails "already has an account" instead', async () => {
    await verifiedAccount();
    box.sent.length = 0;
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password: 'another-long-secret', lang: 'en' });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({});
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'account_exists', to: EMAIL, vars: { provider: 'password' } })]);
  });

  it('a Google account\'s email gets the "already has an account" mail naming Google', async () => {
    await User.create({ ssoProvider: 'google', ssoId: 'g-1', email: EMAIL, emailVerified: true });
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    expect(res.status).toBe(202);
    expect(box.sent).toEqual([expect.objectContaining({ kind: 'account_exists', vars: { provider: 'google' } })]);
  });

  it.each([
    ['short', 'short-pw', 'WEAK_PASSWORD'],
    ['too long', 'x'.repeat(129), 'WEAK_PASSWORD'],
    ['common', '1234567890', 'WEAK_PASSWORD'],
    ['containing the local part', 'my-dana-password', 'WEAK_PASSWORD'],
  ])('a %s password is 400 %s', async (_label, password, code) => {
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password, lang: 'he' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code });
    expect(box.sent).toHaveLength(0);
  });

  it('a malformed email is 400 INVALID_EMAIL', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email: 'not-an-email', password: PW, lang: 'he' });
    expect(res.body).toEqual({ code: 'INVALID_EMAIL' });
  });

  it('RA-16: two signups of one address at once both answer 202 {}, and one pending account exists', async () => {
    const both = await Promise.all([1, 2].map(() => request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' })));
    expect(both.map((r) => [r.status, r.body])).toEqual([[202, {}], [202, {}]]);
    expect(await User.countDocuments({ email: EMAIL })).toBe(1);
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: EMAIL })).toBe(1);
  });
});

// RA-32: the concurrent-signup test above depends on timing (the second signup may find the Identity already made).
// These pin the conflict deterministically: a User of the address that has no Identity.
describe('RA-32 · a signup that meets an orphan password User of its address', () => {
  const orphan = (extra = {}) => User.create({ ssoProvider: 'password', ssoId: EMAIL, email: EMAIL, emailVerified: false, ...extra });

  it('an orphan that is a pending signup old enough not to be a signup in flight is repaired: 202, a code, one User, one Identity', async () => {
    await orphan({ signupPendingAt: new Date(Date.now() - 10 * 60 * 1000) });
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    expect(res.status).toBe(202);
    expect(lastCode('signup')).toMatch(/^\d{6}$/);
    expect(await User.countDocuments({ email: EMAIL })).toBe(1);
    expect(await Identity.countDocuments({ provider: 'password', providerUserId: EMAIL })).toBe(1);
    const verified = await request(app).post('/api/auth/verify').send({ email: EMAIL, code: lastCode('signup'), password: PW, purpose: 'signup' });
    expect(verified.status).toBe(200);
  });

  it('a pending User made just now may be a signup in flight: nothing is deleted, the answer is 202', async () => {
    const u = await orphan({ signupPendingAt: new Date() });
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    expect(res.status).toBe(202);
    expect(await User.findById(u._id)).not.toBeNull();
  });

  it('an orphan that is not a pending signup is reported (one fixed line, no address), never deleted; the answer stays 202', async () => {
    const u = await orphan({ emailVerified: true });
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    const printed = spy.mock.calls.flat().map(String).join('\n');
    spy.mockRestore();
    expect(res.status).toBe(202);
    expect(await User.findById(u._id)).not.toBeNull();
    expect(printed).toContain('[auth] signup met an orphan password account');
    expect(printed).not.toContain(EMAIL);
  });
});

describe('H-31 · verify', () => {
  it('the right code answers a Session: a typed access token, a refresh token, an erase token for the installation', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    const phone = newPhone();
    const res = await request(app).post('/api/auth/verify').send({ email: EMAIL, code: lastCode('signup'), password: PW, purpose: 'signup', installation: await installation(phone) });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', did: phone.installationId });
    expect(res.body.refreshToken).toMatch(/^krt_/);
    expect(jwt.decode(res.body.eraseToken)).toMatchObject({ typ: 'erase', did: phone.installationId });
    expect(res.body.user).toEqual(expect.objectContaining({ email: EMAIL }));
    expect(res.headers['set-cookie']).toBeUndefined(); // BE-009: no cookie plane
    const u = await User.findOne({ email: EMAIL }).lean();
    expect(u.emailVerified).toBe(true);
    expect(u.activeDeviceId).toBe(phone.installationId);
    expect((await request(app).get('/api/auth/me').set(bearer(res.body.token))).status).toBe(200);
  });

  it('a wrong code is 400 CODE_WRONG with the tries left, and no session', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    const wrong = String((Number(lastCode('signup')) + 1) % 1000000).padStart(6, '0');
    const res = await request(app).post('/api/auth/verify').send({ email: EMAIL, code: wrong, password: PW, purpose: 'signup' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'CODE_WRONG', triesLeft: 4 });
  });

  // SEC-382-2 (H-31 amended): verify carries the password, checked against the identity before anything is marked
  // verified, so a second signup's password can never take the address. A re-signup never changes the password either.
  it('SEC-382-2: A signs up with pwA, B with pwB; verify with the code and pwB is refused with no session, with pwA it is 200, and only pwA logs in', async () => {
    const PW_A = 'first-long-secret';
    const PW_B = 'attacker-long-secret';
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW_A, lang: 'he' });
    await AuthCode.updateMany({}, { $set: { createdAt: new Date(Date.now() - 11 * 60 * 1000) } });
    box.sent.length = 0;
    expect((await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW_B, lang: 'he' })).status).toBe(202);
    expect(box.sent.map((m) => m.kind)).toEqual(['code']);
    expect(await Identity.countDocuments({ provider: 'password' })).toBe(1);
    const code = lastCode('signup');
    const asB = await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: PW_B, purpose: 'signup' });
    expect(asB.status).toBe(400);
    expect(asB.body).toEqual({ code: 'CODE_WRONG', triesLeft: 4 }); // exactly a wrong code's answer, and counted as one
    expect(asB.body.token).toBeUndefined();
    expect((await User.findOne({ email: EMAIL }).lean()).emailVerified).not.toBe(true);
    const asA = await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: PW_A, purpose: 'signup' });
    expect(asA.status).toBe(200);
    expect(asA.body.token).toEqual(expect.any(String));
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW_B })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW_A })).status).toBe(200);
  });

  it('SEC-382-2: a wrong password at verify counts against the same limits as a wrong code', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    const code = lastCode('signup');
    for (let i = 0; i < 4; i += 1) {
      expect((await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: `wrong-password-${i}`, purpose: 'signup' })).body.code).toBe('CODE_WRONG');
    }
    const fifth = await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: 'wrong-password-x', purpose: 'signup' });
    expect(fifth.body).toEqual({ code: 'CODE_LOCKED' });
    expect((await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: PW, purpose: 'signup' })).body).toEqual({ code: 'CODE_LOCKED' });
  });

  it('SEC-382-2: a verify with no password is a wrong try', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    const res = await request(app).post('/api/auth/verify').send({ email: EMAIL, code: lastCode('signup'), purpose: 'signup' });
    expect(res.body).toEqual({ code: 'CODE_WRONG', triesLeft: 4 });
  });

  it('SEC-382-2: inside the cooldown a re-signup sends nothing and changes nothing', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: 'first-long-secret', lang: 'he' });
    const before = (await Identity.findOne({ provider: 'password' }).lean()).passwordHash;
    box.sent.length = 0;
    expect((await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' })).status).toBe(202);
    expect(box.sent).toEqual([]);
    expect((await Identity.findOne({ provider: 'password' }).lean()).passwordHash).toBe(before);
  });

  it('SEC-382-1: a legacy password account (no emailVerified stored) is verified: login works, signup mails "already has an account"', async () => {
    const id = new mongoose.Types.ObjectId();
    const passwordHash = await require('../app/services/auth/emailAccounts').hashPassword(PW);
    await User.collection.insertOne({ _id: id, ssoProvider: 'password', ssoId: EMAIL, email: EMAIL });
    await Identity.collection.insertOne({ userId: id, provider: 'password', providerUserId: EMAIL, email: EMAIL, passwordHash });
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW })).status).toBe(200);
    box.sent.length = 0;
    expect((await request(app).post('/api/auth/signup').send({ email: EMAIL, password: 'other-long-secret', lang: 'he' })).status).toBe(202);
    expect(box.sent.map((m) => m.kind)).toEqual(['account_exists']);
    expect((await Identity.collection.findOne({ userId: id })).passwordHash).toBe(passwordHash);
  });
});

describe('H-33 · login', () => {
  it('an unverified account: 403 UNVERIFIED only after the password checked out, and a code is sent', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    await AuthCode.updateMany({}, { $set: { createdAt: new Date(Date.now() - 60 * 1000) } });
    box.sent.length = 0;
    const wrong = await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'not-the-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual({ code: 'INVALID_CREDENTIALS' });
    const right = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW });
    expect(right.status).toBe(403);
    expect(right.body).toEqual({ code: 'UNVERIFIED' });
    expect(box.sent.map((m) => m.kind)).toEqual(['code']);
  });

  it('an unknown email and a wrong password answer the same 401 INVALID_CREDENTIALS', async () => {
    await verifiedAccount();
    const a = await request(app).post('/api/auth/login').send({ email: 'nobody@example.test', password: PW });
    const b = await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'wrong-long-password' });
    expect([a.status, b.status]).toEqual([401, 401]);
    expect(a.body).toEqual(b.body);
  });

  it('a verified account signs in to a Session; a new installation becomes the active phone', async () => {
    const first = await verifiedAccount();
    const phone = newPhone();
    const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW, installation: await installation(phone) });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', did: phone.installationId });
    expect((await User.findOne({ email: EMAIL }).lean()).activeDeviceId).toBe(phone.installationId);
    // The phone of the first session is signed out (one active phone).
    const old = await request(app).post('/api/auth/refresh').send({ refreshToken: first.refreshToken });
    expect(old.body.code).toBe('SESSION_REVOKED');
  });

  it('an installation that does not verify is 400 BAD_REQUEST, after the password', async () => {
    await verifiedAccount();
    const inst = await installation(newPhone());
    inst.sig = Buffer.from('nope').toString('base64');
    const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW, installation: inst });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'BAD_REQUEST' });
  });
});

describe('H-32 · resend', () => {
  it('202 always; the sixth send in an hour is 429 SENDS_LIMITED and the last code still verifies', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    for (let i = 0; i < 4; i += 1) {
      await AuthCode.collection.updateMany({}, [{ $set: { createdAt: { $subtract: ['$createdAt', 31000] } } }]);
      expect((await request(app).post('/api/auth/code/resend').send({ email: EMAIL, purpose: 'signup' })).status).toBe(202);
    }
    await AuthCode.collection.updateMany({}, [{ $set: { createdAt: { $subtract: ['$createdAt', 31000] } } }]);
    const limited = await request(app).post('/api/auth/code/resend').send({ email: EMAIL, purpose: 'signup' });
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ code: 'SENDS_LIMITED', retryAfterSec: expect.any(Number) });
    const ok = await request(app).post('/api/auth/verify').send({ email: EMAIL, code: lastCode('signup'), password: PW, purpose: 'signup' });
    expect(ok.status).toBe(200);
  });

  it('an unknown email answers the same 202 and sends nothing', async () => {
    const res = await request(app).post('/api/auth/code/resend').send({ email: 'nobody@example.test', purpose: 'signup' });
    expect(res.status).toBe(202);
    expect(box.sent).toHaveLength(0);
  });
});

describe('H-35…H-37 · password reset', () => {
  it('an unknown email: 202, nothing mailed, the same code row and limits', async () => {
    const res = await request(app).post('/api/auth/password/reset/request').send({ email: 'nobody@example.test' });
    expect(res.status).toBe(202);
    expect(box.sent).toHaveLength(0);
    expect(await AuthCode.countDocuments({ purpose: 'reset' })).toBe(1);
  });

  it('a reset token is never a login token: every access route and the refresh path refuse it', async () => {
    await verifiedAccount();
    await request(app).post('/api/auth/password/reset/request').send({ email: EMAIL });
    const v = await request(app).post('/api/auth/password/reset/verify').send({ email: EMAIL, code: lastCode('reset') });
    expect(v.status).toBe(200);
    const resetToken = v.body.resetToken;
    expect(jwt.decode(resetToken)).toMatchObject({ typ: 'reset' });
    expect((await request(app).get('/api/auth/me').set(bearer(resetToken))).status).toBe(401);
    expect((await request(app).post('/api/auth/logout').set(bearer(resetToken))).status).toBe(401);
    expect((await request(app).delete('/api/auth/account').set(bearer(resetToken))).body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect((await request(app).get('/api/auth/account/export').set(bearer(resetToken))).body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect((await request(app).post('/api/auth/erase-token').set(bearer(resetToken))).body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect((await request(app).post('/api/auth/sessions/revoke-others').set(bearer(resetToken)).send({ reason: 'user' })).status).toBe(403);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: resetToken })).status).toBe(401);
  });

  it('confirm sets the new password, signs every phone out, cancels open codes, mails "password changed"; single use', async () => {
    const first = await verifiedAccount();
    await request(app).post('/api/auth/password/reset/request').send({ email: EMAIL });
    const { body: { resetToken } } = await request(app).post('/api/auth/password/reset/verify').send({ email: EMAIL, code: lastCode('reset') });
    // An open signup code of the same email, to be cancelled.
    const NEW_PW = 'quiet-meadow-lanterns';
    const phone = newPhone();
    const res = await request(app).post('/api/auth/password/reset/confirm').set(bearer(resetToken)).send({ newPassword: NEW_PW, installation: await installation(phone) });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', did: phone.installationId });
    expect(box.sent.map((m) => m.kind)).toContain('password_changed');
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: first.refreshToken })).body.code).toBe('SESSION_REVOKED');
    expect((await request(app).get('/api/auth/me').set(bearer(first.token))).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PW })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: NEW_PW })).status).toBe(200);
    expect(await AuthCode.countDocuments({ consumedAt: null, cancelledAt: null })).toBe(0);
    const again = await request(app).post('/api/auth/password/reset/confirm').set(bearer(resetToken)).send({ newPassword: 'another-long-secret' });
    expect(again.status).toBe(401);
  });

  it('confirm refuses a weak password and an access token', async () => {
    const s = await verifiedAccount();
    await request(app).post('/api/auth/password/reset/request').send({ email: EMAIL });
    const { body: { resetToken } } = await request(app).post('/api/auth/password/reset/verify').send({ email: EMAIL, code: lastCode('reset') });
    expect((await request(app).post('/api/auth/password/reset/confirm').set(bearer(resetToken)).send({ newPassword: 'short' })).body).toEqual({ code: 'WEAK_PASSWORD' });
    expect((await request(app).post('/api/auth/password/reset/confirm').set(bearer(s.token)).send({ newPassword: 'quiet-meadow-lanterns' })).status).toBe(403);
  });

  it('a reset verifies an unverified password account (the email is proven)', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: PW, lang: 'he' });
    await request(app).post('/api/auth/password/reset/request').send({ email: EMAIL });
    const { body: { resetToken } } = await request(app).post('/api/auth/password/reset/verify').send({ email: EMAIL, code: lastCode('reset') });
    const res = await request(app).post('/api/auth/password/reset/confirm').set(bearer(resetToken)).send({ newPassword: 'quiet-meadow-lanterns' });
    expect(res.status).toBe(200);
    expect((await User.findOne({ email: EMAIL }).lean()).emailVerified).toBe(true);
  });
});
