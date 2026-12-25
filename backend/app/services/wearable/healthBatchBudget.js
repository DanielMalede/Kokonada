'use strict';

// BE-857 (W-4): the budget of POST /api/integrations/health/batch, per account, in place of the general /api/ limit, which the
// first Health Connect upload spent on its own. Counted by services/limits/sharedBudget.js: shared over the servers, and the
// process's own count when Redis is down, never "no limit".
//
// The numbers (docs/contracts/parameters.md P-37). The phone sends 30 days of heart rate, 2,000 samples a request:
//   one sample a minute 22 requests · every 10 s 130 · every 5 s 260 · every second, day and night, 1,296
//   quarter  300 in 15 minutes: the every-5-s month goes in one run.
//   day      1,500 in 24 hours: the every-second month fits in a day. It is also the ceiling against abuse, 3,000,000 samples a
//            day; the general limit alone let 9,600 requests a day through.
//   address  1,000 in 15 minutes over all its accounts (BE-874, PROPOSED): three whole every-5-s months at once and a bit.
// The keys name the account and the address by a keyed pseudonym, never in the clear, hold a count of requests alone and live a day at most, so
// they need no entry in the user-scoped registry of userRedisPurge.

const { keyedPseudonym } = require('../../utils/encryption');
const { takeShared } = require('../limits/sharedBudget');

const WINDOWS = Object.freeze([
  Object.freeze({ name: 'quarter', max: 300, ms: 15 * 60_000 }),
  Object.freeze({ name: 'day', max: 1500, ms: 24 * 60 * 60_000 }),
]);
const PER_ADDRESS = Object.freeze({ max: 1000, ms: 15 * 60_000 });
const ADDRESS_INFO = 'kokonada:health-batch-budget-address:v1';
const KEY_INFO = 'kokonada:health-batch-budget:v1';

/**
 * Counts one upload request of the account at its address (as the limits group it: express-rate-limit's ipKeyGenerator).
 * @returns {Promise<{ok:true}|{ok:false, retryAfterSec:number}>} Never throws on an outage; throws a TypeError defect.
 */
async function takeBatch(userId, address) {
  const tag = keyedPseudonym(KEY_INFO, String(userId)).slice(0, 22);
  return takeShared([
    ...WINDOWS.map(({ name, max, ms }) => ({ key: `health-batch:${name}:${tag}`, max, ms })),
    { key: `health-batch:address:${keyedPseudonym(ADDRESS_INFO, String(address)).slice(0, 22)}`, ...PER_ADDRESS },
  ]);
}

module.exports = { takeBatch };
