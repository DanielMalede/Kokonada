const { OAuth2Client } = require('google-auth-library');
const appleSignin = require('apple-signin-auth');
const User = require('../models/User');
const Identity = require('../models/Identity');
const { revoke } = require('../utils/tokenDenylist');
const emailAccounts = require('../services/auth/emailAccounts');
const tokenService = require('../services/auth/tokenService');
const { resolveEntitlements } = require('../services/entitlements/entitlements');
const { currentEpoch, moveEpoch } = require('../services/auth/epoch');
const devices = require('../services/auth/devices');
const sessions = require('../services/auth/sessions');
const stepUp = require('../services/auth/stepUp');
const accountChanges = require('../services/auth/accountChanges');
const googleLink = require('../services/auth/googleLink');
const { emailAccountsEnabled } = require('../config/features');
const authChannel = require('../services/auth/authChannel');
const authParams = require('../services/auth/params');
const mail = require('../services/mail');
const Device = require('../models/Device');
const DeletionReceipt = require('../models/DeletionReceipt');
const crypto = require('crypto');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const { eraseUserChildData } = require('../services/privacy/erasure');
const { unverifiedSquatter, claimSquatter } = require('../services/auth/squatter');
const codes = require('../services/auth/codes');

// The AuthCode key of an address, or undefined when there is none to key.
const emailHashOf = (email) => {
  const normalized = typeof email === 'string' ? codes.normalizeEmail(email) : null;
  return normalized ? codes.emailHash(normalized) : undefined;
};

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ── Provider token verifiers ──────────────────────────────────────────────────

// H-51: Google's own verdict on the address (`email_verified`) travels with the profile; an unverified address
// never makes or reaches an account (security F12).
async function verifyGoogleToken(idToken) {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const p = ticket.getPayload();
  // `picture` is never read (BE-276)
  return { ssoId: p.sub, email: p.email, displayName: p.name, emailVerified: p.email_verified === true };
}

async function verifyAppleToken(identityToken) {
  const p = await appleSignin.verifyIdToken(identityToken, {
    audience: process.env.APPLE_CLIENT_ID,
    ignoreExpiration: false,
  });
  // Apple only sends name on first sign-in; email may be a relay address. Apple sends email_verified as a
  // boolean or the string "true".
  return { ssoId: p.sub, email: p.email || '', displayName: '', emailVerified: p.email_verified === true || p.email_verified === 'true' };
}

// ── Shared SSO handler ────────────────────────────────────────────────────────

