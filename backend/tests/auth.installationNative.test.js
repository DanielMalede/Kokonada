'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// H-31, H-34, H-51, H-45 and D-11, across the two sides, over one file. InstallationTest.kt checks that the phone's own class
// (mobile/KokonadaHealth/android/.../installation/Installation.kt) builds exactly the text that is filed as `text`, whose last line stands
// for the nonce, in the encodings filed here; this test puts the nonce in that text, checks the filed signature is over it, and
// takes the same signature through the server's real check, so the phone it binds gets an erase token that the erase routes
// accept. The nonce that was signed is one this server issued under the test key; the file keeps only its random id `n` and
// its time `at`, and issueNonce makes it again here, so a change of the nonce's form fails too. The signature was made once
// with a throwaway P-256 key, which is not kept.

const crypto = require('crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockStore = new Map();
const mockRedis = {
  async set(k, v, ...opts) { if (opts.includes('NX') && mockStore.has(k)) return null; mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
  async publish() { return 0; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const { at, n, purpose, account, text, ...signed } = require('./fixtures/installation-native.json');

jest.setTimeout(120000);

const now = new Date(at);
const bind = { purpose, account };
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
  user = await User.create({ ssoProvider: 'google', ssoId: account.replace('google:', ''), email: 'native@example.test' });
});

describe('the installation the native module sends', () => {
  it('is over the filed text, the one InstallationTest.kt builds', () => {
    const key = crypto.createPublicKey({ key: Buffer.from(installation.publicKey, 'base64'), format: 'der', type: 'spki' });
    const signed = Buffer.from(text.replace('<nonce>', installation.nonce), 'utf8');
    expect(crypto.verify('sha256', signed, key, Buffer.from(installation.sig, 'base64'))).toBe(true);
  });

  it('passes for no other purpose and no other account', async () => {
    for (const other of [{ purpose: 'erase_token', account }, { purpose, account: 'google:other' }]) {
      await expect(devices.verifyInstallation(user, installation, other, now)).resolves.toEqual({ ok: false });
    }
  });

  it('verifies, makes this phone the active one, and earns an erase token the server accepts', async () => {
    const verified = await devices.verifyInstallation(user, installation, bind, now);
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
    await expect(devices.verifyInstallation(user, installation, bind, now)).resolves.toMatchObject({ ok: true, known: true });
  });

  it('another nonce, key or signature does not pass', async () => {
    const flip = (s) => (s[40] === 'A' ? `${s.slice(0, 40)}B${s.slice(41)}` : `${s.slice(0, 40)}A${s.slice(41)}`);
    const { nonce } = await devices.issueNonce(now);
    for (const bad of [{ nonce }, { sig: flip(installation.sig) }, { publicKey: flip(installation.publicKey) }]) {
      mockStore.clear();
      await expect(devices.verifyInstallation(user, { ...installation, ...bad }, bind, now)).resolves.toEqual({ ok: false });
    }
  });
});
