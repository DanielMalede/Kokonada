'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// BE-850 (prototype L609): the phone that held the account before this one, in the sign-in's answer and on GET /me. Real:
// MongoDB in memory, EC P-256 keys, the auth router.

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockRedis = require('./helpers/redisHashFake').createRedisFake();
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const { createAuthRouter } = require('../app/routes/auth');
const { newPhone, signedInstallation } = require('./helpers/installationProof');

jest.setTimeout(120000);
const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass, nonceLimiter: pass }));
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_previous_phone' });
  await Promise.all([User.init(), Device.init()]);
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  mockRedis.store.clear();
  for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({});
});
afterEach(() => jest.restoreAllMocks());

async function signIn(who, phone, model) {
  mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: who, email: `${who}@example.test`, email_verified: true, name: who }) });
  const installation = phone && { ...signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, account: `google:${who}` }), model };
  const res = await request(app).post('/api/auth/google').send({ idToken: 't', ...(installation ? { installation } : {}) });
  expect(res.status).toBe(200);
  return res.body;
}
const me = async (s) => (await request(app).get('/api/auth/me').set(bearer(s.token))).body;
const rowOf = (phone) => Device.findOne({ installationId: phone.installationId }).lean();

it('the first phone of an account has none before it', async () => {
  const s = await signIn('dana', newPhone(), 'Pixel 6');
  expect([s.user.previousPhone, (await me(s)).previousPhone]).toEqual([null, null]);
});

it('after a switch: the last phone alone, its model, platform, time and how; no id in it', async () => {
  const [a, b, c] = [newPhone(), newPhone(), newPhone()];
  await signIn('dana', a, 'Pixel 6');
  await signIn('dana', b, 'Pixel 7');
  const s = await signIn('dana', c, 'Pixel 8');
  const want = { model: 'Pixel 7', platform: 'android', signedOutAt: (await rowOf(b)).revokedAt.toISOString(), how: 'replaced' };
  expect(s.user.previousPhone).toEqual(want);
  const mine = await me(s);
  expect(mine.previousPhone).toEqual(want);
  const said = JSON.stringify([s.user, mine]);
  for (const phone of [a, b, c]) expect(said).not.toContain(phone.installationId);
});

it('two accounts on one phone: each is told of its own earlier phone, never the other\'s', async () => {
  const shared = newPhone();
  await signIn('dana', newPhone(), 'Pixel 6');
  const dana = await signIn('dana', shared, 'Pixel 8');
  const noa = await signIn('noa', shared, 'Pixel 8');
  expect(noa.user.previousPhone).toBeNull();
  expect((await me(noa)).previousPhone).toBeNull();
  expect((await me(dana)).previousPhone.model).toBe('Pixel 6');
  await signIn('noa', newPhone(), 'Galaxy S24');
  const back = await signIn('noa', shared, 'Pixel 8');
  expect(back.user.previousPhone.model).toBe('Galaxy S24');
  expect((await me(dana)).previousPhone.model).toBe('Pixel 6');
});

it('a phone that is not the account\'s active one is told nothing: the one replaced, and the active one once signed out', async () => {
  const [a, b, c] = [newPhone(), newPhone(), newPhone()];
  await signIn('dana', a, 'Pixel 6');
  await signIn('dana', b, 'Pixel 7');
  const s = await signIn('dana', c, 'Pixel 8');
  const { _id } = await User.findOne({});
  expect((await devices.previousPhone(_id, c.installationId)).model).toBe('Pixel 7'); // there is a phone to tell of
  expect(await devices.previousPhone(_id, b.installationId)).toBeNull();
  expect((await request(app).post('/api/auth/logout').set(bearer(s.token)).send({})).status).toBe(200);
  expect(await devices.previousPhone(_id, c.installationId)).toBeNull();
});

it('a session of no phone is told nothing', async () => {
  await signIn('dana', newPhone(), 'Pixel 6');
  await signIn('dana', newPhone(), 'Pixel 7');
  const s = await signIn('dana', null);
  expect([s.user.previousPhone, (await me(s)).previousPhone]).toEqual([null, null]);
});

it('only while the row is kept: one past its purge time is not told, even before the index removes it', async () => {
  const [a, b] = [newPhone(), newPhone()];
  await signIn('dana', a, 'Pixel 6');
  const s = await signIn('dana', b, 'Pixel 7');
  await Device.updateOne({ installationId: a.installationId }, { $set: { purgeAt: new Date(Date.now() - 1) } });
  expect((await me(s)).previousPhone).toBeNull();
});

it('one the person had signed out themselves keeps its own time and is not said to be signed out by this phone', async () => {
  const a = newPhone();
  const first = await signIn('dana', a, 'Pixel 6');
  expect((await request(app).post('/api/auth/logout').set(bearer(first.token)).send({})).status).toBe(200);
  const at = (await rowOf(a)).signedOutAt.toISOString();
  const s = await signIn('dana', newPhone(), 'Pixel 7');
  expect(s.user.previousPhone).toEqual({ model: 'Pixel 6', platform: 'android', signedOutAt: at, how: 'signed_out' });
});

it('"sign out other phones" afterwards does not change what is said; a sign-out by an address undo is not "replaced"', async () => {
  const [a, b] = [newPhone(), newPhone()];
  await signIn('dana', a, 'Pixel 6');
  const s = await signIn('dana', b, 'Pixel 7');
  const user = await User.findOne({});
  await devices.revokeOthers(user._id, b.installationId); // H-42
  expect((await me(s)).previousPhone.how).toBe('replaced');
  await Device.updateOne({ installationId: a.installationId }, { $set: { revokedAt: new Date(Date.now() - 60000), revokedWhy: 'signed_out' } });
  expect((await me(s)).previousPhone.how).toBe('signed_out');
});

it('a phone that gave no model is not told, nor an older one in its place; a read that fails fails neither answer', async () => {
  await signIn('dana', newPhone(), 'Pixel 5');
  await signIn('dana', newPhone(), '');
  const s = await signIn('dana', newPhone(), 'Pixel 7');
  expect(s.user.previousPhone).toBeNull();
  jest.spyOn(devices, 'previousPhone').mockRejectedValue(new Error('down'));
  expect(await me(s)).toMatchObject({ email: 'dana@example.test', previousPhone: null });
});
