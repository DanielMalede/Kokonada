'use strict';

// BE-859: the general limit of a call with a valid access token (services/limits/sharedBudget.js). It counted per address,
// 100 in 15 minutes for everyone behind it; one phone's busy quarter of an hour is about 75 requests, so two phones in one home,
// or strangers behind one carrier address, refused each other. Now (docs/contracts/parameters.md P-38, both PROPOSED):
//   account   300 in 15 minutes, from any address and on every server: four busy quarters of one phone at once.
//   address   1,000 in 15 minutes over all its signed-in calls: many accounts behind one address are still bounded.
// The keys name the account and the address by a keyed pseudonym, never in the clear, hold a count of requests alone and live
// 15 minutes, so they need no entry in the user-scoped registry of userRedisPurge.

const { keyedPseudonym } = require('../../utils/encryption');
const { takeShared } = require('./sharedBudget');

const WINDOW_MS = 15 * 60_000;
const PER_ACCOUNT = 300;
const PER_ADDRESS = 1000;
const tag = (kind, value) => `api-budget:${kind}:${keyedPseudonym(`kokonada:api-budget-${kind}:v1`, value).slice(0, 22)}`;

/** Counts one signed-in call. `address`: as the limits group it (express-rate-limit's ipKeyGenerator). */
const takeSignedIn = (userId, address) => takeShared([
  { key: tag('account', String(userId)), max: PER_ACCOUNT, ms: WINDOW_MS },
  { key: tag('address', String(address)), max: PER_ADDRESS, ms: WINDOW_MS },
]);

module.exports = { takeSignedIn };
