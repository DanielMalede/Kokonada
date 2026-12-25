'use strict';

// Changes an email account makes to itself (docs/contracts/http.md H-38…H-42; security F4, F7, F11; OPEN-20).
// Each flow answers { status, body }. Every current-password check counts against the login throttle, the same
// counter a wrong login feeds. Nothing here logs an address, a code, a token or a password.

const crypto = require('crypto');
const argon2 = require('argon2');
const User = require('../../models/User');
const Identity = require('../../models/Identity');
const Device = require('../../models/Device');
const EmailChange = require('../../models/EmailChange');
const passwordAuth = require('./passwordAuth');
const { checkPassword } = require('./passwordPolicy');
const codes = require('./codes');
const devices = require('./devices');
const sessions = require('./sessions');
const loginThrottle = require('./loginThrottle');
const { bumpEpoch, moveEpoch } = require('./epoch');
const { hashPassword } = require('./emailAccounts');
const { dropOtherAddress } = require('./googleLink');
const { unverifiedSquatter, claimSquatter } = require('./squatter');
const mail = require('../mail');
const P = require('./params');

const out = (status, body = {}) => ({ status, body });
const err = (status, code, extra = {}) => out(status, { code, ...extra });
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const DAY_MS = P.DAY * 1000;

const passwordIdentityOf = (userId) => Identity.findOne({ provider: 'password', userId });

// The first factor of H-38 and H-39. → { identity } or a { status, body } refusal.
async function checkCurrent(user, currentPassword, ip) {
  const identity = await passwordIdentityOf(user._id);
  if (!identity || !identity.passwordHash) return { refusal: err(409, 'GOOGLE_ACCOUNT') };
  const eh = codes.emailHash(user.email);
  const gate = await loginThrottle.check({ emailHash: eh, ip });
  if (!gate.ok) return { refusal: err(429, 'RATE_LIMITED', { retryAfterSec: gate.retryAfterSec }) };
  const ok = typeof currentPassword === 'string' && currentPassword.length <= P.PASSWORD_MAX
    && await argon2.verify(identity.passwordHash, currentPassword).catch(() => false);
  if (!ok) {
    await loginThrottle.fail({ emailHash: eh, ip });
    return { refusal: err(401, 'WRONG_PASSWORD') };
  }
  return { identity };
}

async function deviceModel(userId, did) {
  if (!did) return '';
  const row = await Device.findOne({ userId, installationId: did }).select('model').lean();
  return row?.model || '';
}

// ── H-38 ─────────────────────────────────────────────────────────────────────────────────────────────────────

// `tell(message)`: what the sockets are to be told once the route has answered (BE-856).
async function changePassword({ user, did, jti, ip, tell }, { currentPassword, newPassword } = {}) {
  const { identity, refusal } = await checkCurrent(user, currentPassword, ip);
  if (refusal) return refusal;
  if (checkPassword(newPassword, user.email)) return err(400, 'WEAK_PASSWORD');
  await Identity.updateOne({ _id: identity._id }, { $set: { passwordHash: await hashPassword(newPassword) } });
  const ep = await moveEpoch(user._id);
  if (ep === null) return err(401, 'UNAUTHENTICATED');
  tell({ userId: user._id, ep, reason: 'password_reset', keepDid: did, keepJti: jti });
  await codes.cancelAll({ emailHash: codes.emailHash(user.email), userId: user._id });
  await mail.send('password_changed', { to: user.email, vars: {} });
  return out(200, await sessions.issueFor(await User.findById(user._id), { did, ep }));
}

// ── H-39 ─────────────────────────────────────────────────────────────────────────────────────────────────────

async function emailTaken(email) {
  const [u, id] = await Promise.all([
    User.exists({ email, deletedAt: null }),
    Identity.exists({ provider: 'password', providerUserId: email }),
  ]);
  return Boolean(u || id);
}

