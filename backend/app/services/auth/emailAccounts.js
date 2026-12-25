'use strict';

// Email and password accounts (docs/contracts/http.md H-30…H-37; dev-spec "חשבון עם מייל וסיסמה (2026-12-10)").
// Each flow answers { status, body } for the controller. The rules:
// - signup always answers 202 {} and does the same work on both paths (an argon2 hash, one mail call); no token
//   before the code is verified. An email with an account gets the "already has an account" mail instead.
// - a verified signup or a reset replaces an unverified password identity (pre-account hijack, security F12).
// - login refuses an unverified account only after the password checked out (403 UNVERIFIED), and sends a code.
// - a reset token is single use and never a session: it carries the epoch it was issued at, and the confirm
//   moves the epoch, so a second use finds a stale epoch.
// Nothing here logs an email, a code, a token or a password.

const argon2 = require('argon2');
const User = require('../../models/User');
const Identity = require('../../models/Identity');
const passwordAuth = require('./passwordAuth');
const { checkPassword } = require('./passwordPolicy');
const codes = require('./codes');
const devices = require('./devices');
const sessions = require('./sessions');
const loginThrottle = require('./loginThrottle');
const { bumpEpoch, userEpoch } = require('./epoch');
const { signTyped } = require('./typedTokens');
const { revoke } = require('../../utils/tokenDenylist');
const mail = require('../mail');
const P = require('./params');

const out = (status, body = {}) => ({ status, body });
const err = (status, code, extra = {}) => out(status, { code, ...extra });
const LANGS = ['he', 'en'];
const langOf = (l) => (LANGS.includes(l) ? l : 'he');

const hashPassword = (pw) => argon2.hash(pw, passwordAuth.hashOptions());
const { isVerified, isPendingSignup } = require('./verifiedFlag');
const { claimOrphanUser } = require('./squatter');

const passwordIdentity = (email) => Identity.findOne({ provider: 'password', providerUserId: email });

async function mailCode(to, purpose, code, lang) {
  await mail.send('code', { to, lang: langOf(lang), vars: { purpose, code } });
}

// The answer to a code send: 202 when made or held back by the 30 s cooldown, 429 when the hour's sends are spent.
function sendAnswer(issued) {
  if (!issued.issued && issued.reason === 'SENDS_LIMITED') return err(429, 'SENDS_LIMITED', { retryAfterSec: issued.retryAfterSec });
  return out(202, {});
}

// Issues a code and mails it when `to` is given; with no recipient the row and the limits are the same.
async function issueAndMail({ email, purpose, userId = null, to = null, lang }) {
  const issued = await codes.issue({ emailHash: codes.emailHash(email), purpose, userId });
  if (issued.issued && to) await mailCode(to, purpose, issued.code, lang);
  return issued;
}

// Installation (H-31): when present it must verify, signed for this sign-in's `account` (devices.js signedText). It cannot
// be demanded yet (SEC-BP-5): the apps in the field before v3 send none, and nothing a request says about its own version
// proves it is one of them. So a sign-in without it is bound to no phone: no erase token, a step-up like a new phone's, and
// where the account has an active phone its owner is told by mail.
const NO_PHONE = Object.freeze({ ok: true, none: true });

// → the verified installation, NO_PHONE when none was sent, or null when it does not hold. It changes nothing but the nonce.
async function checkInstallation(user, installation, account) {
  if (installation === undefined || installation === null) return NO_PHONE;
  const verified = await devices.verifyInstallation(user, installation, { purpose: 'sign_in', account });
  return verified.ok ? verified : null;
}

// → { did, ep }; with NO_PHONE { did: null }.
async function bindVerified(user, verified) {
  if (!verified.none) return devices.activate(user, verified);
  const active = (await User.findById(user._id))?.activeDeviceId;
  if (active && user.email) await mail.send('sign_in_without_phone', { to: user.email, vars: { at: new Date().toISOString() } });
  return { did: null, ep: undefined };
}

