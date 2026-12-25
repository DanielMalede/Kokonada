'use strict';

// Devices and the one active phone (D-11; docs/contracts/http.md H-33, H-42, H-45, H-47). Nothing here logs an
// installation id, a key or a token.

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Device = require('../../models/Device');
const User = require('../../models/User');
const { signTyped } = require('./typedTokens');
const { keyedPseudonym } = require('../../utils/encryption');
const { revoke, isRevoked } = require('../../utils/tokenDenylist');
const P = require('./params');

const DAY_MS = P.DAY * 1000;
const KNOWN_AFTER_MS = P.NEW_PHONE_KNOWN_AFTER_H * 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_KEY_B64 = 1024;
const MAX_SIG_B64 = 1024;

// ── H-34: the installation nonce ────────────────────────────────────────────────────────────────────────────
// Stateless and MAC'd under a server subkey: `<body>.<mac>`, body = base64url({ n, e }). Single use through the
// denylist (Redis; like every jti here it fails open when Redis is down, which leaves a 2-minute replay window
// for a request someone already captured, and the signature still needs the phone's key).

const nonceMac = (body) => keyedPseudonym('kokonada:auth:nonce:v1', body);

async function issueNonce(now = new Date()) {
  const expiresAt = new Date(now.getTime() + P.NONCE_TTL_S * 1000);
  const body = Buffer.from(JSON.stringify({ n: crypto.randomBytes(16).toString('base64url'), e: Math.floor(expiresAt.getTime() / 1000) })).toString('base64url');
  return { nonce: `${body}.${nonceMac(body)}`, expiresAt: expiresAt.toISOString() };
}

// → the nonce's id when it is ours, unexpired and unspent (and spends it), else null.
async function spendNonce(nonce, now = new Date()) {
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
  const id = `nonce:${parsed.n}`;
  if (await isRevoked(id)) return null;
  await revoke(id, Math.ceil(left) + 1);
  return id;
}

// ── Installation ─────────────────────────────────────────────────────────────────────────────────────────────

function verifySignature(publicKeyB64, nonce, sigB64) {
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(publicKeyB64, 'base64'), format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') return false;
    return crypto.verify('sha256', Buffer.from(nonce, 'utf8'), key, Buffer.from(sigB64, 'base64'));
  } catch {
    return false;
  }
}

// The Installation a sign-in carried (H-31): checked against `user`'s devices. A known installation signs with
// the key it registered (a different key is refused); an unseen one must bring its public key (security F20:
// a key the server has not seen is never treated as known). → { ok: true, installationId, publicKey, model,
// known: boolean } or { ok: false }.
async function verifyInstallation(user, inst, now = new Date()) {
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
  if (!(await spendNonce(nonce, now))) return no;
  if (!verifySignature(key, nonce, sig)) return no;
  return { ok: true, installationId, publicKey: key, model, known: Boolean(existing) };
}

// Makes a verified installation the account's one active phone (H-33). A different installation than the active
// one revokes every other device and moves the epoch (S-17 other_phone); its sockets reconnect quietly. It is
// known after NEW_PHONE_KNOWN_AFTER_H as the active phone, except the first phone of an account made within that
// window. → { did, ep }.
async function activate(user, verified, now = new Date()) {
  if (!verified?.ok) throw new TypeError('activate needs a verified installation');
  const did = verified.installationId;
  const fresh = await User.findById(user._id).select('authEpoch activeDeviceId createdAt').lean();
  if (!fresh) throw new Error('no such account');
  const row = await Device.findOne({ userId: user._id, installationId: did }).lean();
  if (fresh.activeDeviceId === did && row && !row.revokedAt) {
    if (verified.model && verified.model !== row.model) await Device.updateOne({ _id: row._id }, { $set: { model: verified.model } });
    return { did, ep: Number.isInteger(fresh.authEpoch) ? fresh.authEpoch : 0 };
  }
  const anyBefore = await Device.exists({ userId: user._id });
  const newAccount = fresh.createdAt && now.getTime() - new Date(fresh.createdAt).getTime() < KNOWN_AFTER_MS;
  const knownAt = !anyBefore && newAccount ? now : new Date(now.getTime() + KNOWN_AFTER_MS);
  await Device.updateOne(
    { userId: user._id, installationId: did },
    {
      // Round 3 (S3): a (re)activation clears eraseJti, so an erase token the device held before it was signed out
      // never works again; the session issued next mints its fresh one (mintEraseToken).
      $set: { publicKey: verified.publicKey, model: verified.model || '', activeSince: now, knownAt, revokedAt: null, revokedWhy: null, purgeAt: null, eraseJti: null },
      $setOnInsert: { firstSeenAt: now },
    },
    { upsert: true },
  );
  await User.updateOne({ _id: user._id }, { $set: { activeDeviceId: did } });
  await revokeOthers(user._id, did, now, 'replaced');
  const ep = await require('./epoch').bumpEpoch(user._id, 'other_phone', { keepDid: did });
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

// True when `did` is the account's active, unrevoked device (OPEN-06: the erase token deletes only from it).
async function isActive(userId, did) {
  if (!did) return false;
  const u = await User.findById(userId).select('activeDeviceId').lean();
  if (!u || u.activeDeviceId !== did) return false;
  return Boolean(await Device.exists({ userId, installationId: did, revokedAt: null }));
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
// → { eraseToken, expiresAt } or null when the device is unknown or revoked.
async function mintEraseToken(userId, did, now = new Date()) {
  if (!did) return null;
  const ttlSec = P.ERASE_TOKEN_TTL_DAYS * P.DAY;
  const eraseToken = signTyped('erase', { userId: String(userId), did }, ttlSec);
  const { jti } = jwt.decode(eraseToken);
  const updated = await Device.updateOne(
    { userId, installationId: did, revokedAt: null },
    { $set: { eraseJti: jti } },
  );
  if (updated.matchedCount !== 1) return null;
  return { eraseToken, expiresAt: new Date(now.getTime() + ttlSec * 1000).toISOString() };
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
  issueNonce, spendNonce, verifyInstallation, activate, isKnown, isActive, eraseTokenCurrent, mintEraseToken, revokeOthers,
};