async function requestEmailChange({ user, ip }, { currentPassword, newEmail: raw, lang } = {}) {
  const { refusal } = await checkCurrent(user, currentPassword, ip);
  if (refusal) return refusal;
  const newEmail = passwordAuth.normalizeEmail(raw);
  if (!newEmail || newEmail === user.email) return err(400, 'INVALID_EMAIL');
  // RA-11: a send to the new address is counted through the P-25 limits (the cooldown and the sends an hour) whether
  // the address is free or taken, so the "already has an account" mail cannot be fired at a stranger without
  // limit, and the two answers stay alike. For a taken address the code made is never mailed and nothing is stored
  // that could use it (no EmailChange row), so it can never be confirmed.
  const issued = await codes.issue({ emailHash: codes.emailHash(newEmail), purpose: 'email_change', userId: user._id });
  if (!issued.issued) {
    if (issued.reason === 'SENDS_LIMITED') return err(429, 'SENDS_LIMITED', { retryAfterSec: issued.retryAfterSec });
    return out(202, {});
  }
  if (await emailTaken(newEmail)) {
    await mail.send('account_exists', { to: newEmail, lang: lang === 'en' ? 'en' : 'he', vars: { provider: 'other' } });
    return out(202, {});
  }
  const now = new Date();
  await EmailChange.create({
    userId: user._id, oldEmail: user.email, newEmail, createdAt: now,
    undoUntil: new Date(now.getTime() + P.CODE_TTL_S * 1000),
  });
  await mail.send('code', { to: newEmail, lang: lang === 'en' ? 'en' : 'he', vars: { purpose: 'email_change', code: issued.code } });
  return out(202, {});
}

// Moves the account's address (User and its password Identity). → false when the address was taken meanwhile.
// RA-21: the Identity goes first, because its unique (provider, address) key is the one a stranger can hold; a conflict
// there changes nothing. A conflict on the User afterwards puts the Identity back, so the two never part.
async function moveAddress(userId, from, to) {
  const identityFilter = { provider: 'password', userId };
  let identityMoved = false;
  try {
    const res = await Identity.updateOne(identityFilter, { $set: { providerUserId: to, email: to } });
    identityMoved = res.modifiedCount > 0;
    const u = await User.findById(userId).select('ssoProvider').lean();
    const set = { email: to, emailVerified: true };
    if (u?.ssoProvider === 'password') set.ssoId = to;
    await User.updateOne({ _id: userId }, { $set: set });
    return true;
  } catch (e) {
    if (identityMoved) await Identity.updateOne(identityFilter, { $set: { providerUserId: from, email: from } });
    if (e && e.code === 11000) return false;
    throw e;
  }
}

// ── H-40 ─────────────────────────────────────────────────────────────────────────────────────────────────────

async function confirmEmailChange({ user, did, jti, tell }, { code } = {}) {
  const pending = await EmailChange.findOne({ userId: user._id, confirmedAt: null, undoneAt: null }).sort({ createdAt: -1 });
  if (!pending) return err(400, 'CODE_EXPIRED');
  const newEmail = pending.newEmail;
  const oldEmail = pending.oldEmail;
  const r = await codes.verify({ emailHash: codes.emailHash(newEmail), purpose: 'email_change', code });
  if (!r.ok) return err(400, r.code, r.triesLeft !== undefined ? { triesLeft: r.triesLeft } : {});
  if (r.userId !== String(user._id) || oldEmail !== user.email) return err(400, 'CODE_EXPIRED');
  if (await emailTaken(newEmail) || !(await moveAddress(user._id, oldEmail, newEmail))) return err(409, 'CONFLICT');

  await dropOtherAddress(user._id, newEmail); // SEC-BP-18: whoever keeps the old address would keep its Google way in

  const now = new Date();
  const undoToken = `keu_${crypto.randomBytes(32).toString('base64url')}`;
  const undoUntil = new Date(now.getTime() + P.EMAIL_UNDO_DAYS * DAY_MS);
  await EmailChange.updateOne({ _id: pending._id }, { $set: { confirmedAt: now, undoTokenHash: sha256(undoToken), undoUntil } });
  const ep = await moveEpoch(user._id);
  if (ep === null) return err(401, 'UNAUTHENTICATED');
  tell({ userId: user._id, ep, reason: 'email_changed', keepDid: did, keepJti: jti });
  await codes.cancelAll({ emailHash: codes.emailHash(oldEmail), userId: user._id, now });
  // Mail 9, to the OLD address: when, from which phone, and the single-use undo until when (spec r20).
  await mail.send('email_changed', {
    to: oldEmail,
    vars: { at: now.toISOString(), model: await deviceModel(user._id, did), undoToken, undoUntil: undoUntil.toISOString() },
  });
  return out(200, await sessions.issueFor(await User.findById(user._id), { did, ep }));
}

