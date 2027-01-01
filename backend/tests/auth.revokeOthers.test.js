'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// R-33 (S-17, H-42, H-50, P-28). "Sign out every other phone": the account epoch moves, every refresh family is
// revoked (revokeAllForUser, never called before track 6), the other phones' sockets get auth_revoked and are
// disconnected, and the phone that asked gets a fresh session. The 60-second epoch sweep catches a socket the
// channel missed. Real: MongoDB (in memory), the auth router, the socket server with the account handlers.

const http = require('http');
const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Client = require('socket.io-client');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockStore = new Map();
const mockRedis = {
  async set(k, v, ...opts) { if (opts.includes('NX') && mockStore.has(k)) return null; mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../app/sockets/biometricHandler', () => ({ registerBiometricHandler: jest.fn() }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const User = require('../app/models/User');
const RefreshToken = require('../app/models/RefreshToken');
const Device = require('../app/models/Device');
const devices = require('../app/services/auth/devices');
const { newPhone, signedInstallation } = require('./helpers/installationProof');
const tokenService = require('../app/services/auth/tokenService');
const { createAuthRouter } = require('../app/routes/auth');
const { createSocketServer } = require('../app/sockets/index');
const { createAccountHandlers } = require('../app/services/auth/accountSocket');
const params = require('../app/services/auth/params');

jest.setTimeout(120000);

let mem;
let httpServer;
let io;
let port;
let user;
const clients = [];
const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_revoke_others' });
  httpServer = http.createServer();
  io = createSocketServer(httpServer, {
    handlerGroups: [{ file: 'account', handlers: createAccountHandlers({ sweepMs: 300 }) }],
  });
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  port = httpServer.address().port;
});
afterAll(async () => {
  clients.forEach((c) => c.close());
  io.close();
  await new Promise((r) => httpServer.close(r));
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  await User.deleteMany({});
  await RefreshToken.deleteMany({});
  await Device.deleteMany({});
  user = await User.create({ ssoProvider: 'google', ssoId: `sso-${crypto.randomUUID()}`, email: 'two@example.test' });
});

const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const uid = () => String(user._id);

