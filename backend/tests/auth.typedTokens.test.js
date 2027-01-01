'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// R-29 (BE-124; docs/contracts/http.md § Tokens, socket.md § Handshake). The Bearer path of middleware/auth.js,
// requireToken('access') and the socket handshake accept only an access token whose `ep` is the user's current
// authEpoch. Every other token type is refused by all three. A legacy untyped token (every client in the field
// holds one today) keeps working while the account's epoch is still 0, and dies at the first "sign out
// everywhere". Real: MongoDB (in memory), the User model, the middlewares, the socket server; Redis is a
// stateful fake for the denylist.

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
  async set(k, v) { mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('../app/sockets/biometricHandler', () => ({ registerBiometricHandler: jest.fn() }));

const User = require('../app/models/User');
const { signConnectToken, signOauthState } = require('../app/utils/jwt');
const { signTyped } = require('../app/services/auth/typedTokens');
const tokenService = require('../app/services/auth/tokenService');
const requireToken = require('../app/middleware/requireToken');
const legacyAuth = require('../app/middleware/auth');
const { createSocketServer } = require('../app/sockets/index');

jest.setTimeout(120000);

let mem;
let httpServer;
let io;
let port;
let user;
const clients = [];

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_typed_tokens' });
  httpServer = http.createServer();
  io = createSocketServer(httpServer, { handlerGroups: [] });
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
  user = await User.create({ ssoProvider: 'google', ssoId: `sso-${crypto.randomUUID()}`, email: 'typed@example.test' });
});

const app = express();
app.get('/legacy', legacyAuth, (req, res) => res.json({ ok: true }));
app.get('/access', requireToken('access'), (req, res) => res.json({ ok: true }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => res.status(500).json({ code: 'SERVER_ERROR' }));

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

function handshake(token) {
  return new Promise((resolve) => {
    const s = Client(`http://127.0.0.1:${port}`, { auth: { token, wire: 3 }, transports: ['websocket'], reconnection: false, timeout: 3000 });
    clients.push(s);
    s.once('connect', () => { s.close(); resolve('connected'); });
    s.once('connect_error', () => { s.close(); resolve('refused'); });
  });
}

const uid = () => String(user._id);
const NON_ACCESS = {
  connect: () => signConnectToken(uid()),
  oauth_state: () => signOauthState(uid(), 'spotify'),
  reset: () => signTyped('reset', { userId: uid() }, 600),
  stepup: () => signTyped('stepup', { userId: uid(), ep: 0, did: 'inst-1', act: 'export' }, 300),
  offer: () => signTyped('offer', { userId: uid(), ep: 0, did: 'inst-1', sid: 'set-1' }, 3600),
  erase: () => signTyped('erase', { userId: uid(), did: 'inst-1' }, 3600),
};

describe('R-29 · only an access token opens a route or a socket', () => {
  it.each(Object.keys(NON_ACCESS))('a %s token is refused by middleware/auth.js, requireToken(access) and the socket', async (typ) => {
    const t = NON_ACCESS[typ]();
    const legacy = await request(app).get('/legacy').set(bearer(t));
    expect(legacy.status).toBe(401);
    const typed = await request(app).get('/access').set(bearer(t));
    expect([401, 403]).toContain(typed.status);
    if (typ !== 'oauth_state') expect(typed.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
    expect(await handshake(t)).toBe('refused');
  });

  it('an access token issued by the token service opens all three', async () => {
    const { token } = await tokenService.issueSession(uid(), { ep: 0, did: null });
    expect(jwt.decode(token)).toMatchObject({ typ: 'access', userId: uid(), ep: 0 });
    expect((await request(app).get('/legacy').set(bearer(token))).status).toBe(200);
    expect((await request(app).get('/access').set(bearer(token))).status).toBe(200);
    expect(await handshake(token)).toBe('connected');
  });
});

describe('the epoch (D-10 authEpoch, H-42)', () => {
  it('an access token minted before the epoch moved is refused everywhere with SESSION_REVOKED', async () => {
    const { token } = await tokenService.issueSession(uid(), { ep: 0, did: 'inst-1' });
    await User.updateOne({ _id: user._id }, { $inc: { authEpoch: 1 } });
    const legacy = await request(app).get('/legacy').set(bearer(token));
    expect(legacy.status).toBe(401);
    expect(legacy.body.code).toBe('SESSION_REVOKED');
    const typed = await request(app).get('/access').set(bearer(token));
    expect(typed.status).toBe(401);
    expect(typed.body).toEqual({ code: 'SESSION_REVOKED' });
    expect(await handshake(token)).toBe('refused');
  });

  it('an access token carrying the current epoch passes after a bump', async () => {
    await User.updateOne({ _id: user._id }, { $inc: { authEpoch: 2 } });
    const { token } = await tokenService.issueSession(uid(), { ep: 2, did: null });
    expect((await request(app).get('/legacy').set(bearer(token))).status).toBe(200);
    expect((await request(app).get('/access').set(bearer(token))).status).toBe(200);
    expect(await handshake(token)).toBe('connected');
  });
});

describe('existing clients keep working through the flip', () => {
  // The exact shape tokenService minted before track 6, and the legacy 7-day shape: no typ, no ep.
  const untyped = () => jwt.sign({ userId: uid() }, process.env.JWT_SECRET, { expiresIn: '15m', jwtid: crypto.randomUUID() });

  it('an untyped access token passes while the account has never signed out everywhere (epoch 0)', async () => {
    const t = untyped();
    expect((await request(app).get('/legacy').set(bearer(t))).status).toBe(200);
    expect((await request(app).get('/access').set(bearer(t))).status).toBe(200);
    expect(await handshake(t)).toBe('connected');
  });

  it('an untyped access token dies at the first epoch bump', async () => {
    const t = untyped();
    await User.updateOne({ _id: user._id }, { $inc: { authEpoch: 1 } });
    expect((await request(app).get('/legacy').set(bearer(t))).status).toBe(401);
    expect((await request(app).get('/access').set(bearer(t))).body).toEqual({ code: 'SESSION_REVOKED' });
    expect(await handshake(t)).toBe('refused');
  });

  it('a refresh token minted before track 6 (no ep, no deviceId) still rotates, into a typed access token', async () => {
    const RefreshToken = require('../app/models/RefreshToken');
    const plain = `krt_${crypto.randomBytes(32).toString('base64url')}`;
    await RefreshToken.collection.insertOne({
      userId: user._id, tokenHash: crypto.createHash('sha256').update(plain).digest('hex'),
      familyId: crypto.randomUUID(), status: 'active', expiresAt: new Date(Date.now() + 86400000), rotatedAt: null,
    });
    const out = await tokenService.rotate(plain);
    expect(out.ok).toBe(true);
    expect(jwt.decode(out.token)).toMatchObject({ typ: 'access', userId: uid(), ep: 0 });
    expect((await request(app).get('/access').set(bearer(out.token))).status).toBe(200);
  });
});