// → as bindVerified, or null when the installation does not hold.
async function bindInstallation(user, installation, account) {
  const verified = await checkInstallation(user, installation, account);
  return verified && bindVerified(user, verified);
}

// ── H-30 ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A signup younger than this may be between its two writes (User, then Identity): never taken as an orphan.
const ORPHAN_MIN_AGE_MS = 60 * 1000;

// RA-16 and RA-32: the pending User of a signup. On a duplicate key (a User of the address exists) → null, after
// looking at why: a User with an Identity is a concurrent signup that won (RA-16); one with none is an orphan. A
// pending orphan older than ORPHAN_MIN_AGE_MS is taken and the signup goes on (one retry); a younger one may be a
// signup in flight and stays; one that is not a pending signup is a real account of some kind and stays too, reported as
// one fixed line (no address), because a silent 202 that sends no mail, forever, is the worst answer.
async function createPendingUser(email, signupPendingAt, retried = false) {
  try {
    return await User.create({ ssoProvider: 'password', ssoId: email, email, emailVerified: false, signupPendingAt });
  } catch (e) {
    if (!(e && e.code === 11000)) throw e;
    if (retried) return null;
    const existing = await User.findOne({ ssoProvider: 'password', ssoId: email }).select('signupPendingAt emailVerified').lean();
    if (!existing) return null;
    if (await Identity.exists({ provider: 'password', userId: existing._id })) return null;
    if (!isPendingSignup(existing)) {
      console.error('[auth] signup met an orphan password account that is not a pending signup');
      return null;
    }
    const cutoff = new Date(signupPendingAt.getTime() - ORPHAN_MIN_AGE_MS);
    if (!(await claimOrphanUser(existing._id, email, cutoff))) return null;
    return createPendingUser(email, signupPendingAt, true);
  }
}

async function signup({ email: raw, password, lang } = {}) {
  const email = passwordAuth.normalizeEmail(raw);
  if (!email) return err(400, 'INVALID_EMAIL');
  if (checkPassword(password, email)) return err(400, 'WEAK_PASSWORD');
  const passwordHash = await hashPassword(password); // the same cost on every path

  const identity = await passwordIdentity(email);
  if (identity && isVerified(identity)) {
    await mail.send('account_exists', { to: email, lang: langOf(lang), vars: { provider: 'password' } });
    return out(202, {});
  }
  const other = await User.findOne({ email, ssoProvider: { $ne: 'password' }, deletedAt: null }).select('ssoProvider').lean();
  if (other) {
    await mail.send('account_exists', { to: email, lang: langOf(lang), vars: { provider: other.ssoProvider === 'google' ? 'google' : 'other' } });
    return out(202, {});
  }

  let userId;
  if (identity) {
    userId = identity.userId;
    // SEC-382-2: a re-signup NEVER changes the password of an unverified identity, and H-31 checks the password,
    // so a second signup can never take the address. It only sends a code again, under the same limits; the owner
    // who forgot the password resets it.
    return sendAnswer(await issueAndMail({ email, purpose: 'signup', userId, to: email, lang }));
  }

  // SEC-382-1: the positive marker of a signup that is not verified yet, on both documents.
  const signupPendingAt = new Date();
  const user = await createPendingUser(email, signupPendingAt);
  if (!user) return out(202, {}); // a concurrent signup of the same email won, or an orphan the signup reported
  try {
    await Identity.create({ userId: user._id, provider: 'password', providerUserId: email, email, passwordHash, emailVerified: false, signupPendingAt });
  } catch (e) {
    await User.deleteOne({ _id: user._id });
    if (e && e.code === 11000) return out(202, {}); // a concurrent signup of the same email won
    throw e;
  }
  userId = user._id;
  return sendAnswer(await issueAndMail({ email, purpose: 'signup', userId, to: email, lang }));
}

// ── H-31 ─────────────────────────────────────────────────────────────────────────────────────────────────────

