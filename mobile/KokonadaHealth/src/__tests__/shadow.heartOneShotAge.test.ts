// RA-156 (S2, INTRODUCED) · items 116 and 124, CH:223: a heart press sends a heart rate only if it is recent. oneShot()'s
// Health Connect branch has no age bound in the charter. Only `createLiveHrLane`, its `hc`/`now` injections and the
// limit's export name may adapt. RED until C-P2-4 (L1) lands.
// (PR #340: the proposed file from the B2 P2 brief, with one adaptation its header allows: the gate injection
// `allowed`, open here, since the real read gate needs a signed-in account and a bound store.)
export {};
import { createLiveHrLane } from '../health/liveHr';
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const lane = (bpm: number, at: number) =>
  createLiveHrLane({ now: () => NOW, hc: { latestHeartRate: async () => ({ bpm, at }) }, strap: null, allowed: () => true } as any);

describe('shadow · RA-156 · a one-shot Health Connect reading is recent or absent', () => {
  it('inside the limit: returned', async () => {
    await expect(lane(64, NOW - LIVE_HR_MAX_AGE_MS + 1_000).oneShot()).resolves.toBe(64);
  });
  it.each([
    ['older than the limit', NOW - LIVE_HR_MAX_AGE_MS - 1_000],
    ['in the future', NOW + 60_000],
    ['not a time', Number.NaN],
  ])('%s: null, so no number is sent', async (_l, at) => {
    await expect(lane(64, at).oneShot()).resolves.toBeNull();
  });
});