async function handleSso(provider, profile, { installation } = {}, res, again = false) {
  // Deliberate: accounts are keyed by (provider, ssoId) and are NOT auto-linked by
  // email across providers. Auto-linking on email is an account-takeover footgun
  // here — Apple may return a private relay address, so a matching email is not
  // proof of the same human. (audit F15) A verified password account of the same email is answered, never
  // duplicated (H-51).
  let user = await User.findOne({ ssoProvider: provider, ssoId: profile.ssoId });

  // H-69: a Google account the person linked to their email account opens that one, by its id and whatever its address is now.
  const linked = user ? null : await googleLink.linkedAccount(provider, profile.ssoId);
  let created = false;
  if (linked) {
    // Off, an email account has no way in (P-31), this one included; it must not become a second account either.
    if (!emailAccountsEnabled()) return res.status(409).json({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    user = linked;
  } else if (!user) {
    // RA-15: the provider's verdict on the address matters where the address is used to make or reach an account,
    // not for a returning (provider, sub) user, who is known by the subject alone.
    if (!profile.emailVerified) {
      return res.status(401).json({ error: 'The provider did not verify this email address' });
    }
    // A provider that doesn't share an email can't create an account here (email is
    // required). Return a clear 422 instead of letting Mongoose throw a 500. (audit F-FB4)
    if (!profile.email) {
      return res.status(422).json({
        error: 'Your account did not share an email address, which is required to sign up.',
      });
    }
    const pw = await Identity.findOne({ provider: 'password', providerUserId: String(profile.email).trim().toLowerCase() });
    if (pw) {
      // A never-verified password signup of this address gives way to a provider that proves it (security F12),
      // claimed first (services/auth/squatter.js): a verify that landed first is answered, never undone.
      const squatter = await unverifiedSquatter(pw);
      if (!squatter || !(await claimSquatter(squatter))) return res.status(409).json({ code: 'EMAIL_HAS_PASSWORD_ACCOUNT' });
    }
    user = await User.create({
      ssoProvider: provider,
      ssoId: profile.ssoId,
      email: profile.email,
      displayName: profile.displayName,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      // no avatarUrl: it keeps its schema default, no provider's picture is stored (BE-276)
    });
    created = true;
  } else if (!user.emailVerified && profile.emailVerified) {
    await User.updateOne({ _id: user._id }, { $set: { emailVerified: true, emailVerifiedAt: new Date() } });
  }

  // R-31: no push token is stored (no FCM); a device token in the body is ignored.

  // Keep the provider-agnostic Identity ledger current (auth source of truth
  // going forward; legacy User.ssoProvider/ssoId fields stay mirrored).
  if (linked) {
    await Identity.updateOne({ provider, providerUserId: profile.ssoId, userId: user._id }, { $set: { lastLoginAt: new Date() } });
  } else {
    const row = await googleLink.claimRow(provider, profile.ssoId, user._id, {
      email: user.email, lastLoginAt: new Date(), emailVerified: Boolean(user.emailVerified) || profile.emailVerified === true, // RA-31: never more than the User holds
    });
    if (!row.ok && created) {
      // Linked to an email account (H-69) while this sign-in was making one: that account is the one it opens.
      await User.deleteOne({ _id: user._id });
      return again ? res.status(409).json({ code: 'CONFLICT' }) : handleSso(provider, profile, { installation }, res, true);
    }
  }

  // H-51: the installation (when sent) makes this phone the account's one active phone.
  const bound = await emailAccounts.bindInstallation(user, installation, `${provider}:${profile.ssoId}`);
  if (!bound) return res.status(400).json({ code: 'BAD_REQUEST' });

  // R-30: every caller gets the short-lived typed access token and a rotating refresh family; the legacy 7-day
  // token for callers without client:'mobile' is gone. BE-009: no cookie.
  const fresh = await User.findById(user._id);
  const session = await sessions.issueFor(fresh, { did: bound.did, ...(bound.ep !== undefined ? { ep: bound.ep } : {}) });
  return res.status(200).json(session);
}

// ── Route handlers ────────────────────────────────────────────────────────────

exports.googleAuth = async (req, res, next) => {
  try {
    const { idToken, installation } = req.body || {};
    if (!idToken) return res.status(400).json({ error: 'idToken is required' });
    const profile = await verifyGoogleToken(idToken);
    await handleSso('google', profile, { installation }, res);
  } catch (err) { next(err); }
};

// H-52: removed once the DEC exists (R-34, OPEN-18); until then it keeps working, under the same rules.
exports.appleAuth = async (req, res, next) => {
  try {
    const { identityToken, installation } = req.body || {};
    if (!identityToken) return res.status(400).json({ error: 'identityToken is required' });
    const profile = await verifyAppleToken(identityToken);
    await handleSso('apple', profile, { installation }, res);
  } catch (err) { next(err); }
};

// ── Email/password flow (H-30…H-37; services/auth/emailAccounts.js), behind EMAIL_ACCOUNTS_ENABLED ─────────

// Runs one emailAccounts flow and answers its { status, body }.
const flow = (fn, pick = (req) => [req.body || {}]) => async (req, res, next) => {
  try {
    const { status, body } = await fn(...pick(req, res));
    return res.status(status).json(body);
  } catch (err) { next(err); }
};

exports.signup = flow(emailAccounts.signup);
exports.verify = flow(emailAccounts.verify);
exports.resendCode = flow(emailAccounts.resend);
exports.login = flow(emailAccounts.login, (req) => [req.body || {}, { ip: req.ip }]);
exports.resetRequest = flow(emailAccounts.resetRequest);
exports.resetVerify = flow(emailAccounts.resetVerify);
exports.resetConfirm = flow(emailAccounts.resetConfirm, (req) => [{ user: req.user, auth: req.auth }, req.body || {}]);

exports.refresh = async (req, res, next) => {
  try {
    // H-50: the family's epoch is checked against the account's; a family signed out elsewhere answers
    // SESSION_REVOKED and is revoked whole.
    const rotated = await tokenService.rotate(req.body?.refreshToken, new Date(), { currentEpoch, signedOut: devices.phoneSignedOut });
    if (!rotated.ok) {
      if (rotated.reason === 'revoked') return res.status(401).json({ error: 'Session revoked', code: 'SESSION_REVOKED' });
      return res.status(401).json({ error: 'Invalid refresh token' });
    }
    // BE-009 — refresh used to set the cookie on EVERY rotation; it no longer touches one.
    return res.status(200).json({ token: rotated.token, refreshToken: rotated.refreshToken });
  } catch (err) { next(err); }
};

// GET /api/auth/me  (auth required)
exports.me = async (req, res, next) => {
  try {
    res.json({ ...(await sessions.userFor(req.user, stepUp.didOf(req))), id: req.user._id, entitlements: resolveEntitlements(req.user) });
  } catch (err) { next(err); }
};

exports.logout = async (req, res) => {
  if (req.auth?.did && req.user?._id) {
    await devices.markSignedOut(req.user._id, req.auth.did); // BE-824, first: its erase token only withdraws now (OPEN-06); a failed write is a 5xx, the session still whole
    await tokenService.revokeForDevice(req.user._id, req.auth.did); // BE-873: whether or not the request brings a refresh token
  }
  // Revoke the presented token server-side so it can't be replayed if it was captured before logout. (audit F7)
  if (req.auth?.jti) {
    const ttl = req.auth.exp ? req.auth.exp - Math.floor(Date.now() / 1000) : 7 * 24 * 3600;
    await revoke(req.auth.jti, Math.max(ttl, 1));

    // The socket handshake checked this jti once, at connect — a live socket
    // would keep serving a logged-out token. Kill exactly that socket (other
    // devices' sockets carry different jtis and stay up). (audit S8-4)
    const io = require('../sockets/index').getIo();
    if (io && req.user?._id) {
      const sockets = await io.in(`user:${req.user._id}`).fetchSockets();
      for (const s of sockets) {
        if (s.data?.jti === req.auth.jti) s.disconnect(true);
      }
    }
  }
  // A presented refresh token takes its whole rotation family down with it.
  if (req.body?.refreshToken) {
    await tokenService.revokePresented(req.body.refreshToken);
  }
  res.json({ message: 'Logged out successfully' });
};

// DELETE /api/auth/account — H-47: access (+ a delete step-up on a phone not yet known), or the outbox's erase
// token from the active, known phone. GDPR right-to-erasure: PERMANENTLY hard-deletes the user and every piece of
// data keyed to them (not the soft-delete `deletedAt` flag). All encrypted OAuth token blobs live on the User
// doc, so removing it also destroys those. Answers 202 with a receipt (D-14) whose status is all H-48 tells.
exports.deleteAccount = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const receipt = `kdr_${crypto.randomBytes(32).toString('base64url')}`;
    const now = new Date();
    await DeletionReceipt.create({
      receiptHash: sha256(receipt), state: 'pending', createdAt: now,
      expiresAt: new Date(now.getTime() + authParams.DELETION_RECEIPT_DAYS * 86400000),
    });

    // Every user-owned collection and the user's Redis state first (shared with scripts/gdpr-delete.js), then the User: a failed delete
    // leaves an account that can ask again. The Device after the User (BE-916): its row keeps the phone's erase token good, so the same
    // token finishes what stopped, and is told ACCOUNT_GONE once the account is gone. Tried twice, for nothing asks for it again.
    await eraseUserChildData(userId, { emailHash: emailHashOf(req.user.email), keepDevice: true });
    await User.deleteOne({ _id: userId });
    await Device.deleteMany({ userId }).catch(() => Device.deleteMany({ userId }));

    // Every socket of the account, on every instance, is told why and closed (S-17 account_deleted), best effort:
    // the account is already gone. Then this instance's sockets are closed whatever that did — the handshake only
    // checks deletedAt once, so an open connection would otherwise keep serving a user who no longer exists.
    // Lazy require: the socket module drags the whole handler chain in. (audit S8-3)
    await authChannel.publish({ userId, ep: null, reason: 'account_deleted' }).catch(() => {});
    require('../sockets/index').getIo()?.in(`user:${userId}`).disconnectSockets(true);

    // Revoke the caller's JWT (self-expiring denylist entry) so the now-deleted
    // account can't keep making authenticated requests.
    if (req.auth?.jti) {
      const ttl = req.auth.exp ? req.auth.exp - Math.floor(Date.now() / 1000) : 7 * 24 * 3600;
      await revoke(req.auth.jti, Math.max(ttl, 1));
    }
    await DeletionReceipt.updateOne({ receiptHash: sha256(receipt) }, { $set: { state: 'done' } });
    res.status(202).json({ receipt, message: 'Account and all associated data permanently deleted' });
  } catch (err) { next(err); }
};

