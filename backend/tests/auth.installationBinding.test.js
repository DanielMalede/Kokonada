'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.EMAIL_ACCOUNTS_ENABLED = 'true';

// What an installation's signature proves and what a sign-in without it may do (http.md H-31, H-34, H-37, H-45; security
// review of 2026-12: SEC-BP-4, 5, 10, 11 and RA-307). Real: MongoDB in memory, EC P-256 keys, the routes; the nonces are spent
// in a stateful Redis fake that honours NX and waits a turn of the event loop between commands, as a socket does.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockRedis = require('./helpers/redisHashFake').createRedisFake({ yieldBetweenCalls: true });
const mockLink = { client: mockRedis };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockLink.client, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const epoch = require('../app/services/auth/epoch');
const mail = require('../app/services/mail');
const { createAuthRouter } = require('../app/routes/auth');
const { newPhone, signedInstallation, signText } = require('./helpers/installationProof');

jest.setTimeout(120000);

const SUB = 'google-sub-1';
const SIGN_IN = { purpose: 'sign_in', account: `google:${SUB}` };
const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass, nonceLimiter: pass }));
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const nonceOf = async () => (await request(app).post('/api/auth/nonce').send({})).body.nonce;
const proof = async (phone, over = {}) => signedInstallation(phone, { nonce: await nonceOf(), account: SIGN_IN.account, ...over });
const google = (installation) => request(app).post('/api/auth/google').send({ idToken: 't', ...(installation ? { installation } : {}) });

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_binding' });
  await Promise.all([User.init(), Device.init()]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockLink.client = mockRedis;
  mockRedis.store.clear();
  mockRedis.outage.set = false;
  mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: SUB, email: 'phone@example.test', email_verified: true, name: 'P' }) });
  for (const c of Object.values(mongoose.connection.collections)) await c.deleteMany({});
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
});
afterEach(() => mail.resetTransportForTests());

const rowOf = (phone) => Device.findOne({ installationId: phone.installationId }).lean();
const jtiOf = async (phone) => (await rowOf(phone)).eraseJti;

describe('SEC-BP-4 · an erase token is minted only for the phone that signs for it', () => {
  async function signedIn() {
    const phone = newPhone();
    const { body } = await google(await proof(phone));
    return { phone, body, account: `user:${body.user.id}` };
  }
  const mint = (token, body) => request(app).post('/api/auth/erase-token').set(bearer(token)).send(body);

  it('an access token alone is refused, and the phone\'s own erase token stays the current one', async () => {
    const { phone, body } = await signedIn();
    const before = await jtiOf(phone);
    const res = await mint(body.token, {});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'BAD_REQUEST' });
    expect(await jtiOf(phone)).toBe(before);
    expect(jwt.decode(body.eraseToken).jti).toBe(before);
  });

  it('a fresh signature of this phone, for this purpose and account, mints one', async () => {
    const { phone, body, account } = await signedIn();
    const res = await mint(body.token, { installation: await proof(phone, { purpose: 'erase_token', account }) });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.eraseToken)).toMatchObject({ typ: 'erase', did: phone.installationId, jti: await jtiOf(phone) });
  });

  it('a signature made for a sign-in, for another account, by another key, or used before, mints nothing', async () => {
    const { phone, body, account } = await signedIn();
    const good = await proof(phone, { purpose: 'erase_token', account });
    expect((await mint(body.token, { installation: good })).status).toBe(200);
    const before = await jtiOf(phone);
    const stranger = newPhone();
    const bad = [
      good,
      await proof(phone, { purpose: 'sign_in', account }),
      await proof(phone),
      await proof(phone, { purpose: 'erase_token', account: `user:${'0'.repeat(24)}` }),
      await proof(stranger, { purpose: 'erase_token', account }),
      await proof({ ...stranger, installationId: phone.installationId }, { purpose: 'erase_token', account }),
      await proof({ ...stranger, installationId: phone.installationId }, { purpose: 'erase_token', account, withKey: false }),
    ];
    for (const installation of bad) expect((await mint(body.token, { installation })).status).toBe(400);
    expect(await jtiOf(phone)).toBe(before);
  });

  it('"sign out other phones" (H-42) mints none, and the phone\'s own still holds', async () => {
    const { phone, body, account } = await signedIn();
    const installation = await proof(phone, { purpose: 'sign_out_others', account });
    const res = await request(app).post('/api/auth/sessions/revoke-others').set(bearer(body.token)).send({ reason: 'user', installation });
    expect(res.status).toBe(200);
    expect(res.body.eraseToken).toBeNull();
    expect(await devices.eraseTokenCurrent(jwt.decode(body.eraseToken))).toBe(true);
    expect(await jtiOf(phone)).toBe(jwt.decode(body.eraseToken).jti);
  });
});

