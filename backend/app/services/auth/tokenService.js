'use strict';

// Session issuance: short-lived access JWT + opaque rotating refresh token.
// Rotation follows the OAuth "refresh token rotation" model: every answered use
// of a refresh token retires it and mints a successor in the same family; a use
// the server fails to answer retires nothing. Presenting a retired token means
// it leaked (or the response was lost) — either way the whole family is revoked
// and the user re-authenticates.

const crypto = require('crypto');
const RefreshToken = require('../../models/RefreshToken');
const { signTyped } = require('./typedTokens');

const REFRESH_PREFIX = 'krt_';
const MAX_PRESENTED_LENGTH = 512;

function accessTtl() {
  return process.env.AUTH_ACCESS_TTL || '15m';
}

// AUTH_ACCESS_TTL in whole seconds: '900', '900s', '15m', '1h' or '1d'. A misconfigured value throws on every
// sign, as jsonwebtoken did with the string form, so a bad deploy is loud and never silently re-timed.
const TTL_UNIT_S = { s: 1, m: 60, h: 3600, d: 86400 };
function accessTtlSec() {
  const m = /^(\d+)([smhd]?)$/.exec(String(accessTtl()).trim());
  const sec = m ? Number(m[1]) * TTL_UNIT_S[m[2] || 's'] : 0;
  if (!Number.isInteger(sec) || sec <= 0) {
    throw new Error('"expiresIn" should be a number of seconds or string representing a timespan');
  }
  return sec;
}

function refreshTtlMs() {
  const days = Number(process.env.AUTH_REFRESH_TTL_DAYS) || 30;
  return days * 24 * 60 * 60 * 1000;
}

function hashToken(plain) {
  return crypto.createHash('sha256').update(plain).digest('hex');
}

// BE-124: a typed access token. `ep` is the account epoch the session was issued under; `did` is the installation
// (Device.installationId) or null for a client that sent none.
function signAccessToken(userId, { ep = 0, did = null } = {}) {
  return signTyped('access', { userId: String(userId), ep, did }, accessTtlSec());
}

async function mintRefresh(userId, familyId, now, { ep = 0, did = null } = {}) {
  const plain = REFRESH_PREFIX + crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + refreshTtlMs());
  await RefreshToken.create({
    userId,
    tokenHash: hashToken(plain),
    familyId,
    status: 'active',
    expiresAt,
    deviceId: did,
    ep,
  });
  return { plain, expiresAt };
}

// issueSession(userId, { ep, did, now }) — one new refresh family. The caller passes the epoch it read (or just
// bumped) on the user; a Date as the second argument is the pre-track-6 form (epoch 0, no device).
async function issueSession(userId, opts = {}) {
  const { now = new Date(), ep = 0, did = null } = opts instanceof Date ? { now: opts } : opts;
  const familyId = crypto.randomUUID();
  const { plain, expiresAt } = await mintRefresh(userId, familyId, now, { ep, did });
  return { token: signAccessToken(userId, { ep, did }), refreshToken: plain, refreshExpiresAt: expiresAt };
}

async function revokeFamily(familyId) {
  await RefreshToken.updateMany({ familyId }, { $set: { status: 'revoked' } });
}

// Every family of the account, signed out by an epoch bump (R-33): a later refresh answers 'revoked'.
async function revokeAllForUser(userId) {
  await RefreshToken.updateMany({ userId }, { $set: { status: 'revoked', revokedReason: 'epoch' } });
}

// BE-873 (H-53): every family of one phone of the account.
async function revokeForDevice(userId, deviceId) {
  if (deviceId) await RefreshToken.updateMany({ userId, deviceId }, { $set: { status: 'revoked' } });
}

