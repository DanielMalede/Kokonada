// MB-557: when the health lane runs under the v3 app, over the REAL lane (createHealthLane) and the real per-account link.
// The outside is a stateful fake phone: what Health Connect and Bluetooth allow, whether a strap is paired, the consent.
import { createHealthLane } from '../../health/healthLane';
import { createLiveHrSwitch } from '../../health/liveHrSwitch';
import { createV3Health, HC_READ_EVERY_MS, withHealthConnect } from '../v3Health';

function phone() {
  const p = {
    uid: 'u1' as string | null, consent: true, hc: false, strap: false, nearby: false,
    sample: null as { bpm: number; at: number } | null,
    feed: null as 'ble' | 'rest' | null, feeds: [] as string[], syncs: 0, forgotten: 0, warm: 0, reads: 0,
    front: [] as Array<(a: boolean) => void>,
  };
  const disk = new Map<string, string>();
  const link = createLiveHrSwitch({ getString: (k) => disk.get(k), set: (k, v) => { disk.set(k, v); }, delete: (k) => { disk.delete(k); } }, () => p.uid);
  const lane = createHealthLane({
    hasWearableOptIn: async () => link.isLinkedHere() && (p.hc || p.strap),
    fetchConsentStatus: async () => ({ ok: true, data: { granted: p.consent, staleVersion: false, currentVersion: 1 } }) as never,
    startFeed: async () => { p.feed = p.strap && p.nearby ? 'ble' : 'rest'; p.feeds.push(p.feed); return { stop: () => { p.feed = null; } }; },
    clearFeed: () => undefined,
    clearWatchToken: async () => { p.forgotten += 1; },
    feedSwitchedOff: () => link.isOff(),
    forgetWearableOptIn: () => link.unlink(),
  });
  const health = createV3Health({
    lane, isLinked: () => link.isLinkedHere(), link: () => { link.markLinked(); return lane.evaluate({ allowStart: true }); },
    withdrawn: async () => { link.unlink(); await lane.stop({ forgetToken: true }); },
    sync: async () => { p.syncs += 1; }, strapReady: async () => p.strap && p.nearby, feedIsStrap: () => p.feed === 'ble',
    latestHc: async () => { p.reads += 1; return p.hc ? p.sample : null; }, resetWarm: () => { p.warm += 1; },
    onForeground: (cb) => { p.front.push(cb); return () => undefined; },
  });
  return { p, lane, health, front: (a: boolean) => p.front.forEach((cb) => cb(a)) };
}
const settle = () => jest.advanceTimersByTimeAsync(0);
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

it('a person who linked nothing: the start opens no feed and reads nothing', async () => {
  const { p, health } = phone();
  health.start(true);
  await settle();
  expect([p.feeds, p.syncs, p.reads, health.reading()]).toEqual([[], 0, 0, null]);
});

it('Health Connect allowed: the lane opens, the history goes up, and its number is held; the next start opens it by itself', async () => {
  const { p, health } = phone();
  health.start(false);
  await settle();
  p.hc = true;
  p.sample = { bpm: 71, at: 1_000 };
  await health.linked();
  expect([p.feed, p.syncs, health.reading()]).toEqual(['rest', 1, { bpm: 71, at: 1_000 }]);
  await health.stop();
  expect([p.feed, health.reading(), p.warm]).toEqual([null, null, 1]);
  health.start(true);
  await settle();
  expect([p.feed, p.syncs, health.reading()?.bpm]).toEqual(['rest', 2, 71]);
});

it('a strap paired while the Health Connect feed runs is heard at once; one that is forgotten is let go', async () => {
  const { p, health } = phone();
  p.hc = true;
  health.start(false);
  await health.linked();
  p.strap = true; p.nearby = true;
  await health.linked();
  expect(p.feeds).toEqual(['rest', 'ble']);
  p.strap = false;
  await health.changed();
  expect([p.feeds, p.feed]).toEqual([['rest', 'ble', 'rest'], 'rest']);
});

it('a strap alone, with no Health Connect: the lane opens for it, and closes when it is forgotten', async () => {
  const { p, health, lane } = phone();
  p.strap = true; p.nearby = true;
  await health.linked();
  expect([p.feed, lane.verdict()]).toEqual(['ble', { state: 'open' }]);
  p.strap = false;
  await health.changed();
  expect([p.feed, lane.status()]).toEqual([null, 'idle']);
});

it('"nearby devices" allowed in the phone settings: the way back to the app starts the strap', async () => {
  const { p, health, front } = phone();
  p.strap = true;
  health.start(false);
  await health.linked();
  expect(p.feed).toBe('rest');
  front(false);
  p.nearby = true;
  front(true);
  await settle();
  expect(p.feed).toBe('ble');
});

it('Health Connect is read every few minutes in front, never behind another app', async () => {
  const { p, health, front } = phone();
  p.hc = true;
  p.sample = { bpm: 70, at: 1 };
  health.start(false);
  await health.linked();
  const heard: Array<number | undefined> = [];
  health.subscribe(() => heard.push(health.reading()?.bpm));
  p.sample = { bpm: 88, at: 2 };
  await jest.advanceTimersByTimeAsync(HC_READ_EVERY_MS);
  expect(heard).toEqual([88]);
  front(false);
  const n = p.reads;
  await jest.advanceTimersByTimeAsync(HC_READ_EVERY_MS * 3);
  expect(p.reads).toBe(n);
});

it('a withdrawal ends the link, the feed and the number; a consent given again opens nothing until a new link', async () => {
  const { p, health, front } = phone();
  p.hc = true;
  p.sample = { bpm: 70, at: 1 };
  health.start(false);
  await health.linked();
  await health.withdrawn();
  expect([p.feed, health.reading(), health.isLinked()]).toEqual([null, null, false]);
  front(true);
  await jest.advanceTimersByTimeAsync(HC_READ_EVERY_MS);
  expect([p.feed, health.reading()]).toEqual([null, null]);
});

it('an answer of Health Connect that comes after the end belongs to nobody', async () => {
  const { p, health } = phone();
  p.hc = true;
  p.sample = { bpm: 70, at: 1 };
  health.start(false);
  void health.linked();
  await health.stop();
  await settle();
  expect([p.feed, health.reading()]).toEqual([null, null]);
});

it('the screens\' number: the strap\'s when it has one, else Health Connect\'s with its age and source', () => {
  let live: { bpm: number; ageMs: number } | null = { bpm: 62, ageMs: 5 };
  const src = withHealthConnect({ current: () => live, subscribe: () => () => undefined }, { reading: () => ({ bpm: 80, at: 1_000 }), subscribe: () => () => undefined }, () => 61_000);
  expect(src.current()).toEqual({ bpm: 62, ageMs: 5 });
  live = null;
  expect(src.current()).toEqual({ bpm: 80, ageMs: 60_000, source: 'health_connect' });
});
