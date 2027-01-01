'use strict';

// requireToken(...typs) — the route guard for typed tokens (seam SM-4; docs/contracts/http.md § Tokens).
// Reads `Authorization: Bearer` only (never a cookie, never ?ct=). Answers in the new-route shape:
// 401 { code: 'UNAUTHENTICATED' } for a missing, invalid, expired or revoked token or an unknown or deleted
// user; 403 { code: 'WRONG_TOKEN_TYPE' } for a valid token of a type this route does not accept. Any other
// failure (a database error) goes to next(err) and becomes a 5xx, never a 401 (RA-1).
// On success: req.user (without its token blobs) and req.auth = { typ, jti, exp, claims }.
// BE-483: only an `erase` token learns that its account is gone, 404 { code: 'ACCOUNT_GONE' }: the phone's outbox then has nothing
// left to send. Its signature is checked first, so nobody who does not hold a token of the account learns whether it exists.
// Track 6: access, offer and stepup tokens must carry the account's current epoch (401 SESSION_REVOKED).

const { verifyTyped, TypedTokenError, TOKEN_TYPS } = require('../services/auth/typedTokens');
const { isRevoked } = require('../utils/tokenDenylist');
const User = require('../models/User');
const { USER_PROJECTION } = require('./auth');
const { epochHolds } = require('../services/auth/epoch');

// The types bound to the account epoch (http.md § Tokens: access, offer and stepup carry `ep`). An erase token
// carries none: it survives a token refresh and an epoch bump (OPEN-06); its own rule is the device's current
// eraseJti on a device that is not revoked (SEC-382-10: a phone signed out by another phone loses it).
const EPOCH_BOUND = new Set(['access', 'offer', 'stepup']);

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

      // The deletion revokes the erase token it came with (H-47), and its retry carries that one: it is still told the account is gone.
      // BE-915, when the denylist is silent: an erase token goes by its Device row below, any other by its phone's.
      const ifSilent = () => (typ === 'erase' ? false : require('../services/auth/devices').sessionEnded(claims.userId ?? claims.uid, claims.did));
      const revoked = Boolean(claims.jti) && (await isRevoked(claims.jti, { ifSilent }));
      if (revoked && typ !== 'erase') return deny(res, 401, 'UNAUTHENTICATED');

      const userId = claims.userId ?? claims.uid;
      if (!userId) return deny(res, 401, 'UNAUTHENTICATED');
      let user;
      try {
        user = await User.findById(userId).select(USER_PROJECTION);
      } catch (err) {
        if (err && err.name === 'CastError') return deny(res, 401, 'UNAUTHENTICATED');
        throw err;
      }
      if (!user && typ === 'erase') {
        await require('../models/Device').deleteMany({ userId }).catch(() => {}); // BE-921: a row the deletion could not take
        return deny(res, 404, 'ACCOUNT_GONE');
      }
      if (!user || user.deletedAt || revoked) return deny(res, 401, 'UNAUTHENTICATED');
      if (EPOCH_BOUND.has(typ) && !epochHolds(claims, user)) return deny(res, 401, 'SESSION_REVOKED');
      // BE-845: a plain sign-out (H-53) moves no epoch; an offer token dies with the phone it names (`did`).
      if (typ === 'offer' && (await require('../services/auth/devices').phoneSignedOut(userId, claims.did))) {
        return deny(res, 401, 'SESSION_REVOKED');
      }
      // H-45: an erase token works only while it is its device's current one (a newer one replaces it).
      if (typ === 'erase' && !(await require('../services/auth/devices').eraseTokenCurrent(claims))) {
        return deny(res, 401, 'UNAUTHENTICATED');
      }

      req.user = user;
      req.auth = { typ, jti: claims.jti, exp: claims.exp, claims };
    } catch (err) {
      return next(err);
    }
    // Outside the try: a throw in a later handler is that handler's, never an auth answer.
    return next();
  };
}

// OPEN-06: after requireToken(..., 'erase'), an erase token may delete (a moment, H-08; the account, H-47) only
// from the account's active device while it is signed in (a plain sign-out, H-53, ends that: BE-824), and for the account only once that device is known (24 h, P-27). A withdrawal
// (H-25) needs neither: it uses requireToken alone. Any other token type passes through untouched.
function eraseDeviceGate({ known = false } = {}) {
  return async function eraseDeviceGateMiddleware(req, res, next) {
    try {
      if (req.auth?.typ !== 'erase') return next();
      const devices = require('../services/auth/devices');
      const { userId, did } = req.auth.claims;
      const allowed = (await devices.isActive(userId, did)) && (!known || (await devices.isKnown(userId, did)));
      if (!allowed) return deny(res, 403, 'NOT_ALLOWED');
    } catch (err) {
      return next(err);
    }
    return next();
  };
}

module.exports = requireToken;
module.exports.eraseDeviceGate = eraseDeviceGate;