// H-48 GET /api/auth/account/deletion-status (Bearer = the receipt): { state } and nothing else.
exports.deletionStatus = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    const receipt = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!/^kdr_[A-Za-z0-9_-]{20,100}$/.test(receipt)) return res.status(404).json({ code: 'NOT_FOUND' });
    const row = await DeletionReceipt.findOne({ receiptHash: sha256(receipt) }).select('state').lean();
    if (!row) return res.status(404).json({ code: 'NOT_FOUND' });
    return res.status(200).json({ state: row.state });
  } catch (err) { next(err); }
};

// H-49: mail 10 "a copy of your data was prepared" after every export that answered 200 (security F8): the
// device model and the time, no health word, no link.
exports.exportMail = (req, res, next) => {
  const to = req.user?.email;
  const did = stepUp.didOf(req);
  res.on('finish', () => {
    if (res.statusCode !== 200 || !to) return;
    (async () => {
      const row = did ? await Device.findOne({ userId: req.user._id, installationId: did }).select('model').lean() : null;
      await mail.send('export_prepared', { to, vars: { at: new Date().toISOString(), model: row?.model || '' } });
    })().catch(() => {});
  });
  next();
};

// ── Track 6 routes (docs/contracts/http.md H-30…H-53): errors are { code } ─────────────────────────────────

