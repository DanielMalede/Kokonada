'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// H-51 (security F12, F15). Google stays the testers' sign-in path and keeps working whatever EMAIL_ACCOUNTS_ENABLED
// says. It checks `email_verified`; it never makes a second account for an email that has a verified password
// account (409 EMAIL_HAS_PASSWORD_ACCOUNT); a Google sign-in with a verified email replaces an unverified password
// identity of that email (pre-account hijack); the body gains `installation`. Real: MongoDB in memory, the auth
// router; Google's verifier is the one fake, returning the payload Google would.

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
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const Device = require('../app/models/Device');
const RefreshToken = require('../app/models/RefreshToken');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_google' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  mockVerifyIdToken.mockReset();
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, Device, RefreshToken].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

const EMAIL = 'tester@example.test';
const googleSays = (payload) => mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-sub-1', email: EMAIL, email_verified: true, name: 'Tester', ...payload }) });
const google = (body = {}) => request(app).post('/api/auth/google').send({ idToken: 'id-token', platform: 'android', client: 'mobile', ...body });

async function passwordAccount({ verified }) {
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  await request(app).post('/api/auth/signup').send({ email: EMAIL, password: 'violet-harbor-trains', lang: 'he' });
  if (verified) {
    const code = box.sent.filter((m) => m.kind === 'code').pop().vars.code;
    expect((await request(app).post('/api/auth/verify').send({ email: EMAIL, code, password: 'violet-harbor-trains', purpose: 'signup' })).status).toBe(200);
  }
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
}

