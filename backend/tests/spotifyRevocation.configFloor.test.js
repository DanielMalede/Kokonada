'use strict';

// RA-1 (the resilience-auditor at d2ee81a, S2): the revocation day settings can never make the safeguards
// vanish. A confirm window under 1 day would confirm a mark in the very run that made it (no re-check on a
// later day); a hold bound at or below the confirm window leaves the breaker no day to hold.

jest.mock('../app/services/spotify', () => ({}));
jest.mock('../app/services/privacy/spotifyErasure', () => ({}));
jest.mock('../app/models/User', () => ({}));

const revocation = require('../app/services/privacy/spotifyRevocation');

const KEYS = ['SPOTIFY_REVOCATION_CONFIRM_DAYS', 'SPOTIFY_REVOCATION_HOLD_MAX_DAYS', 'SPOTIFY_REVOCATION_BREAKER_MIN', 'SPOTIFY_REVOCATION_BREAKER_RATIO'];
afterEach(() => { for (const k of KEYS) delete process.env[k]; });

it.each([['0'], ['0.01'], ['0.5']])('CONFIRM_DAYS=%s never confirms a mark in the run that made it', (v) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = v;
  expect(revocation._config().confirmDays).toBeGreaterThanOrEqual(1);
});

it.each([['3', '3'], ['3', '1'], ['3', '0'], ['1', '1'], ['2', '2'], ['2', '4']])('CONFIRM_DAYS=%s HOLD_MAX_DAYS=%s keeps at least one held day', (c, h) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = c;
  process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = h;
  const cfg = revocation._config();
  expect(cfg.holdMaxDays).toBeGreaterThanOrEqual(cfg.confirmDays + 1);
  expect(cfg.holdMaxDays).toBeLessThanOrEqual(3);
});

// The owner's ruling of 2026-12-09 ("shorten by a day"; compliance-auditor F1 on #365 at 4df7b53): the
// confirm window is at most 2 days and the hold bound at most 3, so a held erasure lands under 5 days from
// the user's revocation even when the daily pass only finds it a day later.
it.each([['3'], ['10'], ['2.5']])('CONFIRM_DAYS=%s is capped at 2, clamped', (v) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = v;
  expect(revocation._config()).toMatchObject({ confirmDays: 2, clamped: true });
});

it.each([['4'], ['30']])('HOLD_MAX_DAYS=%s is capped at 3, clamped', (v) => {
  process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = v;
  expect(revocation._config()).toMatchObject({ holdMaxDays: 3, clamped: true });
});

it('the defaults are a 2-day confirm window and a 3-day hold bound', () => {
  expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: false });
});

it.each([['junk'], ['0'], ['0.5']])('an unreadable or too-small CONFIRM_DAYS=%s falls back to 2', (v) => {
  process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = v;
  expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: true });
});

// Architect 4 / SEC365-1 (at 4df7b53): the breaker settings can never switch the breaker off. BREAKER_MIN
// is [1, 3] and BREAKER_RATIO (0, 0.1]; a value out of range or unreadable falls back to the default
// (3 and 0.1) and is named in the run line (config=clamped).
it.each([['0'], ['-2'], ['4'], ['100'], ['0.5'], ['junk']])('BREAKER_MIN=%s falls back to 3, clamped', (v) => {
  process.env.SPOTIFY_REVOCATION_BREAKER_MIN = v;
  expect(revocation._config()).toMatchObject({ breakerMin: 3, clamped: true });
});

it.each([['1', 1], ['2', 2], ['3', 3]])('BREAKER_MIN=%s is kept', (v, expected) => {
  process.env.SPOTIFY_REVOCATION_BREAKER_MIN = v;
  expect(revocation._config()).toMatchObject({ breakerMin: expected, clamped: false });
});

it.each([['0'], ['-0.1'], ['0.11'], ['0.5'], ['1'], ['junk']])('BREAKER_RATIO=%s falls back to 0.1, clamped', (v) => {
  process.env.SPOTIFY_REVOCATION_BREAKER_RATIO = v;
  expect(revocation._config()).toMatchObject({ breakerRatio: 0.1, clamped: true });
});

it.each([['0.1', 0.1], ['0.05', 0.05], ['0.001', 0.001]])('BREAKER_RATIO=%s is kept', (v, expected) => {
  process.env.SPOTIFY_REVOCATION_BREAKER_RATIO = v;
  expect(revocation._config()).toMatchObject({ breakerRatio: expected, clamped: false });
});
