'use strict';

// The account epoch (D-10 `authEpoch`; docs/contracts/http.md § Tokens, BE-124). Access, offer and stepup tokens
// carry the epoch they were issued under as `ep`; a route or a socket accepts one only while it equals the
// account's current epoch, read from MongoDB (never Redis, which fails open). A token minted before typing
// carries no `ep` and reads as epoch 0, so every client in the field keeps working until its account's first
// "sign out everywhere".

const User = require('../../models/User');

const asEpoch = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);

function tokenEpoch(claims) {
  return asEpoch(claims?.ep);
}

function userEpoch(user) {
  return asEpoch(user?.authEpoch);
}

function epochHolds(claims, user) {
  return tokenEpoch(claims) === userEpoch(user);
}

// The account's current epoch, or null when there is no live account.
async function currentEpoch(userId) {
  const u = await User.findById(userId).select('authEpoch deletedAt').lean();
  if (!u || u.deletedAt) return null;
  return userEpoch(u);
}

// Signs the account out everywhere it holds a session (R-33): the epoch moves first (from that moment every
// access, offer and stepup token issued before is refused), then every refresh family is revoked, then the
// sockets are told (S-17; by the caller, after its answer, in moveEpoch). `keepDid` is the installation that asked, if any: its sockets close without
// auth_revoked because the caller hands it a fresh session. `beforeTold` runs once the sessions are refused and before the
// sockets close; it must not throw. → the new epoch, or null when there is no account.
async function bumpEpoch(userId, reason, { keepDid = null, keepJti = null, beforeTold = null } = {}) {
  const ep = await moveEpoch(userId);
  if (ep !== null && beforeTold) await beforeTold();
  if (ep !== null) await require('./authChannel').publish({ userId, ep, reason, keepDid, keepJti });
  return ep;
}

// The first two steps alone. BE-856: a route that answers its own phone with a new session tells the sockets only once that
// answer has gone out (authController tellSockets). Told before it, the phone refreshes at once with the pair that was just
// revoked, and a refused refresh ends its session. Every other phone is out from here on; its socket closes a moment later.
async function moveEpoch(userId) {
  const u = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $inc: { authEpoch: 1 } },
    { new: true, projection: { authEpoch: 1 } },
  ).lean();
  if (!u) return null;
  const ep = userEpoch(u);
  // Lazy: tokenService and the channel pull in the token and socket graph.
  await require('./tokenService').revokeAllForUser(userId);
  return ep;
}

module.exports = { tokenEpoch, userEpoch, epochHolds, currentEpoch, bumpEpoch, moveEpoch };
