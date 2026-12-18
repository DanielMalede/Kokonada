'use strict';

// Seam SM-8 — services/account/ageBand.js (docs/contracts/README.md SM-8, OPEN-23). `isMinorAt(userId, date)`
// returns a Promise<boolean>; the seam answers false for everyone (every tester is an adult and User has no age
// field yet). Track 6 replaces the body; the teen path is tested by injection, never by this stub.

const ageBand = require('../app/services/account/ageBand');

describe('SM-8 services/account/ageBand.js', () => {
  it('isMinorAt resolves false (OPEN-23 stub)', async () => {
    const out = ageBand.isMinorAt('64b000000000000000000001', new Date('2026-12-17T00:00:00Z'));
    expect(out).toBeInstanceOf(Promise);
    await expect(out).resolves.toBe(false);
  });

  it('resolves false for any input, without touching the database', async () => {
    for (const args of [[undefined, undefined], ['u', new Date(0)], [null, 'not a date']]) {
      await expect(ageBand.isMinorAt(...args)).resolves.toBe(false);
    }
  });
});