// ── H-41 (public, the undo page) ─────────────────────────────────────────────────────────────────────────────

async function undoEmailChange({ undoToken } = {}) {
  if (typeof undoToken !== 'string' || !/^keu_[A-Za-z0-9_-]{20,100}$/.test(undoToken)) return err(410, 'UNDO_EXPIRED');
  const now = new Date();
  const row = await EmailChange.findOneAndUpdate(
    { undoTokenHash: sha256(undoToken), confirmedAt: { $ne: null }, undoneAt: null, undoUntil: { $gt: now } },
    { $set: { undoneAt: now } },
    { new: true },
  );
  if (!row) return err(410, 'UNDO_EXPIRED');
  const { userId } = row;
  const giveBack = async (res) => { await EmailChange.updateOne({ _id: row._id }, { $set: { undoneAt: null } }); return res; };
  const current = await User.findById(userId).select('email deletedAt').lean();
  if (!current || current.deletedAt) return err(410, 'UNDO_EXPIRED');

  // RA-5: whichever undo link is spent first, the account goes back to the address it had before the EARLIEST change
  // that can still be undone. Each later change was made from an address the earlier one handed over (A->B->C: the
  // undo of B->C goes to B), so spending the later link first would hand the account to the one who holds B.
  // RA-28 (two links spent at the same moment) is NOT handled here: reading spent rows too (the round-2 attempt) let
  // a row an earlier, finished undo spent redirect a later undo to an address that undo left behind (RA-38,
  // SEC-382-15). Only still-open rows count; the race is a TASKS row with the settle-marker design.
  const live = await EmailChange.find({ userId, confirmedAt: { $ne: null }, undoneAt: null, undoUntil: { $gt: now }, _id: { $ne: row._id } });
  const earliest = [row, ...live].sort((x, y) => x.createdAt - y.createdAt)[0];
  const target = earliest.oldEmail;

  if (current.email !== target) {
    // RA-6: an address someone started a signup for and never verified gives way to the owner it belonged to, as it
    // does to a provider sign-in (H-51). Anything else holding it is a real conflict.
    const holder = await User.findOne({ email: target, _id: { $ne: userId } }).select('_id').lean();
    const identity = await Identity.findOne({ provider: 'password', providerUserId: target, userId: { $ne: userId } });
    if (holder || identity) {
      const squatter = identity ? await unverifiedSquatter(identity) : null;
      if (!squatter || (holder && String(holder._id) !== String(squatter.userId)) || !(await claimSquatter(squatter))) {
        return giveBack(err(409, 'CONFLICT'));
      }
    }
    if (!(await moveAddress(userId, current.email, target))) return giveBack(err(409, 'CONFLICT'));
  }
  await dropOtherAddress(userId, target); // H-69: whoever held the undone address may have linked their own Google account
  // The other links of this account died with this one: spent, they would send the account somewhere else.
  await EmailChange.updateMany({ userId, _id: { $ne: row._id }, undoneAt: null }, { $set: { undoneAt: now } });

  // OPEN-20: restore, sign out everywhere (the list of phones too), and a reset code to the restored address.
  await bumpEpoch(userId, 'email_changed');
  await devices.revokeOthers(userId, null, now);
  await User.updateOne({ _id: userId }, { $set: { activeDeviceId: null } });
  for (const r of [row, ...live]) await codes.cancelAll({ emailHash: codes.emailHash(r.newEmail), userId, now });
  const issued = await codes.issue({ emailHash: codes.emailHash(target), purpose: 'reset', userId, now });
  if (issued.issued) await mail.send('code', { to: target, vars: { purpose: 'reset', code: issued.code } });
  return out(200, { restored: true });
}

// H-42 'not_me' on an email account: a reset code to the account's address (security F4). Google: nothing.
async function startNotMeReset(user) {
  const identity = await passwordIdentityOf(user._id);
  if (!identity) return;
  const issued = await codes.issue({ emailHash: codes.emailHash(user.email), purpose: 'reset', userId: user._id });
  if (issued.issued) await mail.send('code', { to: user.email, vars: { purpose: 'reset', code: issued.code } });
}

module.exports = { changePassword, requestEmailChange, confirmEmailChange, undoEmailChange, startNotMeReset, moveAddress };
