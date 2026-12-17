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

module.exports = { tokenEpoch, userEpoch, epochHolds, currentEpoch };
