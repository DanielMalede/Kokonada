'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET      = 'test-jwt-secret-for-tests-only';
process.env.JWT_EXPIRES_IN  = '1h';
process.env.NODE_ENV        = 'test';

const { signToken, COOKIE_NAME } = require('../app/utils/jwt');

// ── Mock mongoose User.findById ───────────────────────────────────────────────
const mockSelect = jest.fn();
const mockFindById = jest.fn(() => ({ select: mockSelect }));

jest.mock('../app/models/User', () => ({
  findById: (...args) => mockFindById(...args),
}));

// The denylist answers "not revoked" unless a case says otherwise (the real one does the same with no
// Redis); RA-8 needs a revoked jti.
const mockIsRevoked = jest.fn(async () => false);
jest.mock('../app/utils/tokenDenylist', () => ({
  isRevoked: (...args) => mockIsRevoked(...args),
  revoke: jest.fn(async () => true),
  spendOnce: jest.fn(async () => true), // one use of a fresh token; the real one is in singleUse.spend.test.js
}));

const authMiddleware = require('../app/middleware/auth');

function buildRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json:   jest.fn().mockReturnThis(),
  };
  return res;
}

describe('auth middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('no token provided', () => {
    it('returns 401 when no cookie and no Authorization header', async () => {
      const req  = { cookies: {}, headers: {} };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Authentication required' });
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when Authorization header is not Bearer scheme', async () => {
      const req  = { cookies: {}, headers: { authorization: 'Basic dXNlcjpwYXNz' } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('invalid / tampered token', () => {
    it('returns 401 for a malformed token string', async () => {
      const req  = { cookies: {}, headers: { authorization: 'Bearer not.a.valid.jwt' } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 for a token signed with the wrong secret', async () => {
      const jwt = require('jsonwebtoken');
      const badToken = jwt.sign({ userId: 'u1' }, 'wrong-secret');

      const req  = { cookies: {}, headers: { authorization: `Bearer ${badToken}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 for an expired token', async () => {
      const jwt = require('jsonwebtoken');
      const expiredToken = jwt.sign(
        { userId: 'u1' },
        process.env.JWT_SECRET,
        { expiresIn: -1 } // already expired
      );

      const req  = { cookies: {}, headers: { authorization: `Bearer ${expiredToken}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('valid token — user lookup', () => {
    const fakeUser = { _id: 'user-123', email: 'test@example.com', deletedAt: null };

    // BE-009 — INVERTED, deliberately, in the same commit that removed the cookie read.
    // This test used to assert the opposite ("attaches user to req … when cookie token is
    // valid") and was the pin proving cookie auth worked. It is kept and flipped rather
    // than deleted, so the old behaviour cannot come back unnoticed: a green suite with
    // this case simply absent would say nothing at all.
    it('returns 401 when ONLY a cookie is present — an ambient credential is not authentication', async () => {
      const token = signToken({ userId: fakeUser._id });
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: { [COOKIE_NAME]: token }, headers: {} };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
      // and it must not even reach the database on a cookie
      expect(mockFindById).not.toHaveBeenCalled();
    });

    it('attaches user to req and calls next when Bearer header token is valid', async () => {
      const token = signToken({ userId: fakeUser._id });
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: {}, headers: { authorization: `Bearer ${token}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(req.user).toBe(fakeUser);
      expect(next).toHaveBeenCalledTimes(1);
    });

    // BE-009 — INVERTED. This used to assert "prefers cookie over Bearer header when both
    // present", which is the precise reason the mobile app was authenticating by cookie
    // without anyone intending it: React Native's OkHttp keeps a disk-persisted cookie jar
    // (OkHttpClientProvider.kt wires ReactCookieJarContainer by default), the backend set a
    // cookie on every /auth/refresh, and this preference then made the app's own Bearer
    // header decorative. Now the explicit credential wins and the ambient one is ignored.
    it('IGNORES the cookie and uses the Bearer header when both are present', async () => {
      const cookieToken  = signToken({ userId: 'cookie-user' });
      const bearerToken  = signToken({ userId: 'bearer-user' });
      const bearerUser   = { _id: 'bearer-user', deletedAt: null };
      mockSelect.mockResolvedValue(bearerUser);

      const req = {
        cookies: { [COOKIE_NAME]: cookieToken },
        headers: { authorization: `Bearer ${bearerToken}` },
      };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(mockFindById).toHaveBeenCalledWith('bearer-user');
      expect(mockFindById).not.toHaveBeenCalledWith('cookie-user');
      expect(req.user).toBe(bearerUser);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('returns 401 when user is not found in DB', async () => {
      const token = signToken({ userId: 'ghost-user' });
      mockSelect.mockResolvedValue(null);

      const req  = { cookies: {}, headers: { authorization: `Bearer ${token}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found or deactivated' });
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 for a soft-deleted user (deletedAt set)', async () => {
      const token       = signToken({ userId: 'deleted-user' });
      const deletedUser = { _id: 'deleted-user', deletedAt: new Date() };
      mockSelect.mockResolvedValue(deletedUser);

      const req  = { cookies: {}, headers: { authorization: `Bearer ${token}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('excludes encrypted token blobs from the DB projection', async () => {
      const token = signToken({ userId: fakeUser._id });
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: {}, headers: { authorization: `Bearer ${token}` } };
      await authMiddleware(req, buildRes(), jest.fn());

      // Verify -spotifyToken etc. are excluded
      const selectArg = mockSelect.mock.calls[0][0];
      expect(selectArg).toContain('-spotifyToken');
      expect(selectArg).toContain('-youtubeMusicToken');
      expect(selectArg).toContain('-wearableToken');
    });
  });

  describe('connect token (?ct=) and removal of raw ?token= — audit F1', () => {
    const { signConnectToken } = require('../app/utils/jwt');
    const fakeUser = { _id: 'ct-user', deletedAt: null };

    it('authenticates via a valid oauth-connect ?ct= token', async () => {
      const ct = signConnectToken('ct-user');
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: {}, headers: {}, query: { ct }, path: '/api/integrations/garmin/connect' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(req.user).toBe(fakeUser);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('rejects a valid ?ct= presented on a NON-connect route (scope) with 401 and no DB lookup', async () => {
      const ct = signConnectToken('ct-user');

      const req  = { cookies: {}, headers: {}, query: { ct }, path: '/api/integrations/spotify/token' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid token scope' });
      expect(mockFindById).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it('accepts a ?ct= on a connect path with a TRAILING SLASH (Express routes it) [F6]', async () => {
      const ct = signConnectToken('ct-user');
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: {}, headers: {}, query: { ct }, path: '/api/integrations/spotify/connect/' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(req.user).toBe(fakeUser);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('accepts a ?ct= on a MIXED-CASE connect path (Express is case-insensitive) [F6]', async () => {
      const ct = signConnectToken('ct-user');
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: {}, headers: {}, query: { ct }, path: '/api/integrations/Spotify/Connect' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(req.user).toBe(fakeUser);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('prefers a valid ?ct= over an ambient cookie (a mobile connect must NOT adopt the phone browser session)', async () => {
      // Repro of the on-device bug: the system browser carried a stale kokonada_token
      // cookie for a since-deleted account. The connect token is authoritative — the
      // request must authenticate as the ct owner, never the ambient cookie's user.
      const ct          = signConnectToken('ct-user');
      const staleCookie = signToken({ userId: 'stale-browser-user' });
      mockSelect.mockResolvedValue(fakeUser);

      const req  = { cookies: { [COOKIE_NAME]: staleCookie }, headers: {}, query: { ct }, path: '/api/integrations/spotify/connect' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(mockFindById).toHaveBeenCalledWith('ct-user');     // NOT 'stale-browser-user'
      expect(req.user).toBe(fakeUser);
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it('rejects a normal session token presented as ?ct= (wrong purpose)', async () => {
      const sessionTok = signToken({ userId: 'ct-user' });

      const req  = { cookies: {}, headers: {}, query: { ct: sessionTok }, path: '/api/integrations/spotify/connect' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid token purpose' });
      expect(next).not.toHaveBeenCalled();
    });

    it('no longer accepts the raw session JWT via the ?token= query param', async () => {
      const sessionTok = signToken({ userId: 'ct-user' });

      const req  = { cookies: {}, headers: {}, query: { token: sessionTok } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });
  // RA-8 (#320): the mobile client tells an auth verdict from a route's own 401 by the absence of a
  // `code`, so every auth-middleware 401 body is pinned exactly. These two were not.
  describe('every 401 body is exact, and carries no code (RA-8)', () => {
    it('a revoked token answers exactly {error:"Token revoked"}, with no DB lookup', async () => {
      mockIsRevoked.mockResolvedValueOnce(true);
      const req  = { cookies: {}, headers: { authorization: `Bearer ${signToken({ userId: 'user-123' })}` } };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Token revoked' });
      expect(next).not.toHaveBeenCalled();
      expect(mockFindById).not.toHaveBeenCalled();
    });

    it('a ?ct= that does not verify answers exactly {error:"Invalid or expired token"}', async () => {
      const req  = { cookies: {}, headers: {}, query: { ct: 'not.a.jwt' }, path: '/api/integrations/spotify/connect' };
      const res  = buildRes();
      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();
    });
  });
});