describe('BE-792 · "sign out other phones" gives a new session only to the phone that signs for it', () => {
  const RefreshToken = require('../app/models/RefreshToken');
  const others = (token, body) => request(app).post('/api/auth/sessions/revoke-others').set(bearer(token)).send(body);
  const state = async () => ({
    epoch: (await User.findOne({}).lean()).authEpoch,
    families: await RefreshToken.countDocuments({ status: 'active' }),
    active: (await User.findOne({}).lean()).activeDeviceId,
  });
  async function signedIn() {
    const phone = newPhone();
    const { body } = await google(await proof(phone));
    return { phone, body, sign: (over) => proof(phone, { purpose: 'sign_out_others', account: `user:${body.user.id}`, ...over }) };
  }

  it('an access token alone is refused: no session, no mail, nobody is signed out', async () => {
    const { body } = await signedIn();
    const before = await state();
    box.sent.length = 0;
    for (const reason of ['user', 'not_me']) {
      const res = await others(body.token, { reason });
      expect([res.status, res.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
    }
    expect(await state()).toEqual(before);
    expect(box.sent).toEqual([]);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: body.refreshToken })).status).toBe(200);
  });

  it('this phone\'s fresh signature: the others are signed out and this phone goes on with a new pair', async () => {
    const { phone, body, sign } = await signedIn();
    const res = await others(body.token, { reason: 'user', installation: await sign() });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ did: phone.installationId, ep: (await state()).epoch });
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: res.body.refreshToken })).status).toBe(200);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: body.refreshToken })).body.code).toBe('SESSION_REVOKED');
  });

  it('a signature for an erase token or a sign-in, for another account, by another key, or used before, does nothing', async () => {
    const { phone, body, sign } = await signedIn();
    const stranger = newPhone();
    const account = `user:${body.user.id}`;
    const spent = await sign();
    const spender = await others(body.token, { reason: 'user', installation: spent });
    expect(spender.status).toBe(200);
    const before = await state();
    const bad = [
      spent, await sign({ purpose: 'erase_token' }), await sign({ purpose: 'sign_in' }), await sign({ account: SIGN_IN.account }),
      await proof(stranger, { purpose: 'sign_out_others', account }),
      await proof({ ...stranger, installationId: phone.installationId }, { purpose: 'sign_out_others', account, withKey: false }),
    ];
    for (const installation of bad) expect((await others(spender.body.token, { reason: 'user', installation })).status).toBe(400);
    expect(await state()).toEqual(before);
  });

  it('and a signature for it mints no erase token (H-45)', async () => {
    const { phone, body, sign } = await signedIn();
    const before = await jtiOf(phone);
    expect((await request(app).post('/api/auth/erase-token').set(bearer(body.token)).send({ installation: await sign() })).status).toBe(400);
    expect(await jtiOf(phone)).toBe(before);
  });

  it('a session bound to no phone is 409 CONFLICT, whatever it sends, and the active phone stays signed in', async () => {
    const { body, sign } = await signedIn();
    const none = (await google()).body;
    const before = await state();
    for (const more of [{}, { installation: await sign() }]) {
      const res = await others(none.token, { reason: 'user', ...more });
      expect([res.status, res.body]).toEqual([409, { code: 'CONFLICT' }]);
    }
    expect(await state()).toEqual(before);
    expect((await request(app).get('/api/auth/me').set(bearer(body.token))).status).toBe(200);
  });

  it('a phone that is no longer the active one is 409 and signs nobody out', async () => {
    const { phone, body, sign } = await signedIn();
    await Device.updateOne({ installationId: phone.installationId }, { $set: { revokedAt: new Date(), revokedWhy: 'replaced' } });
    const before = await state();
    expect((await others(body.token, { reason: 'user', installation: await sign() })).status).toBe(409);
    expect(await state()).toEqual(before);
  });
});