// SEC-382-2 (H-31 amended): the body carries the password. It is checked against the identity (argon2, one verify on
// every path) BEFORE the code is spent, anything is marked verified or a session issued; a wrong or missing password
// answers and counts exactly as a wrong code (codes.verify `accept`).
async function passwordHolds(identity, password) {
  const usable = typeof password === 'string' && password.length > 0 && password.length <= P.PASSWORD_MAX;
  const hash = identity?.passwordHash || await passwordAuth.dummyHash();
  const ok = usable ? await argon2.verify(hash, password).catch(() => false) : false;
  return Boolean(identity?.passwordHash) && ok;
}

async function verify({ email: raw, code, password, purpose, installation } = {}) {
  if (purpose !== 'signup') return err(400, 'BAD_REQUEST');
  const email = passwordAuth.normalizeEmail(raw);
  if (!email) return err(400, 'CODE_EXPIRED');
  const identity = await passwordIdentity(email);
  const user = identity ? await User.findById(identity.userId) : null;
  const accept = await passwordHolds(identity, password);
  const r = await codes.verify({ emailHash: codes.emailHash(email), purpose: 'signup', code, accept });
  if (!r.ok) return err(400, r.code, r.triesLeft !== undefined ? { triesLeft: r.triesLeft } : {});
  if (!identity || !user || user.deletedAt) return err(400, 'CODE_EXPIRED');
  const now = new Date();
  // RA-27 (SEC-382-13): the User FIRST, in one guarded write. A provider sign-in that claims this pending signup
  // (services/auth/squatter.js) deletes the User under its pending marker; whichever write comes first wins. If the
  // claim won, nothing is left to verify (CODE_EXPIRED); if this did, the claim finds a verified User and answers
  // 409. The Identity follows, which the claim can no longer reach.
  const verified = await User.findOneAndUpdate(
    { _id: user._id, deletedAt: null },
    { $set: { emailVerified: true, emailVerifiedAt: now }, $unset: { signupPendingAt: 1 } },
    { new: true },
  );
  if (!verified) return err(400, 'CODE_EXPIRED');
  await Identity.updateOne({ _id: identity._id }, { $set: { emailVerified: true }, $unset: { signupPendingAt: 1 } });
  const bound = await bindInstallation(verified, installation, `password:${email}`);
  if (!bound) return err(400, 'BAD_REQUEST');
  const fresh = await User.findById(user._id);
  return out(200, await sessions.issueFor(fresh, { did: bound.did, ep: bound.ep ?? userEpoch(fresh) }));
}

// ── H-32 ─────────────────────────────────────────────────────────────────────────────────────────────────────

async function resend({ email: raw, purpose, lang } = {}) {
  if (purpose !== 'signup' && purpose !== 'reset') return err(400, 'BAD_REQUEST');
  if (purpose === 'reset') return resetRequest({ email: raw, lang });
  const email = passwordAuth.normalizeEmail(raw);
  if (!email) return out(202, {});
  const identity = await passwordIdentity(email);
  const pending = identity && !isVerified(identity);
  const issued = await issueAndMail({ email, purpose: 'signup', userId: pending ? identity.userId : null, to: pending ? email : null, lang });
  return sendAnswer(issued);
}

// ── H-33 ─────────────────────────────────────────────────────────────────────────────────────────────────────

async function login({ email: raw, password, installation } = {}, { ip } = {}) {
  const email = passwordAuth.normalizeEmail(raw);
  const eh = codes.emailHash(email || '');
  const gate = await loginThrottle.check({ emailHash: eh, ip });
  if (!gate.ok) return err(429, 'RATE_LIMITED', { retryAfterSec: gate.retryAfterSec });

  const result = await passwordAuth.login({ email: raw, password });
  if (!result.ok) {
    await loginThrottle.fail({ emailHash: eh, ip });
    return err(401, 'INVALID_CREDENTIALS');
  }
  const user = result.user;
  const identity = await passwordIdentity(email);
  if (!isVerified(identity)) {
    await issueAndMail({ email, purpose: 'signup', userId: user._id, to: email });
    return err(403, 'UNVERIFIED');
  }
  const bound = await bindInstallation(user, installation, `password:${email}`);
  if (!bound) return err(400, 'BAD_REQUEST');
  await loginThrottle.succeed({ emailHash: eh, ip });
  const fresh = await User.findById(user._id);
  return out(200, await sessions.issueFor(fresh, { did: bound.did, ep: bound.ep ?? userEpoch(fresh) }));
}

