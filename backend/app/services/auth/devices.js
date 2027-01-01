'use strict';

// Devices and the one active phone (D-11; docs/contracts/http.md H-33, H-42, H-45, H-47). Nothing here logs an
// installation id, a key or a token.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Device = require('../../models/Device');
const User = require('../../models/User');
const { signTyped } = require('./typedTokens');
const { keyedPseudonym } = require('../../utils/encryption');
const { spendOnce } = require('../../utils/tokenDenylist');
const P = require('./params');

const DAY_MS = P.DAY * 1000;
const KNOWN_AFTER_MS = P.NEW_PHONE_KNOWN_AFTER_H * 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_KEY_B64 = 1024;
const MAX_SIG_B64 = 1024;

// ── H-34: the installation nonce ────────────────────────────────────────────────────────────────────────────
// Stateless and MAC'd under a server subkey: `<body>.<mac>`, body = base64url({ n, e }). Single use: marked in one step
// (tokenDenylist.spendOnce), and nobody passes when the mark cannot be made (SEC-BP-11): spendOnce then
// throws, and the routes answer 503 (RA-317).

const nonceMac = (body) => keyedPseudonym('kokonada:auth:nonce:v1', body);

async function issueNonce(now = new Date()) {
  const expiresAt = new Date(now.getTime() + P.NONCE_TTL_S * 1000);
  const body = Buffer.from(JSON.stringify({ n: crypto.randomBytes(16).toString('base64url'), e: Math.floor(expiresAt.getTime() / 1000) })).toString('base64url');
  return { nonce: `${body}.${nonceMac(body)}`, expiresAt: expiresAt.toISOString() };
}

// → { id, left } (seconds) when the nonce is ours and unexpired, else null. It spends nothing.
function readNonce(nonce, now = new Date()) {
  if (typeof nonce !== 'string' || nonce.length > 256) return null;
  const [body, mac, extra] = nonce.split('.');
  if (!body || !mac || extra !== undefined) return null;
  const want = Buffer.from(nonceMac(body));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  let parsed;
  try { parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
  const left = Number(parsed?.e) - now.getTime() / 1000;
  if (typeof parsed?.n !== 'string' || !Number.isFinite(left) || left <= 0) return null;
  return { id: `nonce:${parsed.n}`, left };
}

// ── Installation ─────────────────────────────────────────────────────────────────────────────────────────────

// What the phone signs (http.md H-31; Installation.kt builds the same text): the nonce, what it is for and for which
// account, so a signature made for one sign-in is no use for another account or for an erase token. None of the parts can
// hold a line break: the purposes are these, a nonce is base64url, and an address or a provider's id has none.
const PURPOSES = Object.freeze(['sign_in', 'erase_token', 'sign_out_others', 'google_link']);
const signedText = ({ purpose, account }, nonce) => `kokonada:installation:v2\n${purpose}\n${account}\n${nonce}`;

function verifySignature(publicKeyB64, text, sigB64) {
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(publicKeyB64, 'base64'), format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') return false;
    return crypto.verify('sha256', Buffer.from(text, 'utf8'), key, Buffer.from(sigB64, 'base64'));
  } catch {
    return false;
  }
}

