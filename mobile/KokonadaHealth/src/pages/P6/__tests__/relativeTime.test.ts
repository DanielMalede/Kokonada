import { relativeAgo, RELATIVE_TICK_MS } from '../relativeTime.ts';

// The page-local formatter behind "Last signal {time}" (R2): whole minutes, worded by the draft key body.age.
describe('relativeAgo', () => {
  const min = 60_000;
  it('under a minute is 0 minutes (the key words it as just now)', () => {
    expect(relativeAgo(0)).toEqual({ key: 'body.age', minutes: 0 });
    expect(relativeAgo(59_999)).toEqual({ key: 'body.age', minutes: 0 });
  });
  it('a clock that ran backwards, or no number, reads as 0, never a negative count', () => {
    expect(relativeAgo(-5 * min)).toEqual({ key: 'body.age', minutes: 0 });
    expect(relativeAgo(Number.NaN)).toEqual({ key: 'body.age', minutes: 0 });
  });
  it('whole minutes, rounded down', () => {
    expect(relativeAgo(min)).toEqual({ key: 'body.age', minutes: 1 });
    expect(relativeAgo(3 * min + 59_000)).toEqual({ key: 'body.age', minutes: 3 });
    expect(relativeAgo(125 * min)).toEqual({ key: 'body.age', minutes: 125 });
  });
  it('ticks at least twice a minute, so a minute never reads stale by a whole one', () => {
    expect(RELATIVE_TICK_MS).toBeLessThanOrEqual(30_000);
  });
});
