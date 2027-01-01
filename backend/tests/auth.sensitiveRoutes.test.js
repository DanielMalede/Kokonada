'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// R-32, H-43…H-49 (spec r11, r12; security F8, F13, F15). Account deletion and export no longer accept any
// Bearer: an access token from a phone that is not yet known (its first 24 h) also needs a one-action step-up
// approval from an email code, and only while a mail can actually be delivered; the outbox's erase token deletes
// the account only from the active, known phone; every export mails the account owner; a deletion answers a
// receipt whose status is all it tells. Real: MongoDB in memory, the auth router, the memory mail transport.

const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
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
// The erasure cascade and the export assembly are track 4's and have their own suites; here they are observed.
const mockErase = jest.fn(async () => {});
jest.mock('../app/services/privacy/erasure', () => ({ eraseUserChildData: (...a) => mockErase(...a) }));
jest.mock('../app/services/privacy/userDataExport', () => ({ exportUserData: jest.fn(async () => ({ profile: {} })) }));

const User = require('../app/models/User');
const Device = require('../app/models/Device');
const AuthCode = require('../app/models/AuthCode');
const DeletionReceipt = require('../app/models/DeletionReceipt');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const { signedInstallation } = require('./helpers/installationProof');
const { signTyped } = require('../app/services/auth/typedTokens');
const P = require('../app/services/auth/params');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
let user;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_sensitive' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  mockErase.mockClear();
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Device, AuthCode, DeletionReceipt].map((m) => m.deleteMany({})));
  user = await User.create({ ssoProvider: 'google', ssoId: `g-${crypto.randomUUID()}`, email: 'owner@example.test', emailVerified: true });
  await User.collection.updateOne({ _id: user._id }, { $set: { createdAt: new Date(Date.now() - 90 * 86400000) } });
});
afterEach(() => mail.resetTransportForTests());

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
const bearer = (t) => ({ Authorization: `Bearer ${t}` });

