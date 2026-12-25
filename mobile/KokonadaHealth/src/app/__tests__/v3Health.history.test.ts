// MB-789, UI-1026: when the Health Connect history goes up under the v3 app: again after it stopped half way, and never for
// a person who signed out or withdrew. The real sync over a stateful store; the lane is a small fake with its verdicts.
import type { LaneVerdict } from '../../health/healthLane';
import { forgetImport, healthSyncLastAtKey, healthSyncMarkKey, holdImport, importState, openImport, subscribeImport, syncMedicalProfile } from '../../health/healthSync';
import { createV3Health, IMPORT_AGAIN_MS } from '../v3Health';

const A = 'a'.repeat(24);
const T0 = Date.UTC(2026, 11, 1);

function phone() {
  const disk = new Map<string, string>();
  const kv = { getString: (k: string) => disk.get(k) ?? null, set: (k: string, v: string) => { disk.set(k, v); }, delete: (k: string) => { disk.delete(k); } };
  const p = { uid: A as string | null, verdict: { state: 'open' } as LaneVerdict, fail: false, batches: 0, fronts: [] as Array<(a: boolean) => void> };
  const records = Array.from({ length: 4500 }, (_, i) => ({ time: new Date(T0 + i * 60_000).toISOString(), beatsPerMinute: 60 }));
  const health = createV3Health({
    lane: { evaluate: async () => p.verdict.state === 'open', stop: async () => undefined, verdict: () => p.verdict, status: () => 'idle' },
    isLinked: () => true, link: async () => p.verdict.state === 'open', withdrawn: async () => undefined,
    sync: () => syncMedicalProfile({
      kv, getUserId: () => p.uid, allowed: () => true, grant: () => 'g1', granted: async () => [{}],
      fetch: async () => ({ heartRate: [{ samples: records }], restingHeartRate: [] }),
      upload: async (b) => { if (p.fail && p.batches > 0) throw new Error('network'); p.batches += 1; return { accepted: b.length, inserted: 0 }; },
    }),
    history: {
      account: () => p.uid, open: (u) => openImport(kv, u), forget: (u, w) => forgetImport(kv, u, w),
      state: () => importState(), subscribe: (cb) => subscribeImport(cb), hold: (on) => holdImport(on),
    },
    strapReady: async () => false, feedIsStrap: () => false, latestHc: async () => null, resetWarm: () => undefined,
    onForeground: (cb) => { p.fronts.push(cb); return () => undefined; },
  });
  return { p, disk, health, front: () => p.fronts.forEach((cb) => cb(true)) };
}
const settle = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { forgetImport(null, null, false); jest.useRealTimers(); });

it('an import that stopped half way goes on when the app comes back, not twice in a moment', async () => {
  const { p, health, front } = phone();
  p.fail = true;
  await health.linked();
  await settle();
  expect([p.batches, health.importState()]).toEqual([1, 'part']);
  p.fail = false;
  front();
  await settle();
  expect(p.batches).toBe(1);
  await settle(IMPORT_AGAIN_MS);
  front();
  await settle();
  expect([p.batches, health.importState()]).toEqual([3, 'd30']);
  await settle(IMPORT_AGAIN_MS);
  front();
  await settle();
  expect(p.batches).toBe(3);
});

it('a launch with no answer from the server still knows that something was left', async () => {
  const { p, disk, health } = phone();
  disk.set(healthSyncMarkKey(A), JSON.stringify({ g: 'g1', at: T0 }));
  p.verdict = { state: 'unknown' };
  health.start(true);
  await settle();
  expect(health.importState()).toBe('part');
});

it('a sign-out: the mark goes although the account is already gone', async () => {
  const { p, disk, health } = phone();
  p.fail = true;
  health.start(false);
  await health.linked();
  await settle();
  expect(disk.has(healthSyncMarkKey(A))).toBe(true);
  p.uid = null;
  await health.stop();
  expect([disk.has(healthSyncMarkKey(A)), health.importState()]).toEqual([false, 'idle']);
});

it.each(['here', 'on another phone'])('a withdrawal %s: the mark and the 12 hours go, so a new grant imports at once', async (where) => {
  const { p, disk, health } = phone();
  health.start(false);
  await health.linked();
  await settle();
  disk.set(healthSyncMarkKey(A), 'x');
  expect(disk.has(healthSyncLastAtKey(A))).toBe(true);
  p.verdict = { state: 'closed', reason: 'withdrawn' };
  if (where === 'here') await health.withdrawn(); else await health.changed();
  expect([[...disk.keys()], health.importState()]).toEqual([[], 'idle']);
});
