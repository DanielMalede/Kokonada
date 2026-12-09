// P3's item-change announcement (spec §3 "track change, or a Live set"; §5 never a live region on the progress). Pure.
// A new item says playing.trackChanged.a11y; the first item of a Live set that arrived says playing.liveArrived.a11y.
// At most one announcement per ANNOUNCE_MIN_GAP_MS on a monotonic clock, so a burst of skips never floods TalkBack.

export const ANNOUNCE_MIN_GAP_MS = 4000;

export interface AnnounceItem {
  readonly trackId: string | null;
  /** The item belongs to a Live set (the conductor's set came from Live). */
  readonly live: boolean;
}

export type AnnounceKey = 'playing.trackChanged.a11y' | 'playing.liveArrived.a11y';

export interface AnnounceLimiter {
  next(item: AnnounceItem, now: number): AnnounceKey | null;
}

export function createAnnounceLimiter(minGapMs: number = ANNOUNCE_MIN_GAP_MS): AnnounceLimiter {
  let lastId: string | null = null;
  let lastLive = false;
  let lastAt = Number.NEGATIVE_INFINITY;
  return {
    next(item, now) {
      if (item.trackId === null || item.trackId === lastId) return null;
      const first = lastId === null;
      const key: AnnounceKey = item.live && !lastLive ? 'playing.liveArrived.a11y' : 'playing.trackChanged.a11y';
      lastId = item.trackId;
      lastLive = item.live;
      if (first || now - lastAt < minGapMs) return null;
      lastAt = now;
      return key;
    },
  };
}
