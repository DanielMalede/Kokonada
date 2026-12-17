'use strict';

// Devices and the one active phone (D-11; docs/contracts/http.md H-33, H-42, H-45, H-47). Nothing here logs an
// installation id, a key or a token.

const jwt = require('jsonwebtoken');
const Device = require('../../models/Device');
const { signTyped } = require('./typedTokens');
const P = require('./params');

const DAY_MS = P.DAY * 1000;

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
async function revokeOthers(userId, keepDid = null, now = new Date()) {
  const filter = { userId, revokedAt: null };
  if (keepDid) filter.installationId = { $ne: keepDid };
  await Device.updateMany(filter, {
    $set: { revokedAt: now, activeSince: null, knownAt: null, purgeAt: new Date(now.getTime() + P.DEVICE_PURGE_DAYS * DAY_MS) },
  });
}

module.exports = { mintEraseToken, revokeOthers };