const bad = (res, status, code, extra = {}) => res.status(status).json({ code, ...extra });

// BE-856: tells the account's sockets (S-17) once this answer has gone out, whatever it is: 'close' follows a finished answer, a
// failure's and one whose phone hung up. The asking phone's own old socket is closed too, without auth_revoked: it was opened
// with a token that is refused by now, and a copy of that token may hold one like it.
const tellSockets = (res) => (message) => {
  const tell = () => { authChannel.publish(message).catch(() => {}); };
  if (res.destroyed) tell(); else res.once('close', tell);
};

// H-42 POST /api/auth/sessions/revoke-others (access + this phone's signature, BE-792). Every other phone and the website
// sign out (S-17); this phone gets a fresh session at the new epoch, which outlives the access token it asked with, so the
// token alone is refused (400) before anything changes. A session of no phone, or of one that is not the active one, is 409.
// 'not_me' on an email account also starts a reset (security F4).
exports.revokeOthers = async (req, res, next) => {
  try {
    const reason = req.body?.reason;
    if (reason !== 'user' && reason !== 'not_me') return bad(res, 400, 'BAD_REQUEST');
    const userId = req.user._id;
    const did = stepUp.didOf(req);
    if (!did) return bad(res, 409, 'CONFLICT');
    if (!(await devices.sessionPhoneSigned(req.user, did, req.body.installation, 'sign_out_others'))) return bad(res, 400, 'BAD_REQUEST');
    if (!(await devices.isActive(userId, did))) return bad(res, 409, 'CONFLICT');
    const ep = await moveEpoch(userId);
    if (ep === null) return bad(res, 401, 'UNAUTHENTICATED');
    tellSockets(res)({ userId, ep, reason: 'signed_out_everywhere', keepDid: did, keepJti: req.auth.jti });
    await devices.revokeOthers(userId, did);
    // BE-871: a set another of them plays ends. One whose phone is not known may be this phone's own, and stays.
    await require('../services/set/otherPhoneSet').endBeforeSignIn({ userId, did });
    if (reason === 'not_me') await accountChanges.startNotMeReset(req.user);
    return res.status(200).json(await sessions.issueFor(req.user, { did, ep, erase: false }));
  } catch (err) { next(err); }
};

