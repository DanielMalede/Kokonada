import type { HealthStatePort, HealthStateView } from '../../ports/healthState.ts';
import type { ApiResult } from '../../../net/apiClient';
import type { ConsentStatus } from '../../../health/consentApi';
import { createPulseStateStore } from '../../../experience/pulse/pulseStateStore';
import { createWarmStore } from '../../../state/warm/warmStore';
import { createBodyAdapter, FOCUS_WINDOW_MS } from '../bodyAdapter.ts';

// bodyAdapter (P7 charter §1 seam files, §2 C-P7-1/2, §3, §5): BodyPort over the real pulse store, the real warm
// store and the consent status, against stateful fakes of the two HTTP reads. The grant is enforced on the client
// too (fork P7-A "both"): no number leaves the adapter without a current grant, and today's server, which has no
// consent gate on /pulse/state yet, still sends `morning.drift`, which is ignored.

const WALL = Date.UTC(2026, 11, 8, 9, 0, 0);
const flush = () => new Promise((r) => setImmediate(r));

const PULSE_200 = {
  stateVector: { status: 'calm', confidence: 0.9, computedAt: new Date(WALL - 300_000).toISOString() },
  vitals: { hrv: 42, bodyBattery: 77, dailyReadiness: 66, restingHeartRate: 58 },
  sleep: { lastNight: { deep: 70, light: 220, rem: 90, date: '2026-12-07' }, updatedAt: new Date(WALL - 3_600_000).toISOString() },
  lastAnalyzed: new Date(WALL - 600_000).toISOString(),
  sampleCount: 12,
  affect: { domain: 'rest', band: 'mid', confidence: 0.8, computedAt: new Date(WALL - 300_000).toISOString() },
  morning: { date: null, readinessBucket: 'mid', readinessConfidence: 0.5, sleepDebt: { bucket: 'low', nights: 3, confidence: 0.4 }, cosinor: { confidence: null, source: null }, drift: { rhr: { level: 'high' }, hrv: null }, v: 1 },
};

/** The two server reads, stateful: each answer is set by the test, and every call is counted. */
function fakeServer() {
  const s = {
    consent: { ok: true, data: { granted: true, currentVersion: 1, staleVersion: false } } as ApiResult<ConsentStatus>,
    pulse: { ok: true, data: PULSE_200 } as ApiResult<unknown>,
    consentCalls: 0,
    pulseCalls: 0,
  };
  return {
    s,
    fetchConsent: async () => { s.consentCalls += 1; return s.consent; },
    fetchPulse: async () => { s.pulseCalls += 1; return s.pulse; },
  };
}

function fakeHealthState(over: Partial<HealthStateView> = {}) {
  let v: HealthStateView = { verdict: 'open', closedReason: null, reading: 'present', grant: 'current', owedWithdrawal: false, ...over };
  const subs = new Set<() => void>();
  const opened: number[] = [];
  const port: HealthStatePort = {
    view: () => v,
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    openHcPermissions: async () => { opened.push(1); return true; },
  };
  return { port, opened, set(next: Partial<HealthStateView>) { v = { ...v, ...next }; subs.forEach((f) => f()); } };
}

function setup(hsOver: Partial<HealthStateView> = {}) {
  let mono = 1_000_000;
  const server = fakeServer();
  const pulse = createPulseStateStore(server.fetchPulse, { now: () => mono, timeoutMs: 5_000 });
  const warm = createWarmStore({ now: () => mono });
  warm.getState().setPermissions({ bluetooth: 'granted', health: 'granted' });
  const hs = fakeHealthState(hsOver);
  const port = createBodyAdapter({ pulse, warm, healthState: hs.port, fetchConsent: server.fetchConsent, monotonicNow: () => mono, wallNow: () => WALL + (mono - 1_000_000) });
  return { port, pulse, warm, hs, server, tick: (ms: number) => { mono += ms; } };
}

