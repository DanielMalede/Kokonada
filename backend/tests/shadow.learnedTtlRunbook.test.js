'use strict';

// RA-2 / security-auditor on #379 at 69b5039 (S2): BE-573 moved RewardEvent and PersonalWeights to 90 days of
// inactivity, but Mongo keeps an existing TTL index's expireAfterSeconds on a redeploy. The production verifier
// must read both indexes and report a 365-day one with the collMod command that fixes it.

const { TTL_INDEX_RUNBOOKS, checkTtlIndex } = require('../scripts/verifyProdRunbooks');
const { RETENTION_DAYS: REWARD_DAYS } = require('../app/models/RewardEvent');
const { RETENTION_DAYS: WEIGHTS_DAYS } = require('../app/models/PersonalWeights');

const NINETY_DAYS_S = 7776000;

describe.each([
  ['rewardevents', REWARD_DAYS],
  ['personalweights', WEIGHTS_DAYS],
])('the %s updatedAt TTL', (collection, modelDays) => {
  const spec = () => TTL_INDEX_RUNBOOKS.find((s) => s.collection === collection);

  it('is a runbook check at 90 days, the same window the model builds', () => {
    expect(spec()).toMatchObject({ collection, field: 'updatedAt', expectedSeconds: NINETY_DAYS_S });
    expect(modelDays * 86400).toBe(NINETY_DAYS_S);
  });

  it('a 365-day index is reported with its collMod command; a 90-day one passes; a missing one fails', () => {
    const old = checkTtlIndex([{ name: 'updatedAt_1', key: { updatedAt: 1 }, expireAfterSeconds: 31536000 }], spec());
    expect(old.status).toBe('FAIL');
    expect(old.message).toContain(`db.runCommand({ collMod: '${collection}', index: { keyPattern: { updatedAt: 1 }, expireAfterSeconds: 7776000 } })`);
    expect(checkTtlIndex([{ name: 'updatedAt_1', key: { updatedAt: 1 }, expireAfterSeconds: NINETY_DAYS_S }], spec()).status).toBe('PASS');
    expect(checkTtlIndex([], spec()).status).toBe('FAIL');
  });
});
