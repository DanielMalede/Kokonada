import { createHealthStateAdapter, type HealthStateSources, type SourceLaneVerdict } from '../adapters/healthStateAdapter';
import { createFakeHealthState } from '../../design/lab/pages/P2/fakeAdapters';

// HealthStatePort over the v1 health lane (B2 P2 charter §1, §2 C-P2-3/C-P2-4, §3; RA-84). Presence and grant, never a
// number. Stateful fakes with the real sources' behaviour: a lane that publishes verdicts, a reading that goes stale,
// a consent GET that answers, and the owed marker read.

function sources() {
  let verdict: SourceLaneVerdict = { state: 'unknown' };
  const laneListeners = new Set<(v: SourceLaneVerdict) => void>();
  let present = false;
  const readingListeners = new Set<() => void>();
  let owed = false;
  const owedListeners = new Set<() => void>();
  let consentAnswer: Awaited<ReturnType<NonNullable<HealthStateSources['consent']>['fetch']>> = { ok: false, error: 'offline' };
  let fetches = 0;
  const src: HealthStateSources = {
    lane: { verdict: () => verdict, subscribe: (l) => { laneListeners.add(l); return () => laneListeners.delete(l); } },
    reading: { present: () => present, subscribe: (l) => { readingListeners.add(l); return () => readingListeners.delete(l); } },
    consent: { fetch: async () => { fetches += 1; return consentAnswer; } },
    owed: { read: () => owed, subscribe: (l) => { owedListeners.add(l); return () => owedListeners.delete(l); } },
    openHcPermissions: async () => true,
  };
  return {
    src,
    setVerdict(v: SourceLaneVerdict) { verdict = v; laneListeners.forEach((l) => l(v)); },
    setPresent(p: boolean) { present = p; readingListeners.forEach((l) => l()); },
    setOwed(o: boolean) { owed = o; owedListeners.forEach((l) => l()); },
    answer(a: typeof consentAnswer) { consentAnswer = a; },
    fetches: () => fetches,
    listeners: () => laneListeners.size + readingListeners.size + owedListeners.size,
  };
}

const flush = () => new Promise((r) => setImmediate(r));

describe('createHealthStateAdapter', () => {
  it('starts unknown and fails closed', () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    expect(port.view()).toEqual({ verdict: 'unknown', closedReason: null, reading: 'absent', grant: 'unknown', owedWithdrawal: false });
  });

  it('an open (armed) lane means a current grant; a reading is presence only', () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    const seen: string[] = [];
    const off = port.subscribe(() => seen.push(port.view().verdict));
    s.setVerdict({ state: 'open' });
    s.setPresent(true);
    expect(port.view()).toEqual({ verdict: 'open', closedReason: null, reading: 'present', grant: 'current', owedWithdrawal: false });
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(port.view())).not.toMatch(/\d{2,}/);
    off();
  });

  it('a withdrawn or stale lane is no grant; noOptIn falls back to the consent GET', async () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    const off = port.subscribe(() => undefined);
    s.setVerdict({ state: 'closed', reason: 'withdrawn' });
    expect(port.view()).toMatchObject({ verdict: 'closed', closedReason: 'withdrawn', grant: 'none' });
    s.setVerdict({ state: 'closed', reason: 'stale' });
    expect(port.view()).toMatchObject({ closedReason: 'stale', grant: 'none' });
    s.answer({ ok: true, data: { granted: true, currentVersion: 3, staleVersion: false } });
    await port.refreshGrant();
    s.setVerdict({ state: 'closed', reason: 'noOptIn' });
    expect(port.view()).toMatchObject({ closedReason: 'noOptIn', grant: 'current' });
    s.answer({ ok: true, data: { granted: true, currentVersion: 3, staleVersion: true } });
    await port.refreshGrant();
    expect(port.view().grant).toBe('none');
    s.answer({ ok: false, error: 'offline' });
    await port.refreshGrant();
    expect(port.view().grant).toBe('unknown');
    off();
  });

  it('the first subscribe fetches the grant once', async () => {
    const s = sources();
    s.answer({ ok: true, data: { granted: true, currentVersion: 3, staleVersion: false } });
    const port = createHealthStateAdapter(s.src);
    const a = port.subscribe(() => undefined);
    const b = port.subscribe(() => undefined);
    await flush();
    expect(s.fetches()).toBe(1);
    expect(port.view().grant).toBe('current');
    a();
    b();
  });

  it('the owed marker is a separate read field', () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    const off = port.subscribe(() => undefined);
    s.setVerdict({ state: 'open' });
    s.setOwed(true);
    expect(port.view()).toMatchObject({ grant: 'current', owedWithdrawal: true });
    off();
  });

  it('refcounts: 50 subscribe/unsubscribe cycles return to zero source listeners (RA-84)', () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    for (let n = 0; n < 50; n += 1) {
      const offs = [port.subscribe(() => undefined), port.subscribe(() => undefined)];
      expect(s.listeners()).toBe(3);
      offs.forEach((o) => o());
    }
    expect(s.listeners()).toBe(0);
  });

  it('view() is referentially stable between changes (useSyncExternalStore)', () => {
    const s = sources();
    const port = createHealthStateAdapter(s.src);
    expect(port.view()).toBe(port.view());
  });
});

describe('createFakeHealthState', () => {
  it('holds a view and notifies on set', () => {
    const fake = createFakeHealthState({ verdict: 'open', grant: 'current', reading: 'present' });
    let n = 0;
    const off = fake.subscribe(() => { n += 1; });
    fake.set({ owedWithdrawal: true });
    expect(n).toBe(1);
    expect(fake.view()).toMatchObject({ verdict: 'open', grant: 'current', owedWithdrawal: true });
    off();
  });
});

describe('warmReadingSource', () => {
  it('reads presence within the limit and tells the end of it on time, with no new sample (RA-62)', () => {
    jest.useFakeTimers();
    try {
      let t = 1000;
      let state = { liveHr: null as number | null, liveHrAt: null as number | null };
      const ls = new Set<() => void>();
      const warm = { getState: () => state, subscribe: (l: () => void) => { ls.add(l); return () => ls.delete(l); } };
      const { warmReadingSource } = require('../adapters/healthStateAdapter');
      const { LIVE_HR_MAX_AGE_MS } = require('../../health/liveHrLimits');
      const source = warmReadingSource(warm, () => t);
      expect(source.present()).toBe(false);
      let told = 0;
      const off = source.subscribe(() => { told += 1; });
      state = { liveHr: 70, liveHrAt: 1000 };
      ls.forEach((l) => l());
      expect(source.present()).toBe(true);
      expect(told).toBe(1);
      t = 1000 + LIVE_HR_MAX_AGE_MS + 1;
      jest.advanceTimersByTime(LIVE_HR_MAX_AGE_MS + 2);
      expect(told).toBe(2);
      expect(source.present()).toBe(false);
      off();
      expect(ls.size).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});
