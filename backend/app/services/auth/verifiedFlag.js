'use strict';

// SEC-382-1: which password accounts are unverified signups. Not `emailVerified: false`: legacy Identities store an
// explicit false (the old Identity.create), and Mongoose writes a schema default it filled at load on the next
// save() (gh-2558). The one positive marker is `signupPendingAt`, written only by the email signup (H-30) on the
// User and the Identity, and cleared on verify (H-31) or a reset. Everything else is legacy and verified.
function isPendingSignup(doc) {
  if (!doc) return false;
  const read = (path) => (typeof doc.get === 'function' ? doc.get(path) : doc[path]);
  const pending = read('signupPendingAt');
  return pending !== undefined && pending !== null && read('emailVerified') !== true;
}

const isVerified = (doc) => Boolean(doc) && !isPendingSignup(doc);

// A Mongo filter that matches only a pending signup (for the guarded deletes).
const PENDING_FILTER = Object.freeze({ signupPendingAt: { $ne: null }, emailVerified: { $ne: true } });

module.exports = { isPendingSignup, isVerified, PENDING_FILTER };