// H-34 POST /api/auth/nonce (public): a single-use nonce for the installation signature, 2 minutes.
exports.nonce = async (req, res, next) => {
  try { return res.status(200).json(await devices.issueNonce()); } catch (err) { next(err); }
};

// H-43 POST /api/auth/step-up/code (access) · H-44 POST /api/auth/step-up/verify (access).
exports.stepUpCode = async (req, res, next) => {
  try {
    const { status, body } = await stepUp.requestCode(req.user, stepUp.didOf(req), req.body?.action, req.body?.lang);
    return res.status(status).json(body);
  } catch (err) { next(err); }
};
exports.stepUpVerify = async (req, res, next) => {
  try {
    const { status, body } = await stepUp.verifyCode(req.user, stepUp.bindingOf(req), req.body?.action, req.body?.code);
    return res.status(status).json(body);
  } catch (err) { next(err); }
};

// H-45 POST /api/auth/erase-token (access + this phone's signature, SEC-BP-4): a fresh erase token for this phone; the
// previous one stops working. A session bound to no phone has none to ask for (409).
exports.eraseToken = async (req, res, next) => {
  try {
    const did = stepUp.didOf(req);
    if (!did) return bad(res, 409, 'CONFLICT');
    const { minted, refused } = await devices.renewEraseToken(req.user, did, req.body?.installation);
    if (refused) return bad(res, 400, 'BAD_REQUEST');
    if (!minted) return bad(res, 409, 'CONFLICT');
    return res.status(200).json(minted);
  } catch (err) { next(err); }
};

// H-38…H-41: change password, change email, undo (services/auth/accountChanges.js).
const who = (req) => ({ user: req.user, did: stepUp.didOf(req), jti: req.auth?.jti ?? null, ip: req.ip });
exports.passwordChange = flow(accountChanges.changePassword, (req, res) => [{ ...who(req), tell: tellSockets(res) }, req.body || {}]);
exports.emailChangeRequest = flow(accountChanges.requestEmailChange, (req) => [who(req), req.body || {}]);
exports.emailChangeConfirm = flow(accountChanges.confirmEmailChange, (req, res) => [{ ...who(req), tell: tellSockets(res) }, req.body || {}]);
exports.emailChangeUndo = flow(accountChanges.undoEmailChange);

// H-69, H-70: a Google sign-in on an email account (services/auth/googleLink.js).
exports.googleLink = flow(googleLink.link, (req) => [who(req), req.body || {}, verifyGoogleToken]);
exports.googleUnlink = flow(googleLink.unlink, (req, res) => [{ ...who(req), tell: tellSockets(res) }, req.body || {}]);
