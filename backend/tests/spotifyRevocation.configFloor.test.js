'use strict';

// RA-1 (the resilience-auditor at d2ee81a, S2): the revocation day settings can never make the safeguards
// vanish. A confirm window under 1 day would confirm a mark in the very run that made it (no re-check on a
// later day); a hold bound at or below the confirm window leaves the breaker no day to hold.

jest.mock('../app/services/spotify', () => ({}));
jest.mock('../app/services/privacy/spotifyErasure', () => ({}));
jest.mock('../app/models/User', () => ({}));

const revocation = require('../app/services/privacy/spotifyRevocation');

const KEYS = ['SPOTIFY_REVOCATION_CONFIRM_DAYS', 'SPOTIFY_REVOCATION_HOLD_MAX_DAYS'];
afterEach(() => { for (const k of KEYS) delete process.env[k]; });

it.each([['0'], ['0.01'], ['0.5']])('CONFIRM_DAYS=%s never confirms a mark in the run that made it', (v) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = v;
  expect(revocation._config().confirmDays).toBeGreaterThanOrEqual(1);
});

it.each([['3', '3'], ['3', '1'], ['3', '0'], ['1', '1'], ['2', '2']])('CONFIRM_DAYS=%s HOLD_MAX_DAYS=%s keeps at least one held day', (c, h) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = c;
  process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = h;
  const cfg = revocation._config();
  expect(cfg.holdMaxDays).toBeGreaterThanOrEqual(cfg.confirmDays + 1);
  expect(cfg.holdMaxDays).toBeLessThanOrEqual(4);
});
