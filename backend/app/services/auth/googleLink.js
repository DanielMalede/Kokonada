'use strict';

// A Google sign-in on an email account (docs/contracts/http.md H-69, H-70; BE-851 to BE-853). One `google` Identity row that
// points at the account: added here by the person, from inside the account, and never by a matching address at a sign-in
// (audit F15). Only the address and the Google id are kept, never the name or the picture. Nothing here logs either.

const User = require('../../models/User');
const Identity = require('../../models/Identity');
const Device = require('../../models/Device');
const passwordAuth = require('./passwordAuth');
const devices = require('./devices');
const sessions = require('./sessions');
const { moveEpoch } = require('./epoch');
const mail = require('../mail');

const out = (status, body = {}) => ({ status, body });
const err = (status, code, extra = {}) => out(status, { code, ...extra });
const RETRY_AFTER_S = 5;
/** The one error of google-auth-library that is not about the token: Google's keys could not be fetched. */
const CERTS_UNREACHABLE = /^Failed to retrieve verification certificates/;

const livePerson = (userId) => User.findOne({ _id: userId, deletedAt: null });

// The email account a Google id was linked to, or null. A row whose account is gone is nobody's.
async function linkedAccount(provider, sub) {
  const row = await Identity.findOne({ provider, providerUserId: sub });
  const owner = row ? await livePerson(row.userId) : null;
  return owner && owner.ssoProvider === 'password' ? owner : null;
}

// Writes the (provider, sub) row of `userId`, never over a living account's. → { ok, added }. The unique key decides
// between two that ask at the same moment.
async function claimRow(provider, sub, userId, set) {
  const mine = { provider, providerUserId: sub, userId };
  const write = async () => {
    const res = await Identity.updateOne(mine, { $set: set }, { upsert: true });
    return { ok: true, added: res.upsertedCount > 0 };
  };
  try {
    return await write();
  } catch (e) {
    if (e?.code !== 11000) throw e;
  }
  const row = await Identity.findOne({ provider, providerUserId: sub });
  if (row && String(row.userId) !== String(userId)) {
    if (await livePerson(row.userId)) return { ok: false, added: false };
    await Identity.deleteOne({ _id: row._id, userId: row.userId }); // its account is gone
  }
  try {
    return await write();
  } catch (e) {
    if (e?.code === 11000) return { ok: false, added: false };
    throw e;
  }
}

async function mailOwner(kind, user, did) {
  const row = did ? await Device.findOne({ userId: user._id, installationId: did }).select('model').lean() : null;
  await mail.send(kind, { to: user.email, vars: { at: new Date().toISOString(), model: row?.model || '' } });
}

// ── H-69 ─────────────────────────────────────────────────────────────────────────────────────────────────────

// `verify`: the sign-in's own verifier of the id token (authController verifyGoogleToken).
async function link({ user, did }, { idToken, installation } = {}, verify) {
  if (user.ssoProvider !== 'password') return err(409, 'GOOGLE_ACCOUNT');
  if (!did) return err(409, 'CONFLICT');
  if (typeof idToken !== 'string' || !idToken) return err(400, 'BAD_REQUEST');
  let google;
  try {
    google = await verify(idToken);
  } catch (e) {
    if (CERTS_UNREACHABLE.test(String(e?.message))) return err(503, 'UNAVAILABLE', { retryAfterSec: RETRY_AFTER_S });
    return err(400, 'BAD_REQUEST');
  }
  if (!google.ssoId) return err(400, 'BAD_REQUEST');
  // Signed by the phone the session is on, over the Google id itself: a token alone, or a captured sign-in, links nothing.
  if (!(await devices.sessionPhoneSigned(user, did, installation, 'google_link', { account: `google:${google.ssoId}` }))) return err(400, 'BAD_REQUEST');
  if (!google.emailVerified) return err(409, 'GOOGLE_UNVERIFIED');
  if (passwordAuth.normalizeEmail(google.email) !== user.email) return err(409, 'GOOGLE_OTHER_EMAIL');
  if (await User.exists({ ssoProvider: 'google', ssoId: google.ssoId })) return err(409, 'GOOGLE_TAKEN');
  const held = await Identity.findOne({ provider: 'google', userId: user._id }).select('providerUserId').lean();
  if (held && held.providerUserId !== google.ssoId) return err(409, 'CONFLICT');
  const row = await claimRow('google', google.ssoId, user._id, { email: user.email, emailVerified: true });
  if (!row.ok) return err(409, 'GOOGLE_TAKEN');
  if (row.added) await mailOwner('google_linked', user, did);
  return out(200, { googleLinked: true });
}

// ── H-70 ─────────────────────────────────────────────────────────────────────────────────────────────────────

// SEC-BP-18: the sessions that came in through Google end with the link. No session says how it was opened, so every one but
// this phone's ends, as at H-42, and this phone gets a new one. That answer outlives the access token it was asked with, so it
// needs the phone's signature too (BE-792); the purpose is H-42's, because it is H-42's act. Asked again it does the same: an
// unlink that failed between the two writes is finished by the next one.
// `tell(message)`: what the sockets are to be told once the route has answered (BE-856).
async function unlink({ user, did, jti, tell }, { installation } = {}) {
  if (user.ssoProvider !== 'password') return err(409, 'GOOGLE_ACCOUNT');
  const password = await Identity.findOne({ provider: 'password', userId: user._id }).select('passwordHash').lean();
  if (!password?.passwordHash) return err(409, 'NO_PASSWORD');
  if (!did) return err(409, 'CONFLICT');
  if (!(await devices.sessionPhoneSigned(user, did, installation, 'sign_out_others'))) return err(400, 'BAD_REQUEST');
  if (!(await devices.isActive(user._id, did))) return err(409, 'CONFLICT');
  const gone = await Identity.deleteMany({ provider: 'google', userId: user._id });
  const ep = await moveEpoch(user._id);
  if (ep === null) return err(401, 'UNAUTHENTICATED');
  tell({ userId: user._id, ep, reason: 'signed_out_everywhere', keepDid: did, keepJti: jti });
  await devices.revokeOthers(user._id, did);
  if (gone.deletedCount > 0) await mailOwner('google_unlinked', user, did);
  return out(200, await sessions.issueFor(user, { did, ep, erase: false }));
}

// H-40, H-41: an account's Google sign-in is of the account's own address, so a change of the address takes off the one of the
// address left behind (SEC-BP-18), and an undo the one that came with the address it undoes.
async function dropOtherAddress(userId, email) {
  await Identity.deleteMany({ provider: 'google', userId, email: { $ne: email } });
}

module.exports = { link, unlink, linkedAccount, claimRow, dropOtherAddress };
