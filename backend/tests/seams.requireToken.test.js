'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// Seam SM-4 — requireToken(...typs): the route guard for typed tokens (docs/contracts/http.md § Tokens,
// § Conventions). Real User model on an in-memory MongoDB, the real denylist over a stateful Redis fake,
// the real middleware/auth.js for the cross-check. Errors use the new-route shape `{ code }`.

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// A stateful Redis fake with real get/set semantics for the denylist (utils/tokenDenylist.js).
const mockStore = new Map();
const mockRedis = {
  async set(k, v) { mockStore.set(k, v); return 'OK'; },
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {} }));

const User = require('../app/models/User');
const { revoke } = require('../app/utils/tokenDenylist');
const { issueSession } = require('../app/services/auth/tokenService');
const { signConnectToken } = require('../app/utils/jwt');
const { signTyped } = require('../app/services/auth/typedTokens');
const requireToken = require('../app/middleware/requireToken');
const legacyAuth = require('../app/middleware/auth');

jest.setTimeout(120000);

let mem;
let user;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_seams_require_token' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockStore.clear();
  await User.deleteMany({});
  user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Date.now()}`, email: 'seam@example.test' });
});
afterEach(() => jest.restoreAllMocks());

function appWith(...mw) {
  const app = express();
  app.get('/r', ...mw, (req, res) => res.json({
    userId: String(req.user._id),
    typ: req.auth.typ,
    jti: req.auth.jti,
    hasSecrets: ['spotifyToken', 'youtubeMusicToken', 'wearableToken'].some((f) => req.user[f] !== undefined),
  }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => res.status(500).json({ code: 'SERVER_ERROR' }));
  return app;
}

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

describe('SM-4 middleware/requireToken.js', () => {
  it('lets an access token through, with the user loaded without its token blobs', async () => {
    const t = signTyped('access', { userId: String(user._id) }, 300);
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ userId: String(user._id), typ: 'access', hasSecrets: false });
    expect(typeof res.body.jti).toBe('string');
  });

  it('lets a legacy untyped access token (the shape tokenService.issueSession minted before track 6) through as access', async () => {
    const jwtLib = require('jsonwebtoken');
    const token = jwtLib.sign({ userId: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '15m', jwtid: require('crypto').randomUUID() });
    expect(jwtLib.decode(token).typ).toBeUndefined();
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.typ).toBe('access');
  });

  it('tokenService.issueSession now mints a typed access token (track 6, BE-124), which passes as access', async () => {
    const { token } = await issueSession(String(user._id));
    expect(require('jsonwebtoken').decode(token).typ).toBe('access');
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.typ).toBe('access');
  });

  it('a reset token never passes an access route: 403 WRONG_TOKEN_TYPE', async () => {
    const t = signTyped('reset', { userId: String(user._id) }, 600);
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
  });

  it('a reset token is refused by the legacy middleware/auth.js too', async () => {
    const t = signTyped('reset', { userId: String(user._id) }, 600);
    const res = await request(appWith(legacyAuth)).get('/r').set(bearer(t));
    expect(res.status).toBe(401);
  });

  it.each(['connect', 'oauth_state', 'stepup', 'offer', 'erase'])('a %s token is refused on an access route', async (typ) => {
    const t = signTyped(typ, { userId: String(user._id) }, 600);
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'WRONG_TOKEN_TYPE' });
  });

  it('the legacy ?ct= connect token is refused as access', async () => {
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(signConnectToken(String(user._id))));
    expect(res.status).toBe(403);
  });

  it('a route that names several types accepts each of them, and only them', async () => {
    const app = appWith(requireToken('offer', 'access'));
    for (const typ of ['offer', 'access']) {
      const res = await request(app).get('/r').set(bearer(signTyped(typ, { userId: String(user._id) }, 60)));
      expect([typ, res.status, res.body.typ]).toEqual([typ, 200, typ]);
    }
    const erase = await request(app).get('/r').set(bearer(signTyped('erase', { userId: String(user._id) }, 60)));
    expect(erase.status).toBe(403);
  });

  it.each([
    ['no header', {}],
    ['a Basic header', { Authorization: 'Basic dXNlcjpwYXNz' }],
    ['an empty Bearer', { Authorization: 'Bearer ' }],
    ['a garbage Bearer', { Authorization: 'Bearer not-a-jwt' }],
  ])('%s is 401 UNAUTHENTICATED', async (_l, headers) => {
    const res = await request(appWith(requireToken('access'))).get('/r').set(headers);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'UNAUTHENTICATED' });
  });

  it('a ?ct= query never authenticates', async () => {
    const res = await request(appWith(requireToken('connect'))).get(`/r?ct=${signConnectToken(String(user._id))}`);
    expect(res.status).toBe(401);
  });

  it('a revoked jti is 401 UNAUTHENTICATED (real denylist)', async () => {
    const t = signTyped('access', { userId: String(user._id) }, 300);
    const { jti } = require('jsonwebtoken').decode(t);
    await revoke(jti, 300);
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'UNAUTHENTICATED' });
  });

  it('a deleted, soft-deleted or unknown user is 401 UNAUTHENTICATED', async () => {
    const app = appWith(requireToken('access'));
    const unknown = signTyped('access', { userId: String(new mongoose.Types.ObjectId()) }, 60);
    expect((await request(app).get('/r').set(bearer(unknown))).status).toBe(401);
    const t = signTyped('access', { userId: String(user._id) }, 60);
    await User.updateOne({ _id: user._id }, { $set: { deletedAt: new Date() } });
    const res = await request(app).get('/r').set(bearer(t));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ code: 'UNAUTHENTICATED' });
  });

  it('a token with no user id is 401', async () => {
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(signTyped('access', { did: 'd' }, 60)));
    expect(res.status).toBe(401);
  });

  it('a database failure goes to the error handler (5xx), never a 401 (RA-1)', async () => {
    jest.spyOn(User, 'findById').mockImplementation(() => ({ select: () => Promise.reject(new Error('mongo down')) }));
    const t = signTyped('access', { userId: String(user._id) }, 60);
    const res = await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    expect(res.status).toBe(500);
  });

  it('never logs the token', async () => {
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    const t = signTyped('reset', { userId: String(user._id) }, 60);
    await request(appWith(requireToken('access'))).get('/r').set(bearer(t));
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain(t);
  });

  it('loads the user with the one projection middleware/auth.js exports, never a copy of its own', async () => {
    const { USER_PROJECTION } = require('../app/middleware/auth');
    expect(typeof USER_PROJECTION).toBe('string');
    const fields = USER_PROJECTION.split(/\s+/);
    expect(fields).toHaveLength(3);
    expect(fields.every((f) => f.startsWith('-') && f.endsWith('Token'))).toBe(true);
    const select = jest.fn(async () => user);
    jest.spyOn(User, 'findById').mockImplementation(() => ({ select }));
    const t = signTyped('access', { userId: String(user._id) }, 60);
    expect((await request(appWith(requireToken('access'))).get('/r').set(bearer(t))).status).toBe(200);
    expect(select).toHaveBeenCalledWith(USER_PROJECTION);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'middleware', 'requireToken.js'), 'utf8');
    expect(src).not.toMatch(/-\w+Token\b/);
  });

  it('throws at definition for no type or an unknown type', () => {
    expect(() => requireToken()).toThrow(TypeError);
    expect(() => requireToken('refresh')).toThrow(TypeError);
  });
});