describe('bodyAdapter', () => {
  it('reads the consent status, then the pulse state, and maps today\'s response (drift ignored)', async () => {
    const t = setup();
    expect(t.port.view().grant).toBe('unknown');
    t.port.refresh('button');
    expect(t.port.view().refreshing).toBe(true);
    await flush(); await flush();
    const v = t.port.view();
    expect([t.server.s.consentCalls, t.server.s.pulseCalls]).toEqual([1, 1]);
    expect(v.grant).toBe('current');
    expect(v.refreshing).toBe(false);
    expect(v.affect).toEqual({ domain: 'rest', band: 'mid', confidence: 0.8 });
    expect([v.restingHr, v.hrv]).toEqual([58, 42]);
    expect(v.sleep).toEqual({ deep: 70, light: 220, rem: 90, night: '2026-12-07', at: WALL - 3_600_000 });
    expect(v.vitalsAt).toBe(WALL - 600_000);
    expect(v.computedAt).toBe(WALL - 300_000);
    expect(v.updatedAt).toBe(WALL);
    expect(v.vitalsFromHc).toBe(true);
    expect(v.hcLinked).toBe(true);
    // Garmin stays hidden until the linked and device-model facts land; Readiness never.
    expect(v.garmin).toEqual({ linked: false, model: null, bodyBattery: null });
    expect(JSON.stringify(v)).not.toMatch(/drift|readiness|calm/i);
  });

  it('no grant: no pulse read, nothing shown, and the last-good data is cleared', async () => {
    const t = setup();
    t.port.refresh('button'); await flush(); await flush();
    expect(t.port.view().restingHr).toBe(58);
    t.server.s.consent = { ok: true, data: { granted: false, currentVersion: 1, staleVersion: false } };
    t.port.refresh('button'); await flush(); await flush();
    const v = t.port.view();
    expect([v.grant, v.restingHr, v.affect, v.liveHr, t.server.s.pulseCalls]).toEqual(['none', null, null, null, 1]);
    expect(t.pulse.getState().data).toBeNull();
  });

  it('a stale grant is its own state', async () => {
    const t = setup();
    t.server.s.consent = { ok: true, data: { granted: true, currentVersion: 2, staleVersion: true } };
    t.port.refresh('button'); await flush(); await flush();
    expect([t.port.view().grant, t.server.s.pulseCalls]).toEqual(['stale', 0]);
  });

  it('the server\'s own consent 403 on pulse (C-P7-1) clears to the no-grant state', async () => {
    const t = setup();
    t.port.refresh('button'); await flush(); await flush();
    t.server.s.pulse = { ok: false, status: 403, code: 'consent_stale', error: 'x' };
    t.port.refresh('button'); await flush(); await flush();
    expect([t.port.view().grant, t.port.view().restingHr]).toEqual(['stale', null]);
  });

  it('an owed withdrawal: no read goes out, and no last-good number shows', async () => {
    const t = setup();
    t.port.refresh('button'); await flush(); await flush();
    t.hs.set({ owedWithdrawal: true });
    expect([t.port.view().grant, t.port.view().restingHr]).toEqual(['none', null]);
    t.port.refresh('button'); await flush(); await flush();
    expect([t.server.s.consentCalls, t.server.s.pulseCalls]).toEqual([1, 1]);
  });

  it('a network error on the consent read keeps the last data with the error; a 500 on pulse is `server`', async () => {
    const t = setup();
    t.port.refresh('button'); await flush(); await flush();
    t.server.s.consent = { ok: false, error: 'offline' };
    t.port.refresh('button'); await flush(); await flush();
    expect([t.port.view().error, t.port.view().restingHr, t.port.view().grant]).toEqual([{ kind: 'network', retryAfterMs: null }, 58, 'current']);
    t.server.s.consent = { ok: true, data: { granted: true, currentVersion: 1, staleVersion: false } };
    t.server.s.pulse = { ok: false, status: 500, error: 'x' };
    t.port.refresh('button'); await flush(); await flush();
    expect([t.port.view().error?.kind, t.port.view().restingHr]).toEqual(['server', 58]);
  });

  it('a non-consent 403 is `server`, never consent', async () => {
    const t = setup();
    t.server.s.pulse = { ok: false, status: 403, error: '<html>' };
    t.port.refresh('button'); await flush(); await flush();
    expect([t.port.view().grant, t.port.view().error?.kind]).toEqual(['current', 'server']);
  });

  it('focus refresh is once per window; the button always reads; single-flight', async () => {
    const t = setup();
    t.port.refresh('focus'); t.port.refresh('focus'); t.port.refresh('button');
    await flush(); await flush();
    expect(t.server.s.consentCalls).toBe(1);
    t.port.refresh('focus'); await flush(); await flush();
    expect(t.server.s.consentCalls).toBe(1);
    t.tick(FOCUS_WINDOW_MS + 1);
    t.port.refresh('focus'); await flush(); await flush();
    expect(t.server.s.consentCalls).toBe(2);
    t.port.refresh('button'); await flush(); await flush();
    expect(t.server.s.consentCalls).toBe(3);
  });

  it('the live heart rate: the warm lane\'s fresh reading, only with an open lane and a current grant', async () => {
    const t = setup();
    t.port.refresh('button'); await flush(); await flush();
    t.warm.getState().setBiometricSource('ble');
    t.warm.getState().setLiveHr(72);
    expect(t.port.view().liveHr).toEqual({ value: 72, source: 'sensor' });
    t.warm.getState().setBiometricSource('health-connect');
    expect(t.port.view().liveHr).toEqual({ value: 72, source: 'healthConnect' });
    t.hs.set({ verdict: 'closed', closedReason: 'noOptIn' });
    expect(t.port.view().liveHr).toBeNull();
    t.hs.set({ verdict: 'open', closedReason: null });
    t.tick(31_000);
    expect(t.port.view().liveHr).toBeNull(); // past LIVE_HR_MAX_AGE
  });

  it('notifies subscribers on every change, and the view is stable between changes', async () => {
    const t = setup();
    const seen: number[] = [];
    const off = t.port.subscribe(() => seen.push(1));
    expect(t.port.view()).toBe(t.port.view());
    t.port.refresh('button'); await flush(); await flush();
    expect(seen.length).toBeGreaterThan(0);
    off();
  });

  it('opens Health Connect\'s app permissions through the health-state port', async () => {
    const t = setup();
    await expect(t.port.openHcPermissions()).resolves.toBe(true);
    expect(t.hs.opened).toHaveLength(1);
  });

  it('access is the health lane\'s last known granted set', () => {
    const t = setup();
    t.warm.getState().setPermissions({ bluetooth: 'granted', health: 'denied' });
    expect(t.port.view().hcLinked).toBe(false);
  });
});
