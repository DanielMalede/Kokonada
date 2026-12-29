'use strict';

// Step-up (H-43, H-44; spec r12). For the first 24 hours after a sign-in from an installation the account did not
// know, a sensitive action (delete, export, a password or email change, linking or unlinking Google) also needs a
// 6-digit code sent to the account's email. A correct code gives a stepup token for that one action, for 5
// minutes, bound to the phone and the epoch; it is spent on use. Google accounts step up only export and delete.
//
// A step-up is demanded only while a mail can actually be delivered (services/mail isDeliverable): with no mail
// provider no code could ever arrive, and deletion must stay possible (Play, Art. 17). SEC-382-4: a session that
// sent no installation (no `did`) is not a known phone; it steps up like a new one, and its approval is bound to
// its own access token (`sid`, the access jti) since it has no phone to bind to.

const { verifyTyped, TypedTokenError, signTyped } = require('./typedTokens');
const { spendOnce } = require('../../utils/tokenDenylist');
const { userEpoch } = require('./epoch');
const devices = require('./devices');
const codes = require('./codes');
const mail = require('../mail');
const P = require('./params');

const ACTIONS = Object.freeze(['export', 'delete', 'password', 'email', 'google_link', 'google_unlink']);
const GOOGLE_ACTIONS = Object.freeze(['export', 'delete']);

const didOf = (req) => req.auth?.claims?.did ?? req.auth?.did ?? null;

// What an approval is bound to: the phone, or, with none, the access token it was asked under. Null when neither.
function bindingOf(req) {
  const did = didOf(req);
  if (did) return { did };
  const jti = req.auth?.jti;
  return typeof jti === 'string' && jti ? { sid: jti } : null;
}

function actionsFor(user) {
  return user.ssoProvider === 'password' ? ACTIONS : GOOGLE_ACTIONS;
}

async function needed(user, did, now = new Date()) {
  if (!mail.isDeliverable()) return false;
  if (!did) return true;
  return !(await devices.isKnown(user._id, did, now));
}

// H-43 → { status, body }.
async function requestCode(user, did, action, lang) {
  if (!actionsFor(user).includes(action)) return { status: 400, body: { code: 'BAD_REQUEST' } };
  if (!(await needed(user, did))) return { status: 202, body: {} };
  const issued = await codes.issue({ emailHash: codes.emailHash(user.email), purpose: 'step_up', action, userId: user._id });
  if (!issued.issued && issued.reason === 'SENDS_LIMITED') return { status: 429, body: { code: 'SENDS_LIMITED', retryAfterSec: issued.retryAfterSec } };
  if (issued.issued) await mail.send('code', { to: user.email, lang: lang === 'en' ? 'en' : 'he', vars: { purpose: 'step_up', code: issued.code } });
  return { status: 202, body: {} };
}

// H-44 → { status, body }.
// `binding` is bindingOf(req): { did } or { sid }.
async function verifyCode(user, binding, action, code) {
  if (!actionsFor(user).includes(action) || !binding) return { status: 400, body: { code: 'BAD_REQUEST' } };
  const r = await codes.verify({ emailHash: codes.emailHash(user.email), purpose: 'step_up', action, code });
  if (!r.ok) return { status: 400, body: { code: r.code, ...(r.triesLeft !== undefined ? { triesLeft: r.triesLeft } : {}) } };
  const bound = binding.did ? { did: binding.did } : { sid: binding.sid };
  const stepUpToken = signTyped('stepup', { userId: String(user._id), ep: userEpoch(user), ...bound, act: action }, P.STEPUP_TTL_S);
  return { status: 200, body: { stepUpToken } };
}

// Route guard after requireToken('access'): the X-Step-Up-Token header, when one is needed.
function requireStepUp(action) {
  if (!ACTIONS.includes(action)) throw new TypeError('unknown step-up action');
  return async function stepUpGate(req, res, next) {
    try {
      if (req.auth?.typ && req.auth.typ !== 'access') return next(); // the erase rules are the route's
      // An action this account can never step up (a Google account's password or email) is the route's to refuse.
      if (!actionsFor(req.user).includes(action)) return next();
      const did = didOf(req);
      if (!(await needed(req.user, did))) return next();
      const binding = bindingOf(req);
      if (!binding) return res.status(403).json({ code: 'STEP_UP_REQUIRED' });
      const presented = req.headers['x-step-up-token'];
      if (typeof presented !== 'string' || !presented) return res.status(403).json({ code: 'STEP_UP_REQUIRED' });
      let claims;
      try {
        ({ claims } = verifyTyped(presented, ['stepup']));
      } catch (e) {
        if (e instanceof TypedTokenError) return res.status(403).json({ code: 'STEP_UP_REQUIRED' });
        throw e;
      }
      const boundHere = binding.did ? claims.did === binding.did : (claims.did === undefined && claims.sid === binding.sid);
      const holds = claims.userId === String(req.user._id) && claims.act === action && boundHere
        && claims.ep === userEpoch(req.user) && claims.jti;
      // BE-922, BE-923: its one use, in one step and after every other check. One that cannot be marked throws (503): the code was right.
      if (!holds || !(await spendOnce(claims.jti, (claims.exp || 0) - Math.floor(Date.now() / 1000)))) return res.status(403).json({ code: 'STEP_UP_REQUIRED' });
    } catch (err) {
      return next(err);
    }
    return next();
  };
}

module.exports = { ACTIONS, GOOGLE_ACTIONS, didOf, bindingOf, needed, requestCode, verifyCode, requireStepUp };