// rotate(presented, now?, { currentEpoch?, signedOut? }) — currentEpoch(userId) → the account's epoch, or null for no
// account; signedOut(userId, did) → true when that phone was signed out.
async function rotate(presented, now = new Date(), { currentEpoch = null, signedOut = null } = {}) {
  if (
    typeof presented !== 'string' ||
    !presented.startsWith(REFRESH_PREFIX) ||
    presented.length > MAX_PRESENTED_LENGTH
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const tokenHash = hashToken(presented);

  // Atomic claim first — exactly one concurrent caller can retire an active token.
  const claimed = await RefreshToken.findOneAndUpdate(
    { tokenHash, status: 'active' },
    { $set: { status: 'rotated', rotatedAt: now } },
  );

  if (!claimed) {
    const existing = await RefreshToken.findOne({ tokenHash });
    if (!existing) return { ok: false, reason: 'invalid' };
    // A family an epoch bump signed out (revokeAllForUser) answers 'revoked', which the route words as
    // SESSION_REVOKED. Any other replay of a spent or revoked token burns the lineage.
    if (existing.status === 'revoked' && existing.revokedReason === 'epoch') return { ok: false, reason: 'revoked' };
    await revokeFamily(existing.familyId);
    return { ok: false, reason: 'reused' };
  }

  if (claimed.expiresAt && claimed.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, reason: 'expired' };
  }

  // A token is spent only once its rotation answers (RA-8). If signing or storing the successor
  // throws, the route answers 500 and the client presents this same token again; a claim left
  // standing would read that retry as a replay and burn the family. Signing goes first, so its
  // failure stores no successor.
  // The successor keeps the family's device and epoch. With `currentEpoch` (the refresh route passes it) the
  // account's epoch is read AFTER the successor is stored: a family minted under an older epoch is revoked, the
  // successor with it, and answers 'revoked'. Read after the store, a bump that lands later still reaches the
  // successor through its own revokeAllForUser, so no signed-out phone keeps a family.
  const bound = { ep: Number.isInteger(claimed.ep) ? claimed.ep : 0, did: claimed.deviceId ?? null };
  let minted = null;
  try {
    const token = signAccessToken(claimed.userId, bound);
    minted = await mintRefresh(claimed.userId, claimed.familyId, now, bound);
    if (currentEpoch) {
      const ep = await currentEpoch(String(claimed.userId));
      if (ep !== bound.ep) {
        await RefreshToken.updateMany({ familyId: claimed.familyId }, { $set: { status: 'revoked', revokedReason: 'epoch' } });
        return { ok: false, reason: 'revoked' };
      }
    }
    // BE-873: read after the store for the same reason: a sign-out marks the phone first and revokes its families after.
    if (signedOut && (await signedOut(claimed.userId, bound.did))) {
      await revokeFamily(claimed.familyId);
      return { ok: false, reason: 'signed_out' };
    }
    return { ok: true, token, refreshToken: minted.plain, refreshExpiresAt: minted.expiresAt };
  } catch (err) {
    // A successor stored before the failure was never handed out: retire it, so the restored token stays the
    // family's only active member.
    if (minted) await retireUnsent(minted.plain);
    await restoreClaim(tokenHash, now);
    throw err;
  }
}

async function retireUnsent(plain) {
  try {
    await RefreshToken.updateMany({ tokenHash: hashToken(plain), status: 'active' }, { $set: { status: 'rotated', rotatedAt: new Date(0) } });
  } catch (err) {
    console.error(`[tokenService] rotate successor-retire outcome=failed error=${errorType(err)}`);
  }
}

// Undoes this request's own claim: the filter is exactly what the claim wrote, so a token the
// family's revocation reached meanwhile (a concurrent replay) is 'revoked' and stays revoked.
// Never throws over the caller's error. Its only report is one closed-token line: the error's
// class, never its text (a driver message can quote the filter, the token's hash among it).
async function restoreClaim(tokenHash, rotatedAt) {
  try {
    await RefreshToken.findOneAndUpdate(
      { tokenHash, status: 'rotated', rotatedAt },
      { $set: { status: 'active', rotatedAt: null } },
    );
  } catch (err) {
    console.error(`[tokenService] rotate claim-restore outcome=failed error=${errorType(err)}`);
  }
}

// An error's class name, or 'Error' — never its message.
function errorType(err) {
  const name = err?.name;
  return typeof name === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(name) ? name : 'Error';
}

// Logout path: kill the family a presented (still-valid) refresh token belongs to.
async function revokePresented(presented) {
  if (typeof presented !== 'string' || !presented.startsWith(REFRESH_PREFIX) || presented.length > MAX_PRESENTED_LENGTH) {
    return false;
  }
  const existing = await RefreshToken.findOne({ tokenHash: hashToken(presented) });
  if (!existing) return false;
  await revokeFamily(existing.familyId);
  return true;
}

module.exports = { issueSession, rotate, revokeFamily, revokeAllForUser, revokeForDevice, revokePresented };