describe('H-51 · POST /api/auth/google', () => {
  it('the tester path works with EMAIL_ACCOUNTS_ENABLED off: a Session, a verified email, a Google identity', async () => {
    googleSays({});
    const res = await google();
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', ep: 0 });
    expect(res.body.refreshToken).toMatch(/^krt_/);
    expect(res.body.user).toEqual(expect.objectContaining({ email: EMAIL }));
    const u = await User.findOne({ ssoProvider: 'google' }).lean();
    expect(u.emailVerified).toBe(true);
    expect(await Identity.countDocuments({ provider: 'google', providerUserId: 'g-sub-1' })).toBe(1);
  });

  it('a returning Google user signs in to the same account', async () => {
    googleSays({});
    const first = await google();
    const again = await google();
    expect(again.status).toBe(200);
    expect(again.body.user.id).toBe(first.body.user.id);
    expect(await User.countDocuments()).toBe(1);
  });

  it('an email Google has not verified is refused and makes no account', async () => {
    googleSays({ email_verified: false });
    const res = await google();
    expect(res.status).toBe(401);
    expect(await User.countDocuments()).toBe(0);
  });

  it('RA-15: a returning Google user is known by the subject: a payload with no email_verified still signs in (200), and is not marked verified by it', async () => {
    googleSays({});
    const first = await google();
    expect(first.status).toBe(200);
    await User.updateOne({ ssoProvider: 'google' }, { $set: { emailVerified: false } });
    googleSays({ email_verified: undefined });
    const again = await google();
    expect(again.status).toBe(200);
    expect(again.body.user.id).toBe(first.body.user.id);
    expect((await User.findOne({ ssoProvider: 'google' }).lean()).emailVerified).toBe(false);
    // RA-31: the Identity says what the User says: a provider that did not verify the address does not verify it there.
    const identity = await Identity.findOne({ provider: 'google', providerUserId: 'g-sub-1' }).lean();
    expect(identity.emailVerified).toBe(false);
  });

  it('RA-31: a returning user whose provider now verifies the address is verified on both documents', async () => {
    googleSays({});
    await google();
    await User.updateOne({ ssoProvider: 'google' }, { $set: { emailVerified: false } });
    await Identity.updateOne({ provider: 'google' }, { $set: { emailVerified: false } });
    googleSays({});
    expect((await google()).status).toBe(200);
    expect((await User.findOne({ ssoProvider: 'google' }).lean()).emailVerified).toBe(true);
    expect((await Identity.findOne({ provider: 'google' }).lean()).emailVerified).toBe(true);
  });

  it('an email with a verified password account: 409 EMAIL_HAS_PASSWORD_ACCOUNT, no second account', async () => {
    await passwordAccount({ verified: true });
    googleSays({});
    const res = await google();
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    expect(await User.countDocuments()).toBe(1);
  });

  it('an unverified password identity of the same email is replaced (pre-account hijack, security F12)', async () => {
    await passwordAccount({ verified: false });
    const squatter = await User.findOne({ email: EMAIL }).lean();
    googleSays({});
    const res = await google();
    expect(res.status).toBe(200);
    expect(await Identity.countDocuments({ provider: 'password' })).toBe(0);
    expect(await User.findById(squatter._id)).toBeNull();
    expect(await User.countDocuments()).toBe(1);
    expect((await User.findOne({}).lean()).ssoProvider).toBe('google');
  });

  // SEC-382-1: a password account made before track 6 stored no `emailVerified` at all (the schema default fills
  // `false` only in memory). It is a real, used account: legacy and verified, never a squatter.
  // SEC-382-1 round 3: Mongoose writes a default it filled at load on the next save() (gh-2558), and legacy
  // Identities already store an explicit false (the old Identity.create). Only the new signup's positive marker,
  // `signupPendingAt` on both documents, makes an account a squatter.
  it('SEC-382-1: a legacy User saved by an unrelated path, with an Identity that stores emailVerified:false, answers 409 and both survive', async () => {
    const legacyId = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: legacyId, ssoProvider: 'password', ssoId: EMAIL, email: EMAIL, displayName: 'Old', createdAt: new Date() });
    await Identity.collection.insertOne({ userId: legacyId, provider: 'password', providerUserId: EMAIL, passwordHash: 'x', emailVerified: false, createdAt: new Date() });
    const loaded = await User.findById(legacyId);
    loaded.displayName = 'Connected Spotify';
    await loaded.save();
    googleSays({});
    const res = await google();
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    expect(await User.collection.countDocuments({ _id: legacyId })).toBe(1);
    expect(await Identity.collection.countDocuments({ userId: legacyId, provider: 'password' })).toBe(1);
  });

  it('SEC-382-1: a legacy password user can still log in after an unrelated save()', async () => {
    const legacyId = new mongoose.Types.ObjectId();
    const passwordHash = await require('../app/services/auth/emailAccounts').hashPassword('violet-harbor-trains');
    await User.collection.insertOne({ _id: legacyId, ssoProvider: 'password', ssoId: EMAIL, email: EMAIL });
    await Identity.collection.insertOne({ userId: legacyId, provider: 'password', providerUserId: EMAIL, email: EMAIL, passwordHash, emailVerified: false });
    const loaded = await User.findById(legacyId);
    loaded.displayName = 'x';
    await loaded.save();
    process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'violet-harbor-trains' })).status).toBe(200);
  });

  it('SEC-382-1: a legacy password User and Identity with no emailVerified field answer 409, and both survive', async () => {
    const legacyId = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: legacyId, ssoProvider: 'password', ssoId: EMAIL, email: EMAIL, createdAt: new Date() });
    await Identity.collection.insertOne({ userId: legacyId, provider: 'password', providerUserId: EMAIL, passwordHash: 'x', createdAt: new Date() });
    googleSays({});
    const res = await google();
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    expect(await User.collection.countDocuments({ _id: legacyId })).toBe(1);
    expect(await Identity.collection.countDocuments({ userId: legacyId, provider: 'password' })).toBe(1);
    expect(await User.countDocuments()).toBe(1);
  });

  it('SEC-382-1: a legacy password Identity with no field over a User that says false is still refused, nothing deleted', async () => {
    const id = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: id, ssoProvider: 'password', ssoId: EMAIL, email: EMAIL, emailVerified: false });
    await Identity.collection.insertOne({ userId: id, provider: 'password', providerUserId: EMAIL, passwordHash: 'x' });
    googleSays({});
    expect((await google()).status).toBe(409);
    expect(await User.collection.countDocuments({ _id: id })).toBe(1);
  });

  it('SEC-382-1: the replaced squatter account is erased with its child rows before its User is deleted', async () => {
    await passwordAccount({ verified: false });
    const squatter = await User.findOne({ email: EMAIL }).lean();
    await RefreshToken.collection.insertOne({ userId: squatter._id, tokenHash: 'h', familyId: 'f', expiresAt: new Date(Date.now() + 1e6) });
    await Device.collection.insertOne({ userId: squatter._id, installationId: 'i-1', publicKey: 'k', model: 'm' });
    googleSays({});
    expect((await google()).status).toBe(200);
    expect(await RefreshToken.countDocuments({ userId: squatter._id })).toBe(0);
    expect(await Device.countDocuments({ userId: squatter._id })).toBe(0);
    expect(await User.findById(squatter._id)).toBeNull();
  });

  it('an installation makes this phone the active one; the token names it and an erase token comes back', async () => {
    googleSays({});
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const { nonce } = await devices.issueNonce();
    const installation = {
      installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
      model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\ngoogle:g-sub-1\n${nonce}`), privateKey).toString('base64'),
    };
    const res = await google({ installation });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', did: installation.installationId });
    expect(jwt.decode(res.body.eraseToken)).toMatchObject({ typ: 'erase', did: installation.installationId });
    expect((await User.findOne({}).lean()).activeDeviceId).toBe(installation.installationId);
  });

  it('an installation that does not verify is 400 BAD_REQUEST', async () => {
    googleSays({});
    const res = await google({ installation: { installationId: crypto.randomUUID(), publicKey: 'AAAA', model: 'x', nonce: 'n.m', sig: 'AAAA' } });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'BAD_REQUEST' });
  });
});