// ── H-35…H-37 ────────────────────────────────────────────────────────────────────────────────────────────────

async function resetRequest({ email: raw, lang } = {}) {
  const email = passwordAuth.normalizeEmail(raw);
  if (!email) return out(202, {});
  const identity = await passwordIdentity(email);
  const issued = await issueAndMail({
    email, purpose: 'reset', userId: identity ? identity.userId : null, to: identity ? email : null, lang,
  });
  return sendAnswer(issued);
}

async function resetVerify({ email: raw, code } = {}) {
  const email = passwordAuth.normalizeEmail(raw);
  if (!email) return err(400, 'CODE_EXPIRED');
  const r = await codes.verify({ emailHash: codes.emailHash(email), purpose: 'reset', code });
  if (!r.ok) return err(400, r.code, r.triesLeft !== undefined ? { triesLeft: r.triesLeft } : {});
  const user = r.userId ? await User.findById(r.userId).select('authEpoch deletedAt').lean() : null;
  if (!user || user.deletedAt) return err(400, 'CODE_EXPIRED');
  const resetToken = signTyped('reset', { userId: String(user._id), ep: userEpoch(user) }, P.RESET_TOKEN_TTL_S);
  return out(200, { resetToken });
}

// req.user / req.auth from requireToken('reset').
async function resetConfirm({ user, auth }, { newPassword, installation } = {}) {
  if (userEpoch(user) !== (Number.isInteger(auth.claims?.ep) ? auth.claims.ep : -1)) return err(401, 'UNAUTHENTICATED');
  if (checkPassword(newPassword, user.email)) return err(400, 'WEAK_PASSWORD');
  const identity = await Identity.findOne({ provider: 'password', userId: user._id });
  if (!identity) return err(401, 'UNAUTHENTICATED');
  // SEC-BP-10: before anything changes, so the reset token still works for the phone's next try.
  const phone = await checkInstallation(user, installation, `password:${identity.providerUserId}`);
  if (!phone) return err(400, 'BAD_REQUEST');
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  // Spend the token first: the epoch bump below is what makes it single use, the denylist is the fast path.
  if (auth.jti) await revoke(auth.jti, Math.max(1, (auth.exp || 0) - Math.floor(Date.now() / 1000)));
  // RA-27: the User first, guarded, as in verify: a squatter claim that won leaves nothing to confirm.
  const verifiedUser = await User.findOneAndUpdate(
    { _id: user._id, deletedAt: null },
    { $set: { emailVerified: true, emailVerifiedAt: user.emailVerifiedAt || now }, $unset: { signupPendingAt: 1 } },
    { new: true },
  );
  if (!verifiedUser) return err(401, 'UNAUTHENTICATED');
  await Identity.updateOne({ _id: identity._id }, { $set: { passwordHash, emailVerified: true }, $unset: { signupPendingAt: 1 } });
  const ep = await bumpEpoch(user._id, 'password_reset');
  if (ep === null) return err(401, 'UNAUTHENTICATED');
  await devices.revokeOthers(user._id, null, now);
  await User.updateOne({ _id: user._id }, { $set: { activeDeviceId: null } });
  await codes.cancelAll({ emailHash: codes.emailHash(user.email), userId: user._id, now });
  await mail.send('password_changed', { to: user.email, vars: {} });
  const bound = await bindVerified(user, phone);
  const fresh = await User.findById(user._id);
  return out(200, await sessions.issueFor(fresh, { did: bound.did, ep: bound.ep ?? userEpoch(fresh) }));
}

module.exports = { signup, verify, resend, login, resetRequest, resetVerify, resetConfirm, hashPassword, bindInstallation };
