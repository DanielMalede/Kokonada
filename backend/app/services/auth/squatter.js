'use strict';

// A password identity of an address that was never verified, and its never-verified account, give way to whoever
// proves the address (H-51 provider sign-in, security F12; H-41 undo, RA-6). The account never had a session:
// login and verify both refuse it until the code is verified. SEC-382-1: only when BOTH documents carry the new
// signup's positive marker (`signupPendingAt`, verifiedFlag.js) and neither is verified; every other account is
// legacy and verified.
//
// RA-9: the claim comes FIRST. The pending User is taken with one guarded delete (the pending filter is part of the
// filter), so a verify that lands first leaves nothing to take and the caller answers 409; a verify that lands
// after finds no User and fails. Only the claimant erases the child data, so a verified account is never touched.

const User = require('../../models/User');
const Identity = require('../../models/Identity');
const { isPendingSignup, PENDING_FILTER } = require('./verifiedFlag');
const codes = require('./codes');
const { eraseUserChildData } = require('../privacy/erasure');

// → { identityId, userId, ownerExists, emailHash } or null when the identity is not a pending signup.
async function unverifiedSquatter(identity) {
  if (!isPendingSignup(identity)) return null;
  const owner = await User.findById(identity.userId).select('emailVerified signupPendingAt ssoProvider').lean();
  if (owner && !(isPendingSignup(owner) && owner.ssoProvider === 'password')) return null;
  const normalized = codes.normalizeEmail(identity.providerUserId);
  return {
    identityId: identity._id, userId: identity.userId, ownerExists: Boolean(owner),
    emailHash: normalized ? codes.emailHash(normalized) : undefined,
  };
}

// → true once the squatter's account is gone and its address is free; false when it was verified meanwhile.
async function claimSquatter(squatter) {
  if (squatter.ownerExists) {
    const taken = await User.findOneAndDelete({ _id: squatter.userId, ssoProvider: 'password', ...PENDING_FILTER });
    if (!taken) return false;
    await eraseUserChildData(squatter.userId, { emailHash: squatter.emailHash });
  }
  const gone = await Identity.findOneAndDelete({ _id: squatter.identityId, ...PENDING_FILTER });
  // Without an owner the Identity is the whole squatter: not matching means it was verified meanwhile.
  return squatter.ownerExists ? true : Boolean(gone);
}

// RA-32: a pending signup User that has no Identity (a signup that died between its two writes), claimed so a new signup
// of the address can take its place. Only one older than `olderThan` is taken (a younger one may be a signup in
// flight, between its User and its Identity). → true when it was taken.
async function claimOrphanUser(userId, email, olderThan) {
  const taken = await User.findOneAndDelete({
    _id: userId, ssoProvider: 'password', ...PENDING_FILTER, signupPendingAt: { $ne: null, $lt: olderThan },
  });
  if (!taken) return false;
  const normalized = codes.normalizeEmail(email);
  await eraseUserChildData(userId, { emailHash: normalized ? codes.emailHash(normalized) : undefined });
  return true;
}

module.exports = { unverifiedSquatter, claimSquatter, claimOrphanUser };
