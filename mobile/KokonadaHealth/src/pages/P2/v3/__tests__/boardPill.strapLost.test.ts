// UI-1147 (audit4 row 11, prototype :521 bleLost): a paired strap that gave readings and has been silent past the health cards'
// limit (STRAP_LOST_MS, the same "lost" as the Body screen's card) is the pill's "the strap disconnected", aged from its last
// reading; while it reads, or before it was ever heard, or while Android's permission is off, it is not.
import { pillOf } from '../../../../state/v3/boardHeader';
import { STRAP_LOST_MS } from '../../../../state/v3/healthCards';
import { nextLookMs, titleAgeKey } from '../BoardPill';

const NOW = 10_000_000;
const MIN = 60_000;
const state = (o: { seenAgo?: number | null; blocked?: boolean; searching?: boolean; liveAgo?: number | null } = {}) => ({
  grantId: 'g1', withdrawPending: false, pulse: { data: null },
  liveHr: o.liveAgo === undefined || o.liveAgo === null ? null : { bpm: 70, at: NOW - o.liveAgo },
  device: {
    strap: { name: 'Polar H10', state: o.searching ? 'searching' : 'idle' }, strapBlocked: !!o.blocked,
    strapSeenAt: o.seenAgo === undefined || o.seenAgo === null ? null : NOW - o.seenAgo, hcLost: false, hcDenied: false, hcGrant: 'none',
  },
}) as never;

describe('the lost strap in the pill', () => {
  it('silent past the limit: lost, with the age of the last reading', () => {
    expect(pillOf(state({ seenAgo: 2 * MIN + 5_000 }), NOW)).toEqual({ kind: 'strapLost', age: 'min', ageN: 2 });
    expect(pillOf(state({ seenAgo: 3 * 60 * MIN }), NOW)).toEqual({ kind: 'strapLost', age: 'hours', ageN: 3 });
  });
  it('not lost: within the limit, never heard, permission off, or reconnecting', () => {
    expect(pillOf(state({ seenAgo: STRAP_LOST_MS - 1 }), NOW).kind).not.toBe('strapLost');
    expect(pillOf(state({ seenAgo: null }), NOW).kind).not.toBe('strapLost');
    expect(pillOf(state({ seenAgo: 5 * MIN, blocked: true }), NOW).kind).not.toBe('strapLost');
    expect(pillOf(state({ seenAgo: 5 * MIN, searching: true }), NOW)).toEqual({ kind: 'strapSearching' });
  });
  it('looked at again each minute, and the title tells its age', () => {
    expect(nextLookMs({ kind: 'strapLost', age: 'min', ageN: 2 }, null, NOW)).toBe(MIN);
    // a strap that stopped 40 s ago turns lost 20 s later, whatever the pill says meanwhile
    expect(nextLookMs({ kind: 'noReading' }, NOW - 40_000, NOW)).toBe(STRAP_LOST_MS - 40_000 + 1);
    expect(titleAgeKey({ kind: 'strapLost', age: 'min', ageN: 2 })).toBe('min:0');
    expect(titleAgeKey({ kind: 'strapLost', age: 'hours', ageN: 3 })).toBe('hours:3');
  });
});