function openSocket(token) {
  return new Promise((resolve, reject) => {
    const s = Client(`http://127.0.0.1:${port}`, { auth: { token, wire: 3 }, transports: ['websocket'], reconnection: false, timeout: 3000 });
    clients.push(s);
    s.events = [];
    s.on('auth_revoked', (p) => s.events.push(['auth_revoked', p]));
    s.on('disconnect', (why) => s.events.push(['disconnect', why]));
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
const waitFor = async (pred, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (pred()) return true; await new Promise((r) => setTimeout(r, 25)); }
  return false;
};

describe('H-42 · POST /api/auth/sessions/revoke-others', () => {
  it('the other phone is signed out everywhere it holds a credential; this phone gets a new session', async () => {
    const phone = newPhone();
    const did = phone.installationId;
    await Device.create({ userId: user._id, installationId: did, publicKey: phone.publicKey, firstSeenAt: new Date() });
    await User.updateOne({ _id: user._id }, { $set: { activeDeviceId: did } });
    const installation = signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, purpose: 'sign_out_others', account: `user:${uid()}` });
    const a = await tokenService.issueSession(uid(), { ep: 0, did });
    const b = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-b' });
    const sockA = await openSocket(a.token);
    const sockB = await openSocket(b.token);

    const res = await request(app).post('/api/auth/sessions/revoke-others').set(bearer(a.token)).send({ reason: 'user', installation });
    expect(res.status).toBe(200);
    expect(res.body).toEqual(expect.objectContaining({ token: expect.any(String), refreshToken: expect.stringMatching(/^krt_/) }));
    expect(res.body.user).toEqual(expect.objectContaining({ id: uid() }));
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', ep: 1, did });
    expect((await User.findById(user._id).lean()).authEpoch).toBe(1);

    // The other phone: auth_revoked, then the socket closes; its refresh answers SESSION_REVOKED (R-33).
    expect(await waitFor(() => sockB.events.some(([e]) => e === 'disconnect'))).toBe(true);
    expect(sockB.events[0]).toEqual(['auth_revoked', { v: 3, reason: 'signed_out_everywhere' }]);
    const refreshB = await request(app).post('/api/auth/refresh').send({ refreshToken: b.refreshToken });
    expect(refreshB.status).toBe(401);
    expect(refreshB.body.code).toBe('SESSION_REVOKED');
    expect((await request(app).get('/api/auth/me').set(bearer(b.token))).status).toBe(401);

    // This phone: its old socket closes without auth_revoked (it reconnects on the new token), the new token works.
    expect(await waitFor(() => sockA.events.some(([e]) => e === 'disconnect'))).toBe(true);
    expect(sockA.events.find(([e]) => e === 'auth_revoked')).toBeUndefined();
    expect((await request(app).get('/api/auth/me').set(bearer(res.body.token))).status).toBe(200);
    const refreshA = await request(app).post('/api/auth/refresh').send({ refreshToken: res.body.refreshToken });
    expect(refreshA.status).toBe(200);
  });

  // BE-856 (W-3): the phone answers a closed socket with a refresh at once; one that met the revoked pair ended its session.
  describe('the asking phone is told by its answer first, by its socket after', () => {
    const sessions = require('../app/services/auth/sessions');
    afterEach(() => jest.restoreAllMocks());
    async function asked() {
      const phone = newPhone();
      const did = phone.installationId;
      await Device.create({ userId: user._id, installationId: did, publicKey: phone.publicKey, firstSeenAt: new Date() });
      await User.updateOne({ _id: user._id }, { $set: { activeDeviceId: did } });
      const installation = signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, purpose: 'sign_out_others', account: `user:${uid()}` });
      const a = await tokenService.issueSession(uid(), { ep: 0, did });
      const b = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-b' });
      const [sockA, sockB] = [await openSocket(a.token), await openSocket(b.token)];
      const send = () => request(app).post('/api/auth/sessions/revoke-others').set(bearer(a.token)).send({ reason: 'user', installation }).then((r) => r);
      return { a, b, sockA, sockB, send };
    }
    const refresh = (refreshToken) => request(app).post('/api/auth/refresh').send({ refreshToken });

    it('while the answer is not out: both old pairs are refused and no socket has been closed; after it both are, the asking one quietly', async () => {
      const h = await asked();
      const real = sessions.issueFor;
      let release;
      const gate = new Promise((r) => { release = r; });
      let held = false;
      jest.spyOn(sessions, 'issueFor').mockImplementation(async (...args) => { held = true; await gate; return real(...args); });
      const going = h.send();
      expect(await waitFor(() => held)).toBe(true);
      await new Promise((r) => setTimeout(r, 150));
      expect([h.sockA.events, h.sockB.events]).toEqual([[], []]);
      for (const s of [h.a, h.b]) expect((await refresh(s.refreshToken)).body.code).toBe('SESSION_REVOKED');
      release();
      const res = await going;
      expect(res.status).toBe(200);
      expect(await waitFor(() => [h.sockA, h.sockB].every((s) => s.events.some(([e]) => e === 'disconnect')))).toBe(true);
      expect(h.sockA.events.map(([e]) => e)).toEqual(['disconnect']);
      expect(h.sockB.events[0]).toEqual(['auth_revoked', { v: 3, reason: 'signed_out_everywhere' }]);
      expect((await refresh(res.body.refreshToken)).status).toBe(200);
      expect((await refresh(h.b.refreshToken)).status).toBe(401);
    });

    it('an answer that fails closes the sockets all the same', async () => {
      const h = await asked();
      jest.spyOn(sessions, 'issueFor').mockRejectedValue(new Error('boom'));
      expect((await h.send()).status).toBe(500);
      expect(await waitFor(() => [h.sockA, h.sockB].every((s) => s.events.some(([e]) => e === 'disconnect')))).toBe(true);
    });
  });

  it('refuses a token that is not access', async () => {
    const { signTyped } = require('../app/services/auth/typedTokens');
    const t = signTyped('erase', { userId: uid(), did: 'inst-a' }, 600);
    const res = await request(app).post('/api/auth/sessions/revoke-others').set(bearer(t)).send({ reason: 'user' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
  });

  it('refuses a reason outside the list', async () => {
    const a = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-a' });
    const res = await request(app).post('/api/auth/sessions/revoke-others').set(bearer(a.token)).send({ reason: 'whatever' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ code: 'BAD_REQUEST' });
  });
});

describe('H-50 · refresh against the epoch', () => {
  it('a family minted under an older epoch is refused with SESSION_REVOKED and revoked whole', async () => {
    const s = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-a' });
    // The epoch moved without the families being revoked (a bump caught between its two writes).
    await User.updateOne({ _id: user._id }, { $inc: { authEpoch: 1 } });
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_REVOKED');
    const rows = await RefreshToken.find({ userId: user._id }).lean();
    expect(rows.every((r) => r.status !== 'active')).toBe(true);
  });

  it('a current family rotates into an access token with the family device and epoch', async () => {
    await User.updateOne({ _id: user._id }, { $set: { authEpoch: 3 } });
    const s = await tokenService.issueSession(uid(), { ep: 3, did: 'inst-a' });
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: s.refreshToken });
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ typ: 'access', ep: 3, did: 'inst-a' });
  });
});

describe('P-28 · the epoch sweep', () => {
  it('a socket whose epoch moved without a channel message is told and closed by the sweep', async () => {
    expect(params.EPOCH_SWEEP_S).toBe(60);
    const b = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-b' });
    const sockB = await openSocket(b.token);
    await User.updateOne({ _id: user._id }, { $inc: { authEpoch: 1 }, $set: { activeDeviceId: 'inst-c' } });
    expect(await waitFor(() => sockB.events.some(([e]) => e === 'disconnect'))).toBe(true);
    expect(sockB.events[0]).toEqual(['auth_revoked', { v: 3, reason: 'other_phone' }]);
  });

  it('a socket of a deleted account is closed with account_deleted', async () => {
    const b = await tokenService.issueSession(uid(), { ep: 0, did: null });
    const sockB = await openSocket(b.token);
    await User.deleteOne({ _id: user._id });
    expect(await waitFor(() => sockB.events.some(([e]) => e === 'disconnect'))).toBe(true);
    expect(sockB.events[0]).toEqual(['auth_revoked', { v: 3, reason: 'account_deleted' }]);
  });
});
