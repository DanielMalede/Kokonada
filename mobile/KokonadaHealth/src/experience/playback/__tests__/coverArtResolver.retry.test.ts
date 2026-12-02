// C-P3-3 (B2 P3 charter §3; RA-71, RA-98; QA-129, CMP-010): the cover gets a bounded, jittered retry and a
// status. The resolver's REAL latch decides (a test that called setCover directly would never meet it,
// RA-71's false-green trap). A stateful image bridge fails a scripted number of times, then loads; the
// scheduler is a manual queue, so every delay the resolver asks for is visible and bounded.

import { CoverArtResolver, type CoverStatus } from '../coverArtResolver';

function harness(failuresBefore: Record<string, number>, retry = { maxRetries: 3, baseMs: 400 }, random = () => 0.5) {
  const fails = { ...failuresBefore };
  const fetches: string[] = [];
  const covers: Array<[string | null, string | null]> = [];
  const statuses: Array<[CoverStatus, string | null, string | undefined]> = [];
  const timers: Array<{ fn: () => void; ms: number; live: boolean }> = [];
  const resolver = new CoverArtResolver({
    getTrackImage: async (imageUri) => {
      fetches.push(imageUri);
      if ((fails[imageUri] ?? 0) > 0) { fails[imageUri] -= 1; throw Object.assign(new Error('fetch failed'), { code: 'IMAGE_FETCH_FAILED' }); }
      return `file:///c/${imageUri}.jpg`;
    },
    setCover: (c, t) => covers.push([c, t]),
    onStatus: (status, trackUri, reason) => statuses.push([status, trackUri, reason]),
    retry: {
      ...retry,
      random,
      scheduler: {
        schedule: (fn, ms) => { timers.push({ fn, ms, live: true }); return timers.length - 1; },
        cancel: (h) => { if (timers[h]) timers[h].live = false; },
      },
    },
  });
  const settle = async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve(); };
  const fireNext = async () => {
    const t = timers.find((x) => x.live);
    if (!t) throw new Error('no retry scheduled');
    t.live = false;
    t.fn();
    await settle();
  };
  return { resolver, fetches, covers, statuses, timers, settle, fireNext, live: () => timers.filter((t) => t.live).length };
}

describe('C-P3-3 · RA-71 · a bounded, jittered cover retry', () => {
  it('fails twice, then loads: retrying, retrying, resolved; the cover lands paired with its track', async () => {
    const h = harness({ 'img:a': 2 });
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    expect(h.statuses.at(-1)).toEqual(['retrying', 'spotify:track:a', undefined]);
    await h.fireNext();
    await h.fireNext();
    expect(h.fetches).toEqual(['img:a', 'img:a', 'img:a']);
    expect(h.covers.at(-1)).toEqual(['file:///c/img:a.jpg', 'spotify:track:a']);
    expect(h.statuses.map((s) => s[0])).toEqual(['retrying', 'retrying', 'resolved']);
    expect(h.live()).toBe(0);
  });

  it('the cap: after maxRetries the status is failed, with the URI and a reason, and nothing more is scheduled', async () => {
    const h = harness({ 'img:a': 99 });
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    for (let i = 0; i < 3; i += 1) await h.fireNext();
    expect(h.fetches).toHaveLength(4); // the first try and three retries
    expect(h.statuses.at(-1)).toEqual(['failed', 'spotify:track:a', 'IMAGE_FETCH_FAILED']);
    expect(h.live()).toBe(0);
  });

  it('the backoff grows and every delay stays inside its jitter band', async () => {
    const lows = harness({ 'img:a': 99 }, { maxRetries: 3, baseMs: 400 }, () => 0);
    const highs = harness({ 'img:a': 99 }, { maxRetries: 3, baseMs: 400 }, () => 0.999999);
    for (const h of [lows, highs]) {
      h.resolver.onImageUri('img:a', 'spotify:track:a');
      await h.settle();
      for (let i = 0; i < 3; i += 1) await h.fireNext();
    }
    const nominal = [400, 800, 1600];
    lows.timers.forEach((t, i) => expect(t.ms).toBeGreaterThanOrEqual(nominal[i] * 0.5));
    highs.timers.forEach((t, i) => expect(t.ms).toBeLessThanOrEqual(nominal[i] * 1.5));
    expect(lows.timers[0].ms).toBeLessThan(highs.timers[0].ms); // the jitter is real
  });

  it('a track change mid-retry cancels the old retry; the old image is never fetched again', async () => {
    const h = harness({ 'img:a': 99 });
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    h.resolver.onImageUri('img:b', 'spotify:track:b');
    await h.settle();
    expect(h.live()).toBe(0);
    expect(h.fetches).toEqual(['img:a', 'img:b']);
    expect(h.statuses.at(-1)).toEqual(['resolved', 'spotify:track:b', undefined]);
  });

  it('retryCover after the cap re-runs the resolver for the same pair, once, and can load', async () => {
    const h = harness({ 'img:a': 4 });
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    for (let i = 0; i < 3; i += 1) await h.fireNext();
    expect(h.statuses.at(-1)?.[0]).toBe('failed');
    h.resolver.retry();
    h.resolver.retry(); // a second press while it runs fetches nothing more
    await h.settle();
    expect(h.fetches).toHaveLength(5);
    expect(h.statuses.at(-1)).toEqual(['resolved', 'spotify:track:a', undefined]);
  });

  it('retryCover with no failure does nothing', async () => {
    const h = harness({});
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    h.resolver.retry();
    await h.settle();
    expect(h.fetches).toEqual(['img:a']);
  });

  it('reset() cancels a pending retry', async () => {
    const h = harness({ 'img:a': 99 });
    h.resolver.onImageUri('img:a', 'spotify:track:a');
    await h.settle();
    h.resolver.reset();
    expect(h.live()).toBe(0);
  });

  it('no art: status none, no fetch', async () => {
    const h = harness({});
    h.resolver.onImageUri(null, 'spotify:track:a');
    expect(h.statuses).toEqual([['none', null, undefined]]);
    expect(h.fetches).toEqual([]);
  });

  it('control, v1 (no retry config): a failed fetch clears the cover and is never retried', async () => {
    const fetches: string[] = [];
    const r = new CoverArtResolver({ getTrackImage: async (u) => { fetches.push(u); throw new Error('x'); }, setCover: () => {} });
    r.onImageUri('img:a', 'spotify:track:a');
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
    expect(fetches).toEqual(['img:a']);
  });
});
