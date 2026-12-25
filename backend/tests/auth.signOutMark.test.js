'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-824 (OPEN-06, H-53): after a plain sign-out, the erase token this phone still holds does one thing: it withdraws the
// health consent it names (H-25). Deleting a moment or the account with it is refused until the person signs in again on the
// phone. Real: MongoDB in memory, the auth and the consent routers, the devices service, a phone that signs with its key.

jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));
const mockErase = jest.fn(async () => {});
jest.mock('../app/services/privacy/erasure', () => ({ ...jest.requireActual('../app/services/privacy/erasure'), eraseUserChildData: (...a) => mockErase(...a) }));

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../app/models/User');
const Device = require('../app/models/Device');
const ConsentRecord = require('../app/models/ConsentRecord');
const BiometricLog = require('../app/models/BiometricLog');
const devices = require('../app/services/auth/devices');
const sessions = require('../app/services/auth/sessions');
const requireToken = require('../app/middleware/requireToken');
const { createAuthRouter } = require('../app/routes/auth');
const { HEALTH_CONSENT_PURPOSE: PURPOSE } = require('../app/services/privacy/consent');
const { newPhone, signedInstallation } = require('./helpers/installationProof');

jest.setTimeout(180000);

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass, nonceLimiter: pass }));
app.use('/api/consent', require('../app/routes/consent'));
// H-08 as http.md § Tokens lets an erase token use it; the mounted route takes no erase token at all today.
app.delete('/h08/:momentId', requireToken('access', 'erase'), requireToken.eraseDeviceGate(), (req, res) => res.status(204).end());

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_sign_out_mark' });
  await ConsentRecord.init();
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  mockErase.mockClear();
  await Promise.all([User, Device, ConsentRecord, BiometricLog].map((m) => m.deleteMany({})));
});
afterEach(() => { infoSpy.mockRestore(); jest.restoreAllMocks(); });

const bearer = (t) => ({ Authorization: `Bearer ${t}` });
async function account() {
  const user = await User.create({ ssoProvider: 'google', ssoId: `g-${crypto.randomUUID()}`, email: `${crypto.randomUUID()}@example.test`, emailVerified: true });
  await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: new Date(Date.now() - 90 * 86400000) } });
  return user;
}
/** A sign-in on this phone, as the Google route makes it. The phone counts as known (24 h) unless said otherwise. */
async function signIn(user, handset, { known = true } = {}) {
  const { nonce } = await devices.issueNonce();
  const google = `google:${user.ssoId}`;
  const fresh = await User.findById(user._id);
  const { did, ep } = await devices.activate(fresh, await devices.verifyInstallation(fresh, signedInstallation(handset, { nonce, account: google }), { purpose: 'sign_in', account: google }));
  if (known) await Device.updateOne({ userId: user._id, installationId: did }, { $set: { knownAt: new Date(Date.now() - 1000) } });
  const s = await sessions.issueFor(await User.findById(user._id), { did, ep });
  return { did, token: s.token, refreshToken: s.refreshToken, eraseToken: s.eraseToken };
}
const signOut = (s) => request(app).post('/api/auth/logout').set(bearer(s.token)).send({ refreshToken: s.refreshToken });
const deleteAccount = (t) => request(app).delete('/api/auth/account').set(bearer(t)).send({ clientAt: new Date().toISOString() });
const deleteMoment = (t) => request(app).delete('/h08/m1').set(bearer(t));
const withdraw = (t, body) => request(app).post('/api/consent/withdraw').set(bearer(t)).set('Idempotency-Key', 'wd-1').send({ purpose: PURPOSE, ...body });
// The body the phone sends (mobile health/consentApi.ts grantConsent), as literals: SEC-BP-2 records nothing else.
const GRANT = { appVersion: '1.0 (1)', locale: 'he', purpose: PURPOSE, dataCategories: ['heart_rate', 'resting_heart_rate'], clientVersion: 2 };
const grant = async (s) => {
  const r = await request(app).post('/api/consent').set(bearer(s.token)).send(GRANT);
  expect(r.status).toBe(201);
  return r.body.grantId;
};
const REFUSED = [403, { code: 'NOT_ALLOWED' }];
const answer = (r) => [r.status, r.body];

it('before the sign-out the outbox may delete a moment and the account', async () => {
  const user = await account();
  const s = await signIn(user, newPhone());
  expect((await deleteMoment(s.eraseToken)).status).toBe(204);
  expect((await deleteAccount(s.eraseToken)).status).toBe(202);
});