// The Installation a sign-in carried (H-31): checked against `user`'s devices. A known installation signs with
// the key it registered (a different key is refused); an unseen one must bring its public key (security F20:
// a key the server has not seen is never treated as known). → { ok: true, installationId, publicKey, model,
// known: boolean } or { ok: false }. Throws `SPEND_UNAVAILABLE` when the signature holds and its nonce cannot be marked now.
// `bind`: { purpose, account }, what the signature must have been made for (signedText): `google:<sub>`, `apple:<sub>` or
// `password:<address>` at a sign-in, `user:<account id>` for a request of a session.
async function verifyInstallation(user, inst, bind, now = new Date()) {
  if (!PURPOSES.includes(bind?.purpose) || typeof bind.account !== 'string' || !bind.account) throw new TypeError('a signature is checked for a purpose and an account');
  const no = { ok: false };
  if (!inst || typeof inst !== 'object') return no;
  const { installationId, publicKey, model = '', nonce, sig } = inst;
  if (typeof installationId !== 'string' || !UUID.test(installationId)) return no;
  if (typeof model !== 'string' || model.length > 64) return no;
  if (typeof sig !== 'string' || sig.length === 0 || sig.length > MAX_SIG_B64) return no;
  if (publicKey !== undefined && (typeof publicKey !== 'string' || publicKey.length === 0 || publicKey.length > MAX_KEY_B64)) return no;
  const existing = await Device.findOne({ userId: user._id, installationId }).lean();
  if (existing && publicKey !== undefined && publicKey !== existing.publicKey) return no;
  const key = existing ? existing.publicKey : publicKey;
  if (!key) return no;
  const fresh = readNonce(nonce, now);
  if (!fresh || !verifySignature(key, signedText(bind, nonce), sig)) return no;
  // Last, so only a request that holds the phone's own signature can use its nonce up.
  if (!(await spendOnce(fresh.id, Math.ceil(fresh.left) + 1))) return no;
  return { ok: true, installationId, publicKey: key, model, known: Boolean(existing) };
}

// Makes a verified installation the account's one active phone (H-33). A different installation than the active
// one revokes every other device and moves the epoch (S-17 other_phone); its sockets reconnect quietly. It is
// known after NEW_PHONE_KNOWN_AFTER_H as the active phone, except the first phone of an account made within that
// window. → { did, ep }.
// RA-307: `activeDeviceId` is written last. A switch that stops half way leaves the account without this phone as its
// active one, or with another phone not revoked, and the next sign-in then does the whole switch again. Two phones of
// one account take turns; that holds within one process, and between two the next sign-in repairs what they left.
const switching = new Map();

async function activate(user, verified, now = new Date()) {
  if (!verified?.ok) throw new TypeError('activate needs a verified installation');
  const key = String(user._id);
  const turn = (switching.get(key) ?? Promise.resolve()).catch(() => {}).then(() => switchPhone(user, verified, now));
  switching.set(key, turn);
  try { return await turn; } finally { if (switching.get(key) === turn) switching.delete(key); }
}

async function switchPhone(user, verified, now) {
  const did = verified.installationId;
  const fresh = await User.findById(user._id).select('authEpoch activeDeviceId createdAt').lean();
  if (!fresh) throw new Error('no such account');
  const row = await Device.findOne({ userId: user._id, installationId: did }).lean();
  const otherLive = await Device.exists({ userId: user._id, installationId: { $ne: did }, revokedAt: null });
  if (fresh.activeDeviceId === did && row && !row.revokedAt && !otherLive) {
    // BE-824: the person is back on the phone they signed out of. The erase token from before goes with the mark, in one
    // write, so it never deletes again; the session issued next mints its fresh one.
    const back = row.signedOutAt ? { signedOutAt: null, eraseJti: null } : {};
    const model = verified.model && verified.model !== row.model ? { model: verified.model } : {};
    if (row.signedOutAt || model.model) await Device.updateOne({ _id: row._id }, { $set: { ...back, ...model } });
    return { did, ep: Number.isInteger(fresh.authEpoch) ? fresh.authEpoch : 0 };
  }
  // This phone's own unrevoked row is a first sign-in that stopped half way, not a phone before it.
  const anyBefore = await Device.exists({ userId: user._id, $or: [{ installationId: { $ne: did } }, { revokedAt: { $ne: null } }] });
  const newAccount = fresh.createdAt && now.getTime() - new Date(fresh.createdAt).getTime() < KNOWN_AFTER_MS;
  const knownAt = !anyBefore && newAccount ? now : new Date(now.getTime() + KNOWN_AFTER_MS);
  await Device.updateOne(
    { userId: user._id, installationId: did },
    {
      // Round 3 (S3): a (re)activation clears eraseJti, so an erase token the device held before it was signed out
      // never works again; the session issued next mints its fresh one (mintEraseToken).
      $set: { publicKey: verified.publicKey, model: verified.model || '', activeSince: now, knownAt, revokedAt: null, revokedWhy: null, signedOutAt: null, purgeAt: null, eraseJti: null },
      $setOnInsert: { firstSeenAt: now },
    },
    { upsert: true },
  );
  await revokeOthers(user._id, did, now, 'replaced');
  const ep = await require('./epoch').bumpEpoch(user._id, 'other_phone', {
    keepDid: did,
    // BE-871: the set the other phone plays ends, or it would refuse every set on this one. Lazy: the set engine.
    beforeTold: () => require('../set/otherPhoneSet').endBeforeSignIn({ userId: user._id, did, unknown: true }),
  });
  await User.updateOne({ _id: user._id }, { $set: { activeDeviceId: did } });
  return { did, ep };
}