// A phone signed in and activated: its access token, erase token and installation id. `known` moves knownAt.
async function phone({ known }) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const { nonce } = await devices.issueNonce();
  const inst = {
    installationId: crypto.randomUUID(),
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\ngoogle:${user.ssoId}\n${nonce}`), privateKey).toString('base64'),
  };
  const fresh = await User.findById(user._id);
  const { did, ep } = await devices.activate(fresh, await devices.verifyInstallation(fresh, inst, { purpose: 'sign_in', account: `google:${user.ssoId}` }));
  await Device.updateOne({ userId: user._id, installationId: did }, { $set: { knownAt: known ? new Date(Date.now() - 1000) : new Date(Date.now() + 86400000) } });
  const sessions = require('../app/services/auth/sessions');
  const s = await sessions.issueFor(await User.findById(user._id), { did, ep });
  return { did, privateKey, token: s.token, eraseToken: s.eraseToken };
}

// H-42 as the phone asks it: its own signature for this purpose and account (BE-792).
async function signOutOthers(p) {
  const { nonce } = await devices.issueNonce();
  const installation = signedInstallation({ installationId: p.did, privateKey: p.privateKey }, { nonce, purpose: 'sign_out_others', account: `user:${user._id}`, withKey: false });
  return request(app).post('/api/auth/sessions/revoke-others').set(bearer(p.token)).send({ reason: 'user', installation });
}

async function stepUpToken(token, action) {
  expect((await request(app).post('/api/auth/step-up/code').set(bearer(token)).send({ action })).status).toBe(202);
  const code = box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === 'step_up').pop().vars.code;
  const res = await request(app).post('/api/auth/step-up/verify').set(bearer(token)).send({ action, code });
  expect(res.status).toBe(200);
  return res.body.stepUpToken;
}

describe('H-47 · DELETE /api/auth/account', () => {
  it('from a known phone: 202 with a receipt, the erasure ran, the receipt answers done and nothing else', async () => {
    const p = await phone({ known: true });
    const res = await request(app).delete('/api/auth/account').set(bearer(p.token)).send({ clientAt: new Date().toISOString() });
    expect(res.status).toBe(202);
    expect(res.body.receipt).toMatch(/^kdr_/);
    expect(mockErase).toHaveBeenCalledTimes(1);
    expect(await User.findById(user._id)).toBeNull();
    const status = await request(app).get('/api/auth/account/deletion-status').set(bearer(res.body.receipt));
    expect(status.status).toBe(200);
    expect(status.body).toEqual({ state: 'done' });
    const stored = await DeletionReceipt.findOne({}).lean();
    expect(Object.keys(stored).sort()).toEqual(['__v', '_id', 'createdAt', 'expiresAt', 'receiptHash', 'state']);
    expect(JSON.stringify(stored)).not.toContain(res.body.receipt);
  });

  it('from a new phone, while mail can be delivered: 403 STEP_UP_REQUIRED, then a delete step-up opens it once', async () => {
    const p = await phone({ known: false });
    const refused = await request(app).delete('/api/auth/account').set(bearer(p.token)).send({});
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({ code: 'STEP_UP_REQUIRED' });
    expect(mockErase).not.toHaveBeenCalled();

    const exportApproval = await stepUpToken(p.token, 'export');
    const wrongAct = await request(app).delete('/api/auth/account').set(bearer(p.token)).set('X-Step-Up-Token', exportApproval).send({});
    expect(wrongAct.status).toBe(403);

    const approval = await stepUpToken(p.token, 'delete');
    expect(jwt.decode(approval)).toMatchObject({ typ: 'stepup', act: 'delete', did: p.did });
    const ok = await request(app).delete('/api/auth/account').set(bearer(p.token)).set('X-Step-Up-Token', approval).send({});
    expect(ok.status).toBe(202);
  });

  it('from a new phone with no deliverable mail (no provider): no step-up is demanded, so deletion stays possible', async () => {
    mail.resetTransportForTests();
    const p = await phone({ known: false });
    const res = await request(app).delete('/api/auth/account').set(bearer(p.token)).send({});
    expect(res.status).toBe(202);
  });

  it('the erase token deletes from the active, known phone only (outbox, OPEN-06)', async () => {
    const p = await phone({ known: false });
    const notYet = await request(app).delete('/api/auth/account').set(bearer(p.eraseToken)).send({});
    expect(notYet.status).toBe(403);
    expect(notYet.body).toEqual({ code: 'NOT_ALLOWED' });
    await Device.updateOne({ installationId: p.did }, { $set: { knownAt: new Date(Date.now() - 1000) } });
    const ok = await request(app).delete('/api/auth/account').set(bearer(p.eraseToken)).send({});
    expect(ok.status).toBe(202);
  });

  it('the erase token of a phone that another phone replaced does not delete', async () => {
    const old = await phone({ known: true });
    await phone({ known: true });
    const res = await request(app).delete('/api/auth/account').set(bearer(old.eraseToken)).send({});
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'NOT_ALLOWED' });
    expect(await User.findById(user._id)).not.toBeNull();
  });

  it('a stale erase token (rotated by H-45) is refused outright', async () => {
    const p = await phone({ known: true });
    const { nonce } = await devices.issueNonce();
    const installation = signedInstallation({ installationId: p.did, privateKey: p.privateKey }, { nonce, purpose: 'erase_token', account: `user:${user._id}`, withKey: false });
    const rotated = await request(app).post('/api/auth/erase-token').set(bearer(p.token)).send({ installation });
    expect(rotated.status).toBe(200);
    expect(jwt.decode(rotated.body.eraseToken)).toMatchObject({ typ: 'erase', did: p.did });
    expect(Date.parse(rotated.body.expiresAt) - Date.now()).toBeGreaterThan((P.ERASE_TOKEN_TTL_DAYS - 1) * 86400000);
    const stale = await request(app).delete('/api/auth/account').set(bearer(p.eraseToken)).send({});
    expect(stale.status).toBe(401);
  });

  it.each(['reset', 'stepup', 'offer', 'connect'])('a %s token deletes nothing: 403 WRONG_TOKEN_TYPE', async (typ) => {
    const claims = { userId: String(user._id), ep: 0, did: 'x', act: 'delete', sid: 's' };
    const t = typ === 'connect' ? require('../app/utils/jwt').signConnectToken(String(user._id)) : signTyped(typ, claims, 300);
    const res = await request(app).delete('/api/auth/account').set(bearer(t)).send({});
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect(await User.findById(user._id)).not.toBeNull();
  });

  it('an unknown receipt is 404 and an access token is no receipt', async () => {
    const p = await phone({ known: true });
    expect((await request(app).get('/api/auth/account/deletion-status').set(bearer('kdr_unknown'))).status).toBe(404);
    expect((await request(app).get('/api/auth/account/deletion-status').set(bearer(p.token))).status).toBe(404);
  });
});

describe('H-49 · GET /api/auth/account/export', () => {
  it('every export mails the owner "a copy of your data was prepared" with no health word and no link', async () => {
    const p = await phone({ known: true });
    for (let i = 0; i < 2; i += 1) {
      const res = await request(app).get('/api/auth/account/export').set(bearer(p.token));
      expect(res.status).toBe(200);
    }
    // The mail goes out after the response finished (the export's body is the export's own).
    const exported = () => box.sent.filter((m) => m.kind === 'export_prepared');
    for (let i = 0; i < 100 && exported().length < 2; i += 1) await new Promise((r) => setTimeout(r, 20));
    const sent = exported();
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual(expect.objectContaining({ to: 'owner@example.test', vars: { at: expect.any(String), model: 'Pixel 8' } }));
  });

  it('from a new phone: 403 STEP_UP_REQUIRED without an export approval, 200 with one', async () => {
    const p = await phone({ known: false });
    expect((await request(app).get('/api/auth/account/export').set(bearer(p.token))).body).toEqual({ code: 'STEP_UP_REQUIRED' });
    const approval = await stepUpToken(p.token, 'export');
    expect((await request(app).get('/api/auth/account/export').set(bearer(p.token)).set('X-Step-Up-Token', approval)).status).toBe(200);
    // One action: the same approval does not open a second export.
    expect((await request(app).get('/api/auth/account/export').set(bearer(p.token)).set('X-Step-Up-Token', approval)).status).toBe(403);
  });

  it('an erase token exports nothing', async () => {
    const p = await phone({ known: true });
    expect((await request(app).get('/api/auth/account/export').set(bearer(p.eraseToken))).status).toBe(403);
  });
});

describe('H-43, H-44 · step-up', () => {
  it('a Google account can step up only export and delete', async () => {
    const p = await phone({ known: false });
    const res = await request(app).post('/api/auth/step-up/code').set(bearer(p.token)).send({ action: 'password' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'BAD_REQUEST' });
  });

  it('a wrong code is CODE_WRONG and gives no approval', async () => {
    const p = await phone({ known: false });
    await request(app).post('/api/auth/step-up/code').set(bearer(p.token)).send({ action: 'export' });
    const code = box.sent.pop().vars.code;
    const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
    const res = await request(app).post('/api/auth/step-up/verify').set(bearer(p.token)).send({ action: 'export', code: wrong });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'CODE_WRONG', triesLeft: 4 });
  });

  it('an approval minted for another phone does not open this one', async () => {
    const p = await phone({ known: false });
    const foreign = signTyped('stepup', { userId: String(user._id), ep: (await User.findById(user._id).lean()).authEpoch, did: crypto.randomUUID(), act: 'export' }, 300);
    expect((await request(app).get('/api/auth/account/export').set(bearer(p.token)).set('X-Step-Up-Token', foreign)).status).toBe(403);
  });
});

// SEC-382-4: a session with no installation (no `did`: today's clients) is not a known phone. While mail can be
// delivered it steps up like a new phone, and its approval is bound to its own access token (the jti) instead.
describe('SEC-382-4 · a did-less session steps up while mail is deliverable', () => {
  async function didless() {
    const sessions = require('../app/services/auth/sessions');
    return (await sessions.issueFor(await User.findById(user._id), {})).token;
  }

  it('export answers 403 STEP_UP_REQUIRED, and 200 with an approval bound to that access token', async () => {
    const token = await didless();
    expect(jwt.decode(token).did ?? null).toBeNull();
    const res = await request(app).get('/api/auth/account/export').set(bearer(token));
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'STEP_UP_REQUIRED' });
    const approval = await stepUpToken(token, 'export');
    expect(jwt.decode(approval)).toMatchObject({ typ: 'stepup', act: 'export', sid: jwt.decode(token).jti });
    expect((await request(app).get('/api/auth/account/export').set(bearer(token)).set('X-Step-Up-Token', approval)).status).toBe(200);
  });

  it('an approval minted under another access token does not open this one', async () => {
    const other = await didless();
    const approval = await stepUpToken(other, 'export');
    const mine = await didless();
    expect((await request(app).get('/api/auth/account/export').set(bearer(mine)).set('X-Step-Up-Token', approval)).status).toBe(403);
  });

  it('delete from a did-less session demands a step-up too', async () => {
    const token = await didless();
    const res = await request(app).delete('/api/auth/account').set(bearer(token)).send({ clientAt: new Date().toISOString() });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'STEP_UP_REQUIRED' });
    expect(mockErase).not.toHaveBeenCalled();
  });

  it('with no deliverable mail a did-less session is not asked (deletion stays possible)', async () => {
    mail.resetTransportForTests();
    const token = await didless();
    expect((await request(app).get('/api/auth/account/export').set(bearer(token))).status).toBe(200);
  });
});

// SEC-382-10: "sign out every other phone" revokes those devices; the erase token a revoked device still holds
// must not withdraw consent (H-25) or erase (H-47, H-08) any more. H-25 is mounted by track 4 with
// requireToken('access', 'erase') alone; the stand-in below is mounted exactly so.
describe('SEC-382-10 · a revoked device\'s erase token is refused', () => {
  const requireToken = require('../app/middleware/requireToken');
  const h25 = express();
  h25.use(express.json());
  h25.post('/api/consent/withdraw', requireToken('access', 'erase'), (req, res) => res.status(202).json({}));

  it('revoke-others, then H-25 with the old erase token answers 401; before it, the same token works', async () => {
    const old = await phone({ known: true });
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(old.eraseToken)).send({})).status).toBe(202);
    const here = await phone({ known: true });
    const res = await signOutOthers(here);
    expect(res.status).toBe(200);
    expect((await Device.findOne({ userId: user._id, installationId: old.did }).lean()).revokedAt).toBeTruthy();
    const after = await request(h25).post('/api/consent/withdraw').set(bearer(old.eraseToken)).send({});
    expect(after.status).toBe(401);
    expect(after.body).toEqual({ code: 'UNAUTHENTICATED' });
  });

  it('and H-47 with that token answers 401, erasing nothing', async () => {
    const old = await phone({ known: true });
    const here = await phone({ known: true });
    await signOutOthers(here);
    const res = await request(app).delete('/api/auth/account').set(bearer(old.eraseToken)).send({ clientAt: new Date().toISOString() });
    expect(res.status).toBe(401);
    expect(mockErase).not.toHaveBeenCalled();
  });

  it('OPEN-06 still holds: a phone merely replaced by a new sign-in can withdraw (H-25), but never erase', async () => {
    const old = await phone({ known: true });
    await phone({ known: true }); // the new sign-in replaces it
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(old.eraseToken)).send({})).status).toBe(202);
    const del = await request(app).delete('/api/auth/account').set(bearer(old.eraseToken)).send({});
    expect(del.status).toBe(403);
    expect(mockErase).not.toHaveBeenCalled();
  });

  it('a password reset signs every phone out: their erase tokens stop too', async () => {
    const old = await phone({ known: true });
    await devices.revokeOthers(user._id, null, new Date(), 'signed_out');
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(old.eraseToken)).send({})).status).toBe(401);
  });

  it('the phone that stayed keeps its own erase token', async () => {
    await phone({ known: true });
    const here = await phone({ known: true });
    const res = await signOutOthers(here);
    // SEC-BP-4: this request is signed for another purpose, so it mints none; the one the phone holds is still the current one.
    expect(res.body.eraseToken).toBeNull();
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(here.eraseToken)).send({})).status).toBe(202);
  });
});

// Round 3 (S3): a device signed out and then signed in again starts a fresh erase token; the one it held before the
// sign-out stays dead, though revokedWhy is cleared on re-activation.
describe('S3 · re-activation rotates the erase token', () => {
  const requireToken = require('../app/middleware/requireToken');
  const h25 = express();
  h25.use(express.json());
  h25.post('/api/consent/withdraw', requireToken('access', 'erase'), (req, res) => res.status(202).json({}));
  const sessions = require('../app/services/auth/sessions');

  async function activateOnly(keys) {
    const { nonce } = await devices.issueNonce();
    const inst = { installationId: keys.installationId, publicKey: keys.publicKey, model: 'Pixel 8', nonce, sig: crypto.sign('sha256', Buffer.from(`kokonada:installation:v2\nsign_in\ngoogle:${user.ssoId}\n${nonce}`), keys.privateKey).toString('base64') };
    const fresh = await User.findById(user._id);
    return devices.activate(fresh, await devices.verifyInstallation(fresh, inst, { purpose: 'sign_in', account: `google:${user.ssoId}` }));
  }
  async function signIn(keys) {
    const { did, ep } = await activateOnly(keys);
    return sessions.issueFor(await User.findById(user._id), { did, ep });
  }

  it('revoke-others, re-activate, then the old erase token answers 401 and the new one works', async () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const keys = { installationId: crypto.randomUUID(), publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), privateKey };
    const first = await signIn(keys);
    const here = await phone({ known: true });
    expect((await signOutOthers(here)).status).toBe(200);
    // Activation alone, before any new session mints a token: the old one must already be dead.
    await activateOnly(keys);
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(first.eraseToken)).send({})).status).toBe(401);
    const again = await signIn(keys);
    const old = await request(h25).post('/api/consent/withdraw').set(bearer(first.eraseToken)).send({});
    expect(old.status).toBe(401);
    expect((await request(h25).post('/api/consent/withdraw').set(bearer(again.eraseToken)).send({})).status).toBe(202);
  });
});
