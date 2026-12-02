// shadow.coverStatusReset (#336 /ship resilience audit, RA-2, S2): a disconnect's reset() cancels the pending cover
// retry, so the status may not keep claiming a retry that will never run. The audit's proposed test 2, as written.
import { CoverArtResolver, type CoverStatus } from '../experience/playback/coverArtResolver';

describe('shadow · RA-2 · reset() leaves no phantom retry', () => {
  it('retrying, then reset(): the last status is none and no timer is live', async () => {
    const statuses: CoverStatus[] = [];
    const live = new Set<number>();
    let next = 0;
    const r = new CoverArtResolver({
      getTrackImage: async () => { throw Object.assign(new Error('fetch failed'), { code: 'IMAGE_FETCH_FAILED' }); },
      setCover: () => {},
      onStatus: (s) => statuses.push(s),
      retry: {
        maxRetries: 3, baseMs: 800, random: () => 0.5,
        scheduler: { schedule: () => { next += 1; live.add(next); return next; }, cancel: (h) => { live.delete(h); } },
      },
    });
    r.onImageUri('spotify:image:a', 'spotify:track:a');
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
    expect(statuses.at(-1)).toBe('retrying'); // control
    expect(live.size).toBe(1);
    r.reset();
    expect(live.size).toBe(0);
    expect(statuses.at(-1)).toBe('none');
  });
});