// P-27: true when `did` is the account's active, unrevoked device and its known time has come.
async function isKnown(userId, did, now = new Date()) {
  if (!did) return false;
  const u = await User.findById(userId).select('activeDeviceId').lean();
  if (!u || u.activeDeviceId !== did) return false;
  const row = await Device.findOne({ userId, installationId: did, revokedAt: null }).lean();
  return Boolean(row?.knownAt && new Date(row.knownAt).getTime() <= now.getTime());
}

// H-53: a plain sign-out on this phone. The row, its known time and its erase token stay (a withdrawal it still owes goes
// with that token); isActive answers false from here on, so nothing is deleted with it, until a sign-in here (switchPhone).
async function markSignedOut(userId, did, now = new Date()) {
  if (did) await Device.updateOne({ userId, installationId: did }, { $set: { signedOutAt: now } });
}

// BE-845: true when `did` names a phone of the account that was signed out (H-53) or revoked. One indexed read; the offer
// doors (H-20, H-21, H-27) ask it for an `offer` token alone.
async function phoneSignedOut(userId, did) {
  if (!did) return false;
  return Boolean(await Device.exists({ userId, installationId: did, $or: [{ signedOutAt: { $ne: null } }, { revokedAt: { $ne: null } }] }));
}

// BE-915: whether a session has ended, when the denylist does not answer (tokenDenylist.isRevoked): by its phone's row, which every
// sign-out writes first. A session that names no phone has no row to ask: 503, which the phone reads as neither a sign-out nor a yes.
async function sessionEnded(userId, did) {
  if (!did) throw Object.assign(new Error('the revocation of a session could not be read'), { statusCode: 503 });
  return phoneSignedOut(userId, did);
}

// True when `did` is the account's active, unrevoked, signed-in device (OPEN-06: the erase token deletes only from it).
async function isActive(userId, did) {
  if (!did) return false;
  const u = await User.findById(userId).select('activeDeviceId').lean();
  if (!u || u.activeDeviceId !== did) return false;
  return Boolean(await Device.exists({ userId, installationId: did, revokedAt: null, signedOutAt: null }));
}

// BE-850: the phone before this one, for the account's own active phone (`did`) alone: { model, platform, signedOutAt, how }, or
// null. Only the last one, and only while its row is kept (DEVICE_PURGE_DAYS; `purgeAt` is checked, the index removes late).
// No id, address or place. `how` is 'replaced' only when it is known that this phone's sign-in signed it out. Every
// installation is an Android one (Device.js), so the platform is no stored field.
async function previousPhone(userId, did, now = new Date()) {
  if (!(await isActive(userId, did))) return null;
  const [mine, last] = await Promise.all([
    Device.findOne({ userId, installationId: did }).select('activeSince').lean(),
    Device.findOne({ userId, installationId: { $ne: did }, revokedAt: { $ne: null }, purgeAt: { $gt: now } })
      .sort({ revokedAt: -1 }).select('model revokedAt revokedWhy signedOutAt').lean(),
  ]);
  if (!last?.model) return null;
  // switchPhone writes one time to both rows; H-42 later rewrites revokedWhy, never revokedAt.
  const byThis = last.revokedWhy === 'replaced' || (mine?.activeSince && last.revokedAt.getTime() === mine.activeSince.getTime());
  return {
    model: last.model, platform: 'android',
    signedOutAt: (last.signedOutAt ?? last.revokedAt).toISOString(),
    how: !last.signedOutAt && byThis ? 'replaced' : 'signed_out',
  };
}

