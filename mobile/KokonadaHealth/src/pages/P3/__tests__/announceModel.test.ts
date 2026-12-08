import { ANNOUNCE_MIN_GAP_MS, createAnnounceLimiter } from '../model/announceModel';

// P3 spec §3 "track change, or a Live set": one rate-limited announcement. A new item says trackChanged; the first item
// of a Live set that arrived in the foreground says liveArrived. Nothing at the first item and nothing for the same one.

describe('createAnnounceLimiter', () => {
  it('says nothing for the first item, nor for the same item again', () => {
    const a = createAnnounceLimiter();
    expect(a.next({ trackId: 't1', live: false }, 0)).toBeNull();
    expect(a.next({ trackId: 't1', live: false }, 10_000)).toBeNull();
  });

  it('a new item says trackChanged; a Live set arriving says liveArrived', () => {
    const a = createAnnounceLimiter();
    a.next({ trackId: 't1', live: false }, 0);
    expect(a.next({ trackId: 't2', live: false }, 10_000)).toBe('playing.trackChanged.a11y');
    expect(a.next({ trackId: 'l1', live: true }, 20_000)).toBe('playing.liveArrived.a11y');
    expect(a.next({ trackId: 'l2', live: true }, 30_000)).toBe('playing.trackChanged.a11y');
  });

  it('is rate-limited: a change inside the gap is not announced, and the next one after it is', () => {
    const a = createAnnounceLimiter();
    a.next({ trackId: 't1', live: false }, 0);
    expect(a.next({ trackId: 't2', live: false }, 10_000)).not.toBeNull();
    expect(a.next({ trackId: 't3', live: false }, 10_000 + ANNOUNCE_MIN_GAP_MS - 1)).toBeNull();
    expect(a.next({ trackId: 't4', live: false }, 10_000 + ANNOUNCE_MIN_GAP_MS)).not.toBeNull();
  });

  it('nothing playing in between does not count as an item', () => {
    const a = createAnnounceLimiter();
    a.next({ trackId: 't1', live: false }, 0);
    expect(a.next({ trackId: null, live: false }, 10_000)).toBeNull();
    expect(a.next({ trackId: 't2', live: false }, 20_000)).toBe('playing.trackChanged.a11y');
  });
});
