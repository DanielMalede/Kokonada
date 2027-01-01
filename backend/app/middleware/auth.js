const { verifyToken } = require('../utils/jwt');
const { isRevoked, spendOnce } = require('../utils/tokenDenylist');
const User = require('../models/User');
const { verifyTyped } = require('../services/auth/typedTokens');
const { epochHolds } = require('../services/auth/epoch');

// Accepts `Authorization: Bearer` ONLY (BE-009). The HTTP-only session cookie used to be
// read here first, and outranked the header when both were present — which meant an ambient
// credential a browser attaches by itself beat the one a client deliberately sent. Nothing
// issues that cookie any more and nothing reads it.
// Top-level OAuth "connect" navigations, which can send neither a header nor a body,
// authenticate with a short-lived single-use ?ct= connect token instead. (audit F1)
// RA-1 (#320): only a token that does not verify, and the explicit verdicts below, answer 401. Any
// other failure (a transient MongoDB error on the user lookup, a denylist write) goes to next(err) and
// becomes a 5xx: the mobile client ends a session on a 401 to a just-rotated token, never on a 5xx.
// The request user never carries an encrypted token blob. One projection, shared with
// middleware/requireToken.js (seam SM-4), so the token routes cannot drift from this one.
const USER_PROJECTION = (
  '-spotifyToken -youtubeMusicToken -wearableToken'
);

class TokenRejected extends Error {}
function verified(token) {
  try { return verifyToken(token); } catch { throw new TokenRejected(); }
}
// R-29 (BE-124): the Bearer path takes an access token and nothing else. A connect, oauth_state, reset, stepup,
// offer or erase token is refused here, whatever key or claim it carries.
function verifiedAccess(token) {
  try { return verifyTyped(token, ['access']).claims; } catch { throw new TokenRejected(); }
}

module.exports = async function authMiddleware(req, res, next) {
  try {
    let payload;
    let singleUse = false;

    // An explicit ?ct= connect token is AUTHORITATIVE and checked BEFORE the session
    // cookie/Bearer. A top-level OAuth "connect" navigation must authenticate as the
    // token's owner — never as whatever account a stale ambient browser cookie holds.
    // (On mobile the system browser often carries a leftover kokonada_token cookie from
    // prior web use; honoring it would fail on a deleted account, or worse, silently
    // link the WRONG user's Spotify.) (audit F1)
    if (typeof req.query?.ct === 'string') {
      // A connect token is scoped to the OAuth "connect" navigation it was minted
      // for. It must NEVER authenticate an arbitrary protected route — a ct leaked
      // to logs/history/Referer could otherwise drive any authenticated action, so
      // this HARD-FAILS (401) by design on every non-connect route. The match is
      // case-insensitive and tolerates a trailing slash because Express routes
      // /Spotify/Connect and .../connect/ to the same handler. (audit T2.4 / F6)
      const path = (req.path || req.originalUrl || '').split('?')[0];
      if (!/\/(spotify|youtube|garmin)\/connect\/?$/i.test(path)) {
        return res.status(401).json({ error: 'Invalid token scope' });
      }
      payload = verified(req.query.ct);
      if (payload.purpose !== 'oauth-connect') {
        return res.status(401).json({ error: 'Invalid token purpose' });
      }
      singleUse = true;
    } else {
      // BE-009 — BEARER ONLY. This used to read `req.cookies[COOKIE_NAME]` FIRST and fall
      // back to the header, so an ambient cookie the browser attaches by itself outranked
      // the credential the client deliberately sent. That made every state-changing route
      // reachable with nothing but a cookie, which is what a cross-site simple-request
      // write exploits. An explicit header is an act by a real client; a cookie is not.
      // The `?ct=` connect-token path above is untouched — a top-level OAuth navigation
      // can send neither header nor body and genuinely needs it.
      const header = req.headers.authorization;
      const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
      if (token) payload = verifiedAccess(token);
    }

    if (!payload) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Reject revoked sessions (logged out); a connect token's one use is taken below. (audit F7)
    // BE-915, when the denylist is silent: a session goes by its phone's row.
    const ifSilent = () => require('../services/auth/devices').sessionEnded(payload.userId, payload.did);
    if (!singleUse && payload.jti && (await isRevoked(payload.jti, { ifSilent }))) {
      return res.status(401).json({ error: 'Token revoked' });
    }

    // Exclude encrypted token blobs from the request user object
    const user = await User.findById(payload.userId).select(USER_PROJECTION);

    if (!user || user.deletedAt) {
      return res.status(401).json({ error: 'User not found or deactivated' });
    }

    // An access token from before the account's last "sign out everywhere" (D-10 authEpoch). The connect token
    // is single-use and 120 s, minted by an access route, so it carries no epoch of its own.
    if (!singleUse && !epochHolds(payload, user)) {
      return res.status(401).json({ error: 'Session revoked', code: 'SESSION_REVOKED' });
    }

    // The connect token's one use, so it can't be replayed from logs/history (audit F1): in one step, or 503 when it cannot be marked (BE-923).
    if (singleUse) {
      const ttl = payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : 120;
      if (!(await spendOnce(payload.jti, ttl))) return res.status(401).json({ error: 'Token revoked' });
    }

    req.user = user;
    // jti/exp enable logout revocation; did is the installation (Device.installationId) or null.
    req.auth = { jti: payload.jti, exp: payload.exp, did: singleUse ? null : (payload.did ?? null) };
  } catch (err) {
    if (err instanceof TokenRejected) return res.status(401).json({ error: 'Invalid or expired token' });
    return next(err);
  }
  // Outside the try: a throw in a later handler is that handler's, never an auth answer.
  return next();
};

module.exports.USER_PROJECTION = USER_PROJECTION;