// H-45: the erase token presented is this device's current one (a newer one replaces it).
// SEC-382-10: never on a device that was signed out (H-42 "sign out every other phone", a password reset, "not
// me"). A device merely replaced by a new sign-in keeps it (OPEN-06: a signed-out phone can still withdraw); its
// deletions are stopped by eraseDeviceGate, which wants the active device.
async function eraseTokenCurrent(claims) {
  if (!claims?.did || !claims?.jti || !claims?.userId) return false;
  return Boolean(await Device.exists({
    userId: claims.userId, installationId: claims.did, eraseJti: claims.jti, revokedWhy: { $ne: 'signed_out' },
  }));
}

// H-45: a fresh erase token for this device; the previous one stops working (Device.eraseJti rotates).
// → { eraseToken, expiresAt } or null when the device is unknown, revoked or signed out (H-53). The caller has just proved the phone: a sign-in
// whose installation verified, a password or code change of the session, or renewEraseToken.
async function mintEraseToken(userId, did, now = new Date()) {
  if (!did) return null;
  const ttlSec = P.ERASE_TOKEN_TTL_DAYS * P.DAY;
  const eraseToken = signTyped('erase', { userId: String(userId), did }, ttlSec);
  const { jti } = jwt.decode(eraseToken);
  const updated = await Device.updateOne(
    { userId, installationId: did, revokedAt: null, signedOutAt: null },
    { $set: { eraseJti: jti } },
  );
  if (updated.matchedCount !== 1) return null;
  return { eraseToken, expiresAt: new Date(now.getTime() + ttlSec * 1000).toISOString() };
}

// A request that gives more than a short-lived access token holds (SEC-BP-4, BE-792): the registered key of the phone the
// token names (`did`) must have signed a fresh nonce for this purpose and this account.
// `account`: what was signed for, when it is not the account itself (H-69: the Google account being linked).
async function sessionPhoneSigned(user, did, installation, purpose, { account = `user:${user._id}`, now = new Date() } = {}) {
  if (!did || installation?.installationId !== did) return false;
  const verified = await verifyInstallation(user, installation, { purpose, account }, now);
  return verified.ok && verified.known;
}

// H-45: the session's phone asks for a fresh erase token. → { minted }, or { refused: true } when the signature does not
// hold; the current token then stays.
async function renewEraseToken(user, did, installation, now = new Date()) {
  if (!(await sessionPhoneSigned(user, did, installation, 'erase_token', { now }))) return { refused: true };
  return { minted: await mintEraseToken(user._id, did, now) };
}

// Revokes every device of the account but `keepDid` ("sign out every other phone", a reset, "not me"): their
// known status is gone, and their rows are purged 30 days later. An erase token they hold still withdraws
// consent (OPEN-06) until the row is purged.
// `why`: 'signed_out' (the default: H-42, a password reset, "not me") or 'replaced' (a new sign-in, activate()).
// A replaced device that is later signed out becomes 'signed_out'.
async function revokeOthers(userId, keepDid = null, now = new Date(), why = 'signed_out') {
  if (why !== 'signed_out' && why !== 'replaced') throw new TypeError('unknown revoke reason');
  const others = { userId };
  if (keepDid) others.installationId = { $ne: keepDid };
  await Device.updateMany({ ...others, revokedAt: null }, {
    $set: { revokedAt: now, revokedWhy: why, activeSince: null, knownAt: null, purgeAt: new Date(now.getTime() + P.DEVICE_PURGE_DAYS * DAY_MS) },
  });
  if (why === 'signed_out') await Device.updateMany({ ...others, revokedWhy: 'replaced' }, { $set: { revokedWhy: 'signed_out' } });
}

module.exports = {
  issueNonce, verifyInstallation, activate, markSignedOut, previousPhone, isKnown, isActive, phoneSignedOut, sessionEnded, eraseTokenCurrent, mintEraseToken, renewEraseToken, sessionPhoneSigned,
  revokeOthers,
};