describe('SEC-BP-5 · a sign-in with no installation', () => {
  it('on an account with an active phone: a session bound to no phone, no erase token, the phone keeps its place, and the account is told', async () => {
    const phone = newPhone();
    await google(await proof(phone));
    box.sent.length = 0;
    const res = await google();
    expect(res.status).toBe(200);
    expect(res.body.eraseToken).toBeNull();
    expect(jwt.decode(res.body.token).did ?? null).toBeNull();
    expect((await User.findOne({}).lean()).activeDeviceId).toBe(phone.installationId);
    expect(box.sent).toEqual([{ kind: 'sign_in_without_phone', to: 'phone@example.test', lang: 'he', vars: { at: expect.any(String) } }]);
  });

  it('on an account that never had a phone (every older app): as before, and no mail', async () => {
    expect((await google()).status).toBe(200);
    expect((await google()).status).toBe(200);
    expect(box.sent).toEqual([]);
  });

  it('a mail that fails does not stop the sign-in', async () => {
    await google(await proof(newPhone()));
    mail.setTransportForTests({ deliverable: true, deliver: async () => { throw new Error('down'); } });
    expect((await google()).status).toBe(200);
  });
});

describe('SEC-BP-10 · a password reset with an installation that does not verify', () => {
  const EMAIL = 'reset@example.test';
  const OLD_PW = 'violet-harbor-trains';
  const NEW_PW = 'quiet-meadow-lanterns';
  const account = `password:${EMAIL}`;
  const code = (purpose) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose).pop().vars.code;
  const login = (password) => request(app).post('/api/auth/login').send({ email: EMAIL, password });

  it('is 400 and changes nothing: the old password holds, and the same reset token works with a good signature', async () => {
    await request(app).post('/api/auth/signup').send({ email: EMAIL, password: OLD_PW, lang: 'en' });
    const phone = newPhone();
    expect((await request(app).post('/api/auth/verify').send({ email: EMAIL, code: code('signup'), password: OLD_PW, purpose: 'signup', installation: await proof(phone, { account }) })).status).toBe(200);
    await request(app).post('/api/auth/password/reset/request').send({ email: EMAIL });
    const { body: { resetToken } } = await request(app).post('/api/auth/password/reset/verify').send({ email: EMAIL, code: code('reset') });
    const confirm = (installation) => request(app).post('/api/auth/password/reset/confirm').set(bearer(resetToken)).send({ newPassword: NEW_PW, installation });
    const before = await User.findOne({}).lean();

    const res = await confirm(await proof(phone, { account: 'password:someone@example.test' }));
    expect([res.status, res.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
    const after = await User.findOne({}).lean();
    expect([after.authEpoch, after.activeDeviceId]).toEqual([before.authEpoch, phone.installationId]);
    expect((await login(OLD_PW)).status).toBe(200);

    const ok = await confirm(await proof(phone, { account }));
    expect(ok.status).toBe(200);
    expect(jwt.decode(ok.body.token)).toMatchObject({ did: phone.installationId });
    expect((await login(OLD_PW)).status).toBe(401);
    expect((await login(NEW_PW)).status).toBe(200);
  });
});

describe('SEC-BP-11 · one signature, one use, for one purpose and one account', () => {
  let user;
  beforeEach(async () => { user = await User.create({ ssoProvider: 'google', ssoId: SUB, email: 'phone@example.test' }); });
  const verify = (inst, bind = SIGN_IN) => devices.verifyInstallation(user, inst, bind);

  it.each([['with Redis', () => mockRedis], ['with no Redis at all', () => null]])('two uses at the same moment, %s: one passes', async (_l, client) => {
    mockLink.client = client();
    for (let i = 0; i < 5; i += 1) {
      const inst = await proof(newPhone());
      const out = await Promise.all([verify(inst), verify(inst), verify(inst)]);
      expect(out.filter((o) => o.ok)).toHaveLength(1);
      expect((await verify(inst)).ok).toBe(false);
    }
  });

  it('a Redis that cannot take the mark passes nobody, and says that it could not, not that the nonce was used (RA-317)', async () => {
    const inst = await proof(newPhone());
    mockRedis.outage.set = true;
    await expect(verify(inst)).rejects.toMatchObject({ code: 'SPEND_UNAVAILABLE' });
    mockRedis.outage.set = false;
    expect((await verify(inst)).ok).toBe(true);
    expect(await verify(inst)).toEqual({ ok: false });
  });

  it('a signature over the nonce alone, for another purpose or for another account does not pass', async () => {
    const phone = newPhone();
    const nonce = await nonceOf();
    expect((await verify({ ...signedInstallation(phone, { nonce, account: SIGN_IN.account }), sig: signText(phone, nonce) })).ok).toBe(false);
    expect((await verify(await proof(phone, { purpose: 'erase_token' }))).ok).toBe(false);
    expect((await verify(await proof(phone, { account: 'google:someone-else' }))).ok).toBe(false);
    expect((await verify(await proof(phone))).ok).toBe(true);
  });

  it('a wrong signature does not use up the nonce of the phone it was made for', async () => {
    const phone = newPhone();
    const inst = await proof(phone);
    expect((await verify({ ...inst, sig: signText(newPhone(), 'x') })).ok).toBe(false);
    expect((await verify(inst)).ok).toBe(true);
  });

  it('a caller that names no purpose or no account is a programming error, not a pass', async () => {
    const inst = await proof(newPhone());
    await expect(devices.verifyInstallation(user, inst)).rejects.toThrow(TypeError);
    await expect(devices.verifyInstallation(user, inst, { purpose: 'other', account: 'x' })).rejects.toThrow(TypeError);
    await expect(devices.verifyInstallation(user, inst, { purpose: 'sign_in', account: '' })).rejects.toThrow(TypeError);
  });
});

describe('RA-317 · Redis is there and cannot take the mark: 503, and 400 only for a nonce that was used', () => {
  const BUSY = [503, { code: 'UNAVAILABLE', retryAfterSec: expect.any(Number) }];
  const USED = [400, { code: 'BAD_REQUEST' }];
  const said = (res) => [res.status, res.body];
  // The same request with the store away, back, and once more with the nonce it has used by then.
  async function threeTimes(send, good = 200) {
    mockRedis.outage.set = true;
    const away = await send();
    mockRedis.outage.set = false;
    expect(said(away)).toEqual(BUSY);
    expect((await send()).status).toBe(good);
    expect(said(await send())).toEqual(USED);
  }

  it('a sign-in', async () => {
    const phone = newPhone();
    const installation = await proof(phone);
    mockRedis.outage.set = true;
    expect(said(await google(installation))).toEqual(BUSY);
    expect(await Device.countDocuments({})).toBe(0);
    mockRedis.outage.set = false;
    await threeTimes(() => google(installation));
  });

  it('the erase token: the current one stays until a new one is given', async () => {
    const phone = newPhone();
    const { body } = await google(await proof(phone));
    const installation = await proof(phone, { purpose: 'erase_token', account: `user:${body.user.id}` });
    const send = () => request(app).post('/api/auth/erase-token').set(bearer(body.token)).send({ installation });
    mockRedis.outage.set = true;
    expect(said(await send())).toEqual(BUSY);
    expect(await jtiOf(phone)).toBe(jwt.decode(body.eraseToken).jti);
    mockRedis.outage.set = false;
    await threeTimes(send);
  });

  it('"sign out other phones": nobody is signed out', async () => {
    const phone = newPhone();
    const { body } = await google(await proof(phone));
    const before = (await User.findOne({}).lean()).authEpoch;
    const installation = await proof(phone, { purpose: 'sign_out_others', account: `user:${body.user.id}` });
    const send = (token) => request(app).post('/api/auth/sessions/revoke-others').set(bearer(token)).send({ reason: 'user', installation });
    mockRedis.outage.set = true;
    expect(said(await send(body.token))).toEqual(BUSY);
    expect((await User.findOne({}).lean()).authEpoch).toBe(before);
    mockRedis.outage.set = false;
    const ok = await send(body.token);
    expect(ok.status).toBe(200);
    expect(said(await send(ok.body.token))).toEqual(USED);
  });

  it('any other failure is still the app\'s own error answer', async () => {
    jest.spyOn(devices, 'issueNonce').mockRejectedValueOnce(new Error('boom'));
    expect((await request(app).post('/api/auth/nonce').send({})).status).toBe(500);
  });
});

describe('RA-307 · a phone switch that stopped half way is finished by the next sign-in', () => {
  let user;
  beforeEach(async () => { user = await User.create({ ssoProvider: 'google', ssoId: SUB, email: 'phone@example.test', createdAt: new Date() }); });
  const signIn = async (phone) => {
    const fresh = await User.findById(user._id);
    return devices.activate(fresh, await devices.verifyInstallation(fresh, await proof(phone), SIGN_IN));
  };

  it('the epoch bump fails once: the old phone is still the active one, and signing in again revokes it and moves the epoch', async () => {
    const a = newPhone();
    const b = newPhone();
    await signIn(a);
    const before = await User.findById(user._id).lean();
    jest.spyOn(epoch, 'bumpEpoch').mockRejectedValueOnce(new Error('died here'));
    await expect(signIn(b)).rejects.toThrow('died here');
    expect((await User.findById(user._id).lean()).activeDeviceId).toBe(a.installationId);

    const { ep } = await signIn(b);
    const u = await User.findById(user._id).lean();
    expect(u.activeDeviceId).toBe(b.installationId);
    expect(u.authEpoch).toBe(ep);
    expect(ep).toBeGreaterThan(before.authEpoch);
    expect((await rowOf(a)).revokedWhy).toBe('replaced');
    expect((await rowOf(b)).revokedAt).toBeNull();
  });

  it('a state the older code left (this phone active, another one not revoked) is finished too', async () => {
    const a = newPhone();
    const b = newPhone();
    await signIn(a);
    await signIn(b);
    await Device.updateOne({ installationId: a.installationId }, { $set: { revokedAt: null, revokedWhy: null } });
    const before = (await User.findById(user._id).lean()).authEpoch;
    await signIn(b);
    expect((await rowOf(a)).revokedAt).not.toBeNull();
    expect((await User.findById(user._id).lean()).authEpoch).toBe(before + 1);
  });

  it('the first phone of a new account is still known at once when its sign-in had to be made twice', async () => {
    const a = newPhone();
    jest.spyOn(epoch, 'bumpEpoch').mockRejectedValueOnce(new Error('died here'));
    await expect(signIn(a)).rejects.toThrow('died here');
    await signIn(a);
    expect(await devices.isKnown(user._id, a.installationId)).toBe(true);
  });

  it('two phones at the same moment: one is left active and unrevoked, and it holds the current epoch', async () => {
    for (let i = 0; i < 5; i += 1) {
      const phones = [newPhone(), newPhone()];
      const out = await Promise.all(phones.map(signIn));
      const u = await User.findById(user._id).lean();
      const live = await Device.find({ userId: user._id, revokedAt: null }).lean();
      expect(live.map((d) => d.installationId)).toEqual([u.activeDeviceId]);
      expect(out.find((o) => o.did === u.activeDeviceId).ep).toBe(u.authEpoch);
    }
  });
});
