import { formatDay, isLastNight, nightDay, relativeAge, relativeKey } from '../model/relativeTime.ts';

// The page's own age words (E2E #90): "7,035 minutes ago" is never shown; the unit steps up with the age.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

describe('relativeAge', () => {
  it.each([
    [0, { unit: 'minutes', count: 0 }],
    [59 * MIN + 59_000, { unit: 'minutes', count: 59 }],
    [60 * MIN, { unit: 'hours', count: 1 }],
    [47 * HOUR + 59 * MIN, { unit: 'hours', count: 47 }],
    [48 * HOUR, { unit: 'days', count: 2 }],
    [7_035 * MIN, { unit: 'days', count: 4 }],
    [29 * DAY + 23 * HOUR, { unit: 'days', count: 29 }],
  ] as const)('%d ms', (ms, want) => {
    expect(relativeAge(ms, NOW)).toEqual(want);
  });

  it('past thirty days it is a date, the day the reading is from', () => {
    expect(relativeAge(98_703 * MIN, NOW)).toEqual({ unit: 'date', at: NOW - 98_703 * MIN });
  });

  it('maps a unit to its key in the family (minutes keep the family key)', () => {
    expect(relativeKey('body.age', 'minutes')).toBe('body.age');
    expect(relativeKey('body.age', 'hours')).toBe('body.age.hours');
    expect(relativeKey('body.lastUpdated', 'days')).toBe('body.lastUpdated.days');
    expect(relativeKey('body.checked', 'date')).toBe('body.checked.date');
  });
});

describe('the night', () => {
  it('reads the night day from an ISO timestamp or a plain date, never from the local zone', () => {
    expect(nightDay('2026-10-01T00:00:00.000Z')).toBe(Date.UTC(2026, 9, 1));
    expect(nightDay('2026-12-07')).toBe(Date.UTC(2026, 11, 7));
    expect(nightDay('last tuesday')).toBeNull();
    expect(nightDay(null)).toBeNull();
  });

  it('is "last night" only for today\'s or yesterday\'s night', () => {
    expect(isLastNight(Date.UTC(2026, 11, 9), NOW)).toBe(true);
    expect(isLastNight(Date.UTC(2026, 11, 8), NOW)).toBe(true);
    expect(isLastNight(Date.UTC(2026, 11, 7), NOW)).toBe(false);
    expect(isLastNight(Date.UTC(2026, 9, 1), NOW)).toBe(false);
    expect(isLastNight(null, NOW)).toBe(false);
  });

  it('formats a day as a local-language date, with no ISO or time left in it', () => {
    const t = formatDay(Date.UTC(2026, 9, 1), 'en');
    expect(t).toMatch(/2026/);
    expect(t).not.toMatch(/T\d|Z$|00:00/);
  });
});
