'use strict';

// BE-373 (the security-auditor on #365 at 4df7b53, SEC365-4): SPOTIFY_TOKEN_HEALTH_CRON was taken as given.
// The revocation check's day counts assume one run a day at least, so a pattern that fires less often
// (or one that cannot be read) falls back to the default `15 3 * * *`, with one line naming the fallback.
// The check reads the pattern with the same cron parser BullMQ schedules it with (cron-parser).

jest.mock('../app/services/privacy/spotifyRevocation', () => ({ runTokenHealth: jest.fn() }));

const { tokenHealthCron, DEFAULT_TOKEN_HEALTH_CRON } = require('../app/workers/spotifyTokenHealth.worker');

let lines;
beforeEach(() => {
  lines = [];
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation((...a) => lines.push(a.join(' ')));
});
afterEach(() => jest.restoreAllMocks());

it('the default is 03:15 daily', () => {
  expect(DEFAULT_TOKEN_HEALTH_CRON).toBe('15 3 * * *');
});

it.each([
  [undefined],
  [''],
])('an unset value (%p) takes the default, silently', (raw) => {
  expect(tokenHealthCron(raw)).toBe('15 3 * * *');
  expect(lines).toEqual([]);
});

it.each([
  ['15 3 * * *'],
  ['0 4 * * *'],
  ['*/30 * * * *'],
  ['0 */6 * * *'],
  ['0 0,12 * * *'],
  ['0 23 * * *'],
  ['59 23 * * *'],
])('a pattern that fires at least once a day (%s) is kept, silently', (raw) => {
  expect(tokenHealthCron(raw)).toBe(raw);
  expect(lines).toEqual([]);
});

it.each([
  ['0 3 */2 * *'], // every other day
  ['15 3 * * 1-5'], // weekdays only: a 3-day gap over the weekend
  ['15 3 * * 0'], // weekly
  ['0 3 1 * *'], // monthly
  ['0 3 1-28 * *'], // the month's last days skipped
  ['* * 1 * *'], // every minute, on one day a month
  ['0 3 * 1-11 *'], // December skipped
  ['15 3 29 2 *'], // once in four years
])('a pattern that fires less often than daily (%s) falls back to 15 3 * * *, in one line', (raw) => {
  expect(tokenHealthCron(raw)).toBe('15 3 * * *');
  const named = lines.filter((l) => l.includes('[spotifyTokenHealth]'));
  expect(named).toHaveLength(1);
  expect(named[0]).toContain('15 3 * * *');
  expect(named[0]).toContain(raw);
});

it.each([['junk'], ['99 99 * * *'], ['15 3 * *']])('an unreadable pattern (%s) falls back too', (raw) => {
  expect(tokenHealthCron(raw)).toBe('15 3 * * *');
  expect(lines.filter((l) => l.includes('[spotifyTokenHealth]'))).toHaveLength(1);
});

it('a value that is not shaped like a cron pattern is never quoted in the line', () => {
  const raw = 'eyJhbGciOiJIUzI1NiJ9.secret-looking-value';
  expect(tokenHealthCron(raw)).toBe('15 3 * * *');
  const named = lines.filter((l) => l.includes('[spotifyTokenHealth]'));
  expect(named).toHaveLength(1);
  expect(named[0]).not.toContain('secret-looking');
  expect(named[0]).not.toContain('eyJ');
});
