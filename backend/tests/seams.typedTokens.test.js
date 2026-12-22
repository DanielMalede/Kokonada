'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// Seam SM-4 — typed tokens (docs/contracts/http.md § Tokens). Every JWT carries a `typ`; a token of one type is
// never accepted as another. Until track 6 flips it, an access JWT minted before typing (no `typ`, no
// `purpose`) is still an access token. The two legacy purpose tokens map to their types (`connect`,
// `oauth_state`), so they can never pass as access either.

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { signToken, signConnectToken, signOauthState, verifyToken } = require('../app/utils/jwt');
const typed = require('../app/services/auth/typedTokens');

// The exact shape services/auth/tokenService.js signAccessToken mints today (not exported; the DB-backed
// issueSession path is exercised in seams.requireToken.test.js).
const signAccessToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '15m', jwtid: crypto.randomUUID() });

const ALL = ['access', 'connect', 'oauth_state', 'reset', 'stepup', 'offer', 'erase'];

function codeOf(fn) {
  try { fn(); } catch (e) { return e.code || e.message; }
  return 'NO_THROW';
}

describe('SM-4 services/auth/typedTokens.js', () => {
  it('knows exactly the contract token types', () => {
    expect([...typed.TOKEN_TYPS]).toEqual(ALL);
    expect(typed.LEGACY_UNTYPED_ACCESS).toBe(true);
  });

  describe('signTyped / verifyTyped round trip', () => {
    it.each(ALL)('a %s token verifies as itself, with its claims, a jti and the asked TTL', (typ) => {
      const token = typed.signTyped(typ, { userId: 'u1', sid: 's1' }, 300);
      const { typ: got, claims } = typed.verifyTyped(token, [typ]);
      expect(got).toBe(typ);
      expect(claims.typ).toBe(typ);
      expect(claims.userId).toBe('u1');
      expect(claims.sid).toBe('s1');
      expect(typeof claims.jti).toBe('string');
      expect(claims.exp - claims.iat).toBe(300);
      expect(jwt.decode(token, { complete: true }).header.alg).toBe('HS256');
    });

    it.each(ALL.flatMap((a) => ALL.filter((b) => b !== a).map((b) => [a, b])))(
      'a %s token is refused where only %s is allowed (WRONG_TOKEN_TYPE)', (typ, allowed) => {
        const token = typed.signTyped(typ, { userId: 'u1' }, 60);
        expect(codeOf(() => typed.verifyTyped(token, [allowed]))).toBe('WRONG_TOKEN_TYPE');
      },
    );

    it('accepts a token whose type is any of the allowed ones', () => {
      const offer = typed.signTyped('offer', { userId: 'u1' }, 60);
      expect(typed.verifyTyped(offer, ['offer', 'access']).typ).toBe('offer');
    });
  });

  describe('a reset token never passes as an access token', () => {
    const reset = () => typed.signTyped('reset', { userId: 'u1' }, 600);

    it('verifyTyped refuses it for access', () => {
      expect(codeOf(() => typed.verifyTyped(reset(), ['access']))).toBe('WRONG_TOKEN_TYPE');
    });

    it.each(ALL.filter((t) => t !== 'access'))(
      'the legacy verifier (middleware/auth.js, the socket handshake) refuses a %s token outright', (typ) => {
        const token = typed.signTyped(typ, { userId: 'u1' }, 600);
        expect(() => verifyToken(token)).toThrow(jwt.JsonWebTokenError);
      },
    );

    it('a typed access token still passes the legacy verifier, so existing routes keep working', () => {
      const token = typed.signTyped('access', { userId: 'u1' }, 600);
      expect(verifyToken(token).userId).toBe('u1');
    });
  });

  describe('legacy tokens (until track 6 flips LEGACY_UNTYPED_ACCESS)', () => {
    it('an untyped access JWT from tokenService and from utils/jwt is access', () => {
      expect(typed.verifyTyped(signAccessToken('u1'), ['access']).typ).toBe('access');
      expect(typed.verifyTyped(signToken({ userId: 'u1' }), ['access']).typ).toBe('access');
    });

    it('with the legacy path off, an untyped access JWT is refused', () => {
      expect(codeOf(() => typed.verifyTyped(signAccessToken('u1'), ['access'], { legacyUntypedAccess: false })))
        .toBe('UNAUTHENTICATED');
    });

    it('the legacy connect token is a connect token, never access', () => {
      const ct = signConnectToken('u1');
      expect(codeOf(() => typed.verifyTyped(ct, ['access']))).toBe('WRONG_TOKEN_TYPE');
      expect(typed.verifyTyped(ct, ['connect']).typ).toBe('connect');
    });

    it('the legacy OAuth state is an oauth_state token, never access', () => {
      const st = signOauthState('u1', 'spotify');
      expect(codeOf(() => typed.verifyTyped(st, ['access']))).toBe('WRONG_TOKEN_TYPE');
      expect(typed.verifyTyped(st, ['oauth_state']).typ).toBe('oauth_state');
    });

    it('an untyped token with an unknown purpose is refused', () => {
      const t = jwt.sign({ userId: 'u1', purpose: 'something' }, process.env.JWT_SECRET, { expiresIn: 60 });
      expect(codeOf(() => typed.verifyTyped(t, ['access']))).toBe('UNAUTHENTICATED');
    });
  });

  describe('refusals', () => {
    it('a token on the base secret that claims a non-access typ is refused (the typ must match its key)', () => {
      const forged = jwt.sign({ userId: 'u1', typ: 'reset' }, process.env.JWT_SECRET, { expiresIn: 60 });
      expect(codeOf(() => typed.verifyTyped(forged, ['reset']))).toBe('UNAUTHENTICATED');
      expect(codeOf(() => typed.verifyTyped(forged, ['access']))).toBe('UNAUTHENTICATED');
    });

    it('an expired token is UNAUTHENTICATED', () => {
      const t = jwt.sign({ userId: 'u1', typ: 'access', exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
      expect(codeOf(() => typed.verifyTyped(t, ['access']))).toBe('UNAUTHENTICATED');
    });

    it('another secret, a tampered body, alg none and garbage are UNAUTHENTICATED', () => {
      const other = jwt.sign({ userId: 'u1', typ: 'access' }, 'another-secret', { expiresIn: 60 });
      const good = typed.signTyped('access', { userId: 'u1' }, 60);
      const [h, , s] = good.split('.');
      const body = Buffer.from(JSON.stringify({ userId: 'u2', typ: 'access', exp: 9999999999 })).toString('base64url');
      const none = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${body}.`;
      const hs512 = jwt.sign({ userId: 'u1', typ: 'access' }, process.env.JWT_SECRET, { algorithm: 'HS512', expiresIn: 60 });
      for (const t of [other, `${h}.${body}.${s}`, none, hs512, 'garbage', '', null, undefined, 42]) {
        expect([t, codeOf(() => typed.verifyTyped(t, ['access']))]).toEqual([t, 'UNAUTHENTICATED']);
      }
    });

    it('a refusal never carries the token in its message', () => {
      const t = typed.signTyped('reset', { userId: 'u1' }, 60);
      try { typed.verifyTyped(t, ['access']); } catch (e) {
        expect(String(e.message)).not.toContain(t);
        expect(String(e.stack)).not.toContain(t);
      }
    });
  });

  describe('programmer errors throw at once', () => {
    it.each([
      ['an unknown typ', () => typed.signTyped('refresh', { userId: 'u1' }, 60)],
      ['a claims object that sets typ', () => typed.signTyped('access', { userId: 'u1', typ: 'reset' }, 60)],
      ['a claims object that sets exp', () => typed.signTyped('access', { userId: 'u1', exp: 1 }, 60)],
      ['a claims object that sets jti', () => typed.signTyped('access', { userId: 'u1', jti: 'x' }, 60)],
      ['a claims object that sets purpose', () => typed.signTyped('access', { userId: 'u1', purpose: 'oauth-connect' }, 60)],
      ['claims that are not an object', () => typed.signTyped('access', 'u1', 60)],
      ['a zero TTL', () => typed.signTyped('access', { userId: 'u1' }, 0)],
      ['a negative TTL', () => typed.signTyped('access', { userId: 'u1' }, -5)],
      ['a fractional TTL', () => typed.signTyped('access', { userId: 'u1' }, 1.5)],
      ['a string TTL', () => typed.signTyped('access', { userId: 'u1' }, '15m')],
      ['no allowed types', () => typed.verifyTyped('x', [])],
      ['an unknown allowed type', () => typed.verifyTyped('x', ['refresh'])],
      ['allowed types that are not an array', () => typed.verifyTyped('x', 'access')],
    ])('%s', (_label, fn) => {
      expect(fn).toThrow(TypeError);
    });
  });

  it('each token has a fresh jti', () => {
    const jtis = new Set(Array.from({ length: 20 }, () => typed.verifyTyped(typed.signTyped('offer', { userId: 'u' }, 60), ['offer']).claims.jti));
    expect(jtis.size).toBe(20);
  });

  it('per-type keys are derived from JWT_SECRET at call time', () => {
    const before = typed.signTyped('erase', { userId: 'u1' }, 60);
    const saved = process.env.JWT_SECRET;
    process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    try {
      expect(codeOf(() => typed.verifyTyped(before, ['erase']))).toBe('UNAUTHENTICATED');
    } finally {
      process.env.JWT_SECRET = saved;
    }
    expect(typed.verifyTyped(before, ['erase']).typ).toBe('erase');
  });
});
