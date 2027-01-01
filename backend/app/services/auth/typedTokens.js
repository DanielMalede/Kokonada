'use strict';

// Typed tokens (seam SM-4; docs/contracts/http.md § Tokens). Every JWT is HS256 with a `typ` claim, and a token
// of one type is never accepted as another.
//
// Key separation, not just a claim: an `access` token is signed with JWT_SECRET, so the legacy verifier
// (utils/jwt.verifyToken, used by middleware/auth.js and the socket handshake) keeps accepting it. Every other
// type is signed with a key derived from JWT_SECRET and its type, so that legacy verifier refuses a `reset`,
// `offer`, `erase`, … token outright — no route that predates typing can be opened with one — and a token can
// never be re-labelled to another type without the secret.
//
// Legacy tokens minted before typing carry no `typ`: an untyped token with no `purpose` is an access token while
// LEGACY_UNTYPED_ACCESS holds (track 6 flips it); `purpose:'oauth-connect'` is `connect` and
// `purpose:'oauth-state'` is `oauth_state` (utils/jwt.js), so neither ever passes as access.
//
// Nothing here logs, and no error message carries a token.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { verifyToken } = require('../../utils/jwt');
const { VOCAB } = require('../../contracts/wire');

const TOKEN_TYPS = VOCAB.tokenTyp;
const LEGACY_UNTYPED_ACCESS = true;
const VERIFY_OPTS = { algorithms: ['HS256'] };
const RESERVED_CLAIMS = ['typ', 'purpose', 'exp', 'iat', 'nbf', 'jti'];
const LEGACY_PURPOSE_TYP = Object.freeze({ 'oauth-connect': 'connect', 'oauth-state': 'oauth_state' });

class TypedTokenError extends Error {
  constructor(code) {
    super(`token refused: ${code}`);
    this.name = 'TypedTokenError';
    this.code = code; // 'UNAUTHENTICATED' | 'WRONG_TOKEN_TYPE'
  }
}

function baseSecret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set');
  return s;
}

function keyFor(typ) {
  if (typ === 'access') return baseSecret();
  return crypto.createHmac('sha256', baseSecret()).update(`kokonada.jwt.typ.v1:${typ}`).digest();
}

function assertTyp(typ) {
  if (!TOKEN_TYPS.includes(typ)) throw new TypeError(`unknown token typ: ${String(typ)}`);
}

function signTyped(typ, claims, ttlSec) {
  assertTyp(typ);
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) throw new TypeError('claims must be an object');
  for (const k of RESERVED_CLAIMS) {
    if (Object.prototype.hasOwnProperty.call(claims, k)) throw new TypeError(`claims may not set ${k}`);
  }
  if (!Number.isInteger(ttlSec) || ttlSec <= 0) throw new TypeError('ttlSec must be a positive integer');
  return jwt.sign({ ...claims, typ }, keyFor(typ), {
    algorithm: 'HS256',
    expiresIn: ttlSec,
    jwtid: crypto.randomUUID(),
  });
}

const refuse = (code) => new TypedTokenError(code);
const badSignature = (err) => err && err.name === 'JsonWebTokenError' && err.message === 'invalid signature';

// The type a token signed with the base secret really is, or null.
function baseTyp(payload, legacyUntypedAccess) {
  if (payload.typ === 'access') return 'access';
  if (payload.typ !== undefined) return null; // only access lives on the base key
  if (payload.purpose === undefined) return legacyUntypedAccess ? 'access' : null;
  return Object.prototype.hasOwnProperty.call(LEGACY_PURPOSE_TYP, payload.purpose)
    ? LEGACY_PURPOSE_TYP[payload.purpose]
    : null;
}

// Finds the one key that verifies the token and the type it proves. Throws UNAUTHENTICATED when none does,
// when the token expired, or when its typ does not match its key.
function identify(token, legacyUntypedAccess) {
  if (typeof token !== 'string' || token.length === 0) throw refuse('UNAUTHENTICATED');
  try {
    const payload = verifyToken(token);
    const typ = baseTyp(payload, legacyUntypedAccess);
    if (!typ) throw refuse('UNAUTHENTICATED');
    return { typ, claims: payload };
  } catch (err) {
    if (err instanceof TypedTokenError) throw err;
    if (!badSignature(err)) throw refuse('UNAUTHENTICATED');
  }
  for (const typ of TOKEN_TYPS) {
    if (typ === 'access') continue;
    let payload;
    try {
      payload = jwt.verify(token, keyFor(typ), VERIFY_OPTS);
    } catch (err) {
      if (badSignature(err)) continue;
      throw refuse('UNAUTHENTICATED');
    }
    if (payload.typ !== typ) throw refuse('UNAUTHENTICATED');
    return { typ, claims: payload };
  }
  throw refuse('UNAUTHENTICATED');
}

// → { typ, claims }. Throws TypedTokenError: UNAUTHENTICATED (not a valid token of any type) or
// WRONG_TOKEN_TYPE (a valid token whose type is not allowed here).
function verifyTyped(token, allowedTyps, { legacyUntypedAccess = LEGACY_UNTYPED_ACCESS } = {}) {
  if (!Array.isArray(allowedTyps) || allowedTyps.length === 0) throw new TypeError('allowedTyps must be a non-empty array');
  allowedTyps.forEach(assertTyp);
  const found = identify(token, legacyUntypedAccess);
  if (!allowedTyps.includes(found.typ)) throw refuse('WRONG_TOKEN_TYPE');
  return found;
}

module.exports = { TOKEN_TYPS, LEGACY_UNTYPED_ACCESS, TypedTokenError, signTyped, verifyTyped };