it('after it: neither, and nothing is erased; the withdrawal it holds still goes, twice with the same answer', async () => {
  const user = await account();
  const s = await signIn(user, newPhone());
  const grantId = await grant(s);
  await BiometricLog.create({ userId: user._id, heartRate: 70, source: 'ble_strap', recordedAt: new Date() });
  expect((await signOut(s)).status).toBe(200);
  expect(answer(await deleteMoment(s.eraseToken))).toEqual(REFUSED);
  expect(answer(await deleteAccount(s.eraseToken))).toEqual(REFUSED);
  expect([mockErase.mock.calls.length, await User.countDocuments({ _id: user._id })]).toEqual([0, 1]);
  expect(await BiometricLog.countDocuments({ userId: user._id })).toBe(1);

  const first = await withdraw(s.eraseToken, { grantId });
  const again = await withdraw(s.eraseToken, { grantId });
  expect([first.status, first.body.status, again.status, again.body.status]).toEqual([200, 'withdrawn', 200, 'withdrawn']);
  expect(await ConsentRecord.countDocuments({ userId: user._id, status: 'withdrawn' })).toBe(1);
  expect(await BiometricLog.countDocuments({ userId: user._id })).toBe(0); // the withdrawal did its work, not only its answer
  expect(answer(await deleteAccount(s.eraseToken))).toEqual(REFUSED); // using it opens nothing
});

it('the outbox names the grant: an erase token with no grant, or another purpose, withdraws nothing', async () => {
  const user = await account();
  const s = await signIn(user, newPhone());
  await grant(s);
  await signOut(s);
  expect(answer(await withdraw(s.eraseToken, {}))).toEqual([400, { code: 'GRANT_ID_REQUIRED' }]);
  expect(answer(await withdraw(s.eraseToken, { purpose: 'other' }))).toEqual([403, { code: 'WRONG_TOKEN_TYPE' }]);
  expect(await ConsentRecord.countDocuments({ status: 'withdrawn' })).toBe(0);
});

it('a withdrawal that arrives after a new consent leaves the new one alone', async () => {
  const user = await account();
  const handset = newPhone();
  const s = await signIn(user, handset);
  const old = await grant(s);
  await signOut(s);
  const back = await signIn(user, handset);
  const newer = await grant(back);
  const r = await withdraw(back.eraseToken, { grantId: old });
  expect([r.status, r.body.newerGrantKept]).toEqual([200, true]);
  expect((await request(app).get('/api/consent/status').query({ purpose: PURPOSE }).set(bearer(back.token))).body.grantId).toBe(newer);
});

it('a new sign-in on the phone clears the mark; the token from before it is dead for everything', async () => {
  const user = await account();
  const handset = newPhone();
  const s = await signIn(user, handset);
  const grantId = await grant(s);
  await signOut(s);
  const back = await signIn(user, handset, { known: false }); // the 24 hours it has already are kept
  expect((await deleteAccount(s.eraseToken)).status).toBe(401);
  expect((await withdraw(s.eraseToken, { grantId })).status).toBe(401);
  expect((await deleteMoment(back.eraseToken)).status).toBe(204);
  expect((await deleteAccount(back.eraseToken)).status).toBe(202);
});

it('a sign-in that stops between clearing the mark and its new token leaves no token that deletes', async () => {
  const user = await account();
  const handset = newPhone();
  const s = await signIn(user, handset);
  await signOut(s);
  const { nonce } = await devices.issueNonce();
  const google = `google:${user.ssoId}`;
  await devices.activate(user, await devices.verifyInstallation(user, signedInstallation(handset, { nonce, account: google }), { purpose: 'sign_in', account: google }));
  expect((await deleteAccount(s.eraseToken)).status).toBe(401);
  expect(mockErase).not.toHaveBeenCalled();
});

it('another account on the same phone: each sign-out marks its own account only, and no token crosses', async () => {
  const [a, b] = [await account(), await account()];
  const handset = newPhone();
  const sa = await signIn(a, handset);
  const grantA = await grant(sa);
  await signOut(sa);
  const sb = await signIn(b, handset);
  expect((await deleteMoment(sb.eraseToken)).status).toBe(204);
  expect(answer(await deleteAccount(sa.eraseToken))).toEqual(REFUSED);
  expect(answer(await withdraw(sb.eraseToken, { grantId: grantA }))).toEqual([404, { code: 'GRANT_NOT_FOUND' }]);
  await signOut(sb);
  expect((await withdraw(sa.eraseToken, { grantId: grantA })).status).toBe(200);
  expect(await User.countDocuments({})).toBe(2);
});

it('a signed-out phone gets no fresh erase token with an access token that has not ended yet', async () => {
  const user = await account();
  const handset = newPhone();
  const s = await signIn(user, handset);
  await signOut(s); // Redis is down in this suite, so the access token itself still answers
  const { nonce } = await devices.issueNonce();
  const installation = signedInstallation(handset, { nonce, purpose: 'erase_token', account: `user:${user._id}`, withKey: false });
  const r = await request(app).post('/api/auth/erase-token').set(bearer(s.token)).send({ installation });
  expect(answer(r)).toEqual([409, { code: 'CONFLICT' }]);
});

it('a mark that cannot be written is not a sign-out that worked: 5xx, so the phone may ask again', async () => {
  const user = await account();
  const s = await signIn(user, newPhone());
  jest.spyOn(Device, 'updateOne').mockRejectedValueOnce(new Error('mongo gone'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect((await signOut(s)).status).toBeGreaterThanOrEqual(500);
  expect((await signOut(s)).status).toBe(200);
  expect(answer(await deleteAccount(s.eraseToken))).toEqual(REFUSED);
});
