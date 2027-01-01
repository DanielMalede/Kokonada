'use strict';

// RA-4 (#379): the account-erasure tombstone. Between the first delete of an account's cascade and the delete of its
// User document the account's token is still valid, so a set door or a set route could write a NextPlan, a Moment, a
// change row or a learning row back into a collection the cascade already emptied. The cascade writes
// `erasing:<userId>` BEFORE its first delete; every write door of track 3 refuses while it stands.
//
// In the live store (Redis, or the in-process map where there is no Redis). It must outlive the cascade, so it is
// deliberately not in the purge registry (utils/userRedisPurge.js) and the cascade's own purge does not lift it; it
// expires on its own (ERASING_TTL_S, far longer than any cascade). An erased account leaves no key that names it:
// the key carries a keyed pseudonym of the id (utils/encryption.js keyedPseudonym, HMAC under an HKDF subkey of the
// primary key), never the id, and the value is only `true` — a self-expiring revocation record on the footing of
// the token denylist's `revoked:jti:<jti>`.

const live = require('./liveStore');
const { keyedPseudonym } = require('../../utils/encryption');

const ERASING_TTL_S = 600;
const TAG_INFO = 'kokonada:erasing-tombstone:v1';
const keyOf = (userId) => `erasing:${keyedPseudonym(TAG_INFO, String(userId))}`;

class AccountErasingError extends Error {
  constructor() {
    super('the account is being erased');
    this.name = 'AccountErasingError';
    this.code = 'ACCOUNT_ERASING';
  }
}

async function markErasing(userId) {
  await live.set(keyOf(userId), true, ERASING_TTL_S);
}

async function isErasing(userId) {
  return (await live.get(keyOf(userId))) === true;
}

/** Throws AccountErasingError while the account is being erased. A store that cannot be read throws too. */
async function assertNotErasing(userId) {
  if (await isErasing(userId)) throw new AccountErasingError();
}

/**
 * SEC-379-R3-3: the check before a write is not atomic with it. A write that passed its check just before the cascade
 * wrote the tombstone can land after the cascade's delete; so each write door checks again once its write landed and,
 * when the account is being erased, `undo()`es what it wrote and throws. A write that lands before the tombstone is
 * there is older than the cascade's deletes, which run after the tombstone, so they remove it.
 */
async function recheckAfterWrite(userId, undo) {
  if (!(await isErasing(userId))) return;
  await undo();
  throw new AccountErasingError();
}

module.exports = { markErasing, isErasing, assertNotErasing, recheckAfterWrite, AccountErasingError, ERASING_TTL_S, keyOf };
