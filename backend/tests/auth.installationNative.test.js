'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// H-34, H-51, H-45 and D-11, across the two sides: a signature the phone's own Kotlin class made
// (mobile/KokonadaHealth/android/.../installation/Installation.kt, run on a JVM) goes through the server's real check, and the
// phone it binds gets an erase token that the erase routes accept. The nonce that was signed is one this server issued under the
// test key; the file keeps only its random id `n` and its time `at`, and issueNonce makes it again here, so a change of the
// nonce's form fails too. No private key is kept. InstallationTest.kt reads the same file.

const crypto = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockStore = new Map();
const mockRedis = {
  async set(k, v) { mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
  async publish() { return 0; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const { at, n, ...signed } = require('./fixtures/installation-native.json');

jest.setTimeout(120000);

const now = new Date(at);
let mem;
let user;
let installation;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_installation_native' });
  const random = jest.spyOn(crypto, 'randomBytes').mockImplementationOnce(() => Buffer.from(n, 'base64url'));
  installation = { ...signed, nonce: (await devices.issueNonce(now)).nonce };
  random.mockRestore();
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  await User.deleteMany({});
  await Device.deleteMany({});
  user = await User.create({ ssoProvider: 'google', ssoId: 'sso-native', email: 'native@example.test' });
});

describe('the installation the native module sends', () => {
  it('verifies, makes this phone the active one, and earns an erase token the server accepts', async () => {
    const verified = await devices.verifyInstallation(user, installation, now);
    expect(verified).toEqual({ ok: true, installationId: installation.installationId, publicKey: installation.publicKey, model: installation.model, known: false });
    const { did } = await devices.activate(user, verified, now);
    const { eraseToken } = await devices.mintEraseToken(user._id, did);
    const claims = jwt.decode(eraseToken);
    expect(claims).toMatchObject({ typ: 'erase', did: installation.installationId });
    await expect(devices.eraseTokenCurrent(claims)).resolves.toBe(true);
    await expect(devices.isActive(user._id, did)).resolves.toBe(true);
  });

  it('a phone the server knows may send the same public key again', async () => {
    await Device.create({ userId: user._id, installationId: installation.installationId, publicKey: installation.publicKey, model: '', firstSeenAt: now });
    await expect(devices.verifyInstallation(user, installation, now)).resolves.toMatchObject({ ok: true, known: true });
  });

  it('another nonce, key or signature does not pass', async () => {
    const flip = (s) => (s[40] === 'A' ? `${s.slice(0, 40)}B${s.slice(41)}` : `${s.slice(0, 40)}A${s.slice(41)}`);
    const { nonce } = await devices.issueNonce(now);
    for (const bad of [{ nonce }, { sig: flip(installation.sig) }, { publicKey: flip(installation.publicKey) }]) {
      mockStore.clear();
      await expect(devices.verifyInstallation(user, { ...installation, ...bad }, now)).resolves.toEqual({ ok: false });
    }
  });
});
