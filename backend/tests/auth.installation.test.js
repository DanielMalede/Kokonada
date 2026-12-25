'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// H-34 and D-11: the installation signature and the one active phone (spec r12; security F20). A sign-in carries
// an Installation: a UUID, the installation public key on first use, and a signature over a one-time server
// nonce. A new installation becomes the account's one active phone and signs every other phone out; it is known
// only after 24 full hours as the active phone, except the first phone of a new account. Real: MongoDB in
// memory, real EC P-256 keys (Android Keystore's SHA256withECDSA), the denylist over a stateful Redis fake.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockStore = new Map();
const mockRedis = {
  async set(k, v, ...opts) { if (opts.includes('NX') && mockStore.has(k)) return null; mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
  async publish() { return 0; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const P = require('../app/services/auth/params');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(120000);

let mem;
let user;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_installation' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  await User.deleteMany({});
  await Device.deleteMany({});
  user = await User.create({ ssoProvider: 'google', ssoId: `sso-${crypto.randomUUID()}`, email: 'inst@example.test' });
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

function newPhone() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return {
    installationId: crypto.randomUUID(),
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    privateKey,
  };
}
const bind = () => ({ purpose: 'sign_in', account: `google:${user.ssoId}` });
const signInText = (nonce) => `kokonada:installation:v2\nsign_in\ngoogle:${user.ssoId}\n${nonce}`;
async function installation(phone, { withKey = true, model = 'Pixel 8', now } = {}) {
  const { nonce } = await devices.issueNonce(now);
  const sig = crypto.sign('sha256', Buffer.from(signInText(nonce), 'utf8'), phone.privateKey).toString('base64');
  return { installationId: phone.installationId, ...(withKey ? { publicKey: phone.publicKey } : {}), model, nonce, sig };
}

describe('H-34 · POST /api/auth/nonce', () => {
  it('answers a nonce and its expiry, two minutes out', async () => {
    const res = await request(app).post('/api/auth/nonce').send({});
    expect(res.status).toBe(200);
    expect(typeof res.body.nonce).toBe('string');
    const ttl = Date.parse(res.body.expiresAt) - Date.now();
    expect(ttl).toBeGreaterThan((P.NONCE_TTL_S - 5) * 1000);
    expect(ttl).toBeLessThanOrEqual(P.NONCE_TTL_S * 1000);
  });
});

describe('verifyInstallation', () => {
  it('accepts a signature over a fresh server nonce by the installation key', async () => {
    const phone = newPhone();
    const out = await devices.verifyInstallation(user, await installation(phone), bind());
    expect(out).toEqual(expect.objectContaining({ ok: true, installationId: phone.installationId, publicKey: phone.publicKey, model: 'Pixel 8' }));
  });

  it('a nonce is single use', async () => {
    const phone = newPhone();
    const inst = await installation(phone);
    expect((await devices.verifyInstallation(user, inst, bind())).ok).toBe(true);
    expect((await devices.verifyInstallation(user, inst, bind())).ok).toBe(false);
  });

  it('refuses an expired nonce, a forged nonce, a signature by another key and a malformed installation', async () => {
    const phone = newPhone();
    const old = await installation(phone, { now: new Date(Date.now() - (P.NONCE_TTL_S + 1) * 1000) });
    expect((await devices.verifyInstallation(user, old, bind())).ok).toBe(false);

    const forged = await installation(phone);
    const [body] = forged.nonce.split('.');
    forged.nonce = `${body}.${crypto.randomBytes(32).toString('base64url')}`;
    forged.sig = crypto.sign('sha256', Buffer.from(signInText(forged.nonce)), phone.privateKey).toString('base64');
    expect((await devices.verifyInstallation(user, forged, bind())).ok).toBe(false);

    const other = newPhone();
    const stolen = await installation(phone);
    stolen.sig = crypto.sign('sha256', Buffer.from(signInText(stolen.nonce)), other.privateKey).toString('base64');
    expect((await devices.verifyInstallation(user, stolen, bind())).ok).toBe(false);

    expect((await devices.verifyInstallation(user, { ...(await installation(phone)), installationId: 'not-a-uuid' }, bind())).ok).toBe(false);
    expect((await devices.verifyInstallation(user, null, bind())).ok).toBe(false);
    expect((await devices.verifyInstallation(user, { ...(await installation(phone)), model: 'x'.repeat(65) }, bind())).ok).toBe(false);
  });

  it('an installation the account knows must sign with the key it registered; a different key is refused', async () => {
    const phone = newPhone();
    await devices.activate(user, await devices.verifyInstallation(user, await installation(phone), bind()));
    const withoutKey = await installation(phone, { withKey: false });
    expect((await devices.verifyInstallation(user, withoutKey, bind())).ok).toBe(true);
    const impostor = newPhone();
    const swapped = await installation({ ...impostor, installationId: phone.installationId });
    expect((await devices.verifyInstallation(user, swapped, bind())).ok).toBe(false);
  });

  it('an installation the account has never seen needs its public key', async () => {
    const phone = newPhone();
    expect((await devices.verifyInstallation(user, await installation(phone, { withKey: false }), bind())).ok).toBe(false);
  });
});

describe('one active phone', () => {
  const T0 = new Date('2026-12-17T10:00:00Z');
  const hours = (h) => new Date(T0.getTime() + h * 3600 * 1000);

  const madeAt = (when) => User.collection.updateOne({ _id: user._id }, { $set: { createdAt: when } });

  it('an account made before its first registered phone (every account today) gets no exemption: 24 h', async () => {
    await madeAt(new Date(T0.getTime() - 30 * 86400000));
    const phone = newPhone();
    const { did } = await devices.activate(user, await devices.verifyInstallation(user, await installation(phone), bind()), T0);
    expect(await devices.isKnown(user._id, did, hours(1))).toBe(false);
    expect(await devices.isKnown(user._id, did, hours(P.NEW_PHONE_KNOWN_AFTER_H))).toBe(true);
  });

  it('the first phone of a new account is active and known at once; the epoch moves so older sessions end', async () => {
    await madeAt(T0);
    const phone = newPhone();
    const { did, ep } = await devices.activate(user, await devices.verifyInstallation(user, await installation(phone), bind()), T0);
    expect(did).toBe(phone.installationId);
    const u = await User.findById(user._id).lean();
    expect(u.activeDeviceId).toBe(phone.installationId);
    expect(u.authEpoch).toBe(ep);
    expect(ep).toBe(1);
    expect(await devices.isKnown(user._id, did, T0)).toBe(true);
  });

  it('a second phone takes over: the first is revoked, the epoch moves, and the new one is known only after 24 h', async () => {
    const a = newPhone();
    const b = newPhone();
    await devices.activate(user, await devices.verifyInstallation(user, await installation(a), bind()), T0);
    const fresh = await User.findById(user._id);
    const { did, ep } = await devices.activate(fresh, await devices.verifyInstallation(fresh, await installation(b), bind()), hours(1));
    expect(did).toBe(b.installationId);
    expect(ep).toBe(2);
    const u = await User.findById(user._id).lean();
    expect(u.activeDeviceId).toBe(b.installationId);
    const rowA = await Device.findOne({ userId: user._id, installationId: a.installationId }).lean();
    expect(rowA.revokedAt).toEqual(hours(1));
    expect(rowA.purgeAt).toEqual(new Date(hours(1).getTime() + P.DEVICE_PURGE_DAYS * 86400000));
    expect(await devices.isKnown(user._id, b.installationId, hours(1 + P.NEW_PHONE_KNOWN_AFTER_H - 0.01))).toBe(false);
    expect(await devices.isKnown(user._id, b.installationId, hours(1 + P.NEW_PHONE_KNOWN_AFTER_H))).toBe(true);
    expect(await devices.isKnown(user._id, a.installationId, hours(48))).toBe(false);
  });

  it('signing in again on the active phone moves nothing', async () => {
    await madeAt(T0);
    const a = newPhone();
    await devices.activate(user, await devices.verifyInstallation(user, await installation(a), bind()), T0);
    const fresh = await User.findById(user._id);
    const again = await devices.activate(fresh, await devices.verifyInstallation(fresh, await installation(a, { withKey: false }), bind()), hours(2));
    expect(again).toEqual({ did: a.installationId, ep: 1 });
    expect(await devices.isKnown(user._id, a.installationId, hours(2))).toBe(true);
  });

  it('an old phone that comes back is a new phone again: active, but not known for 24 h', async () => {
    const a = newPhone();
    const b = newPhone();
    await devices.activate(user, await devices.verifyInstallation(user, await installation(a), bind()), T0);
    let fresh = await User.findById(user._id);
    await devices.activate(fresh, await devices.verifyInstallation(fresh, await installation(b), bind()), hours(30));
    fresh = await User.findById(user._id);
    await devices.activate(fresh, await devices.verifyInstallation(fresh, await installation(a, { withKey: false }), bind()), hours(31));
    expect(await devices.isKnown(user._id, a.installationId, hours(32))).toBe(false);
    expect((await User.findById(user._id).lean()).activeDeviceId).toBe(a.installationId);
  });
});
