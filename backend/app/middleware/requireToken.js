'use strict';

// requireToken(...typs) — the route guard for typed tokens (seam SM-4; docs/contracts/http.md § Tokens).
// Reads `Authorization: Bearer` only (never a cookie, never ?ct=). Answers in the new-route shape:
// 401 { code: 'UNAUTHENTICATED' } for a missing, invalid, expired or revoked token or an unknown or deleted
// user; 403 { code: 'WRONG_TOKEN_TYPE' } for a valid token of a type this route does not accept. Any other
// failure (a database error) goes to next(err) and becomes a 5xx, never a 401 (RA-1).
// On success: req.user (without its token blobs) and req.auth = { typ, jti, exp, claims }.
// The `ep` / authEpoch and device checks are track 6's; this seam does not add them.

const { verifyTyped, TypedTokenError, TOKEN_TYPS } = require('../services/auth/typedTokens');
const { isRevoked } = require('../utils/tokenDenylist');
const User = require('../models/User');
const { USER_PROJECTION } = require('./auth');

const deny = (res, status, code) => res.status(status).json({ code });

function requireToken(...typs) {
  if (typs.length === 0) throw new TypeError('requireToken needs at least one token typ');
  for (const t of typs) {
    if (!TOKEN_TYPS.includes(t)) throw new TypeError(`unknown token typ: ${String(t)}`);
  }
  const allowed = Object.freeze([...typs]);

  return async function requireTokenMiddleware(req, res, next) {
    try {
      const header = req.headers?.authorization;
      const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
      if (!token) return deny(res, 401, 'UNAUTHENTICATED');

      let found;
      try {
        found = verifyTyped(token, allowed);
      } catch (err) {
        if (err instanceof TypedTokenError) {
          return deny(res, err.code === 'WRONG_TOKEN_TYPE' ? 403 : 401, err.code);
        }
        throw err;
      }
      const { typ, claims } = found;

      if (claims.jti && (await isRevoked(claims.jti))) return deny(res, 401, 'UNAUTHENTICATED');

      const userId = claims.userId ?? claims.uid;
      if (!userId) return deny(res, 401, 'UNAUTHENTICATED');
      let user;
      try {
        user = await User.findById(userId).select(USER_PROJECTION);
      } catch (err) {
        if (err && err.name === 'CastError') return deny(res, 401, 'UNAUTHENTICATED');
        throw err;
      }
      if (!user || user.deletedAt) return deny(res, 401, 'UNAUTHENTICATED');

      req.user = user;
      req.auth = { typ, jti: claims.jti, exp: claims.exp, claims };
    } catch (err) {
      return next(err);
    }
    // Outside the try: a throw in a later handler is that handler's, never an auth answer.
    return next();
  };
}

module.exports = requireToken;
