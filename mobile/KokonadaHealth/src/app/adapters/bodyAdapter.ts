// The BodyPort over the real clients (B2 P7 charter §1 seam files, §2, §3, §5). P7 reads only the port; this
// file is the one place the page's data meets the app:
//   · the grant: GET /api/consent/status first (fork P7-A "both": the client fails closed whatever the server does;
//     today's /api/pulse/state has no consent gate yet, C-P7-1). Only a current, non-stale grant lets the pulse
//     read go out. No grant or a stale one clears the pulse store's last-good data at once (RA-73, item 115).
//   · the readings: GET /api/pulse/state through pulseStateStore (C-P7-2: parsed, bounded, single-flight, epoch).
//     `morning` (and its `drift`, still sent until C-P7-1) is never read here.
//   · the live heart rate: the warm lane's own reading within LIVE_HR_MAX_AGE_MS (RA-62), only with an open lane
//     and a current grant (items 109 and 116). It never round-trips through the server; nothing here sends, logs or
//     persists it.
//   · an owed withdrawal (HealthStatePort.owedWithdrawal, items 112 and 119): the no-grant state, no read.
//   · Health Connect's app permissions open through HealthStatePort (P2's), so this file never touches the native
//     module (C-P7-3: no NativeModules, no PackageManager, no health-connect import here).
// Nothing here logs: no user id, value or state ever reaches a console.

import type { ApiResult } from '../../net/apiClient';
import type { ConsentStatus } from '../../health/consentApi';
import { fetchConsentStatus } from '../../health/consentApi';
import { LIVE_HR_MAX_AGE_MS, freshLiveHr } from '../../health/liveHrLimits';
import { PULSE_READ_TIMEOUT_MS, pulseStateStore, type PulseStateStore } from '../../experience/pulse/pulseStateStore';
import { warmStore as defaultWarmStore } from '../../state/store';
import type { WarmStore } from '../../state/warm/warmStore';
import type { BodyError, BodyGrant, BodyLiveHr, BodyPort, BodyRefreshTrigger, BodyView } from '../ports/body.ts';
import type { HealthStatePort } from '../ports/healthState.ts';

/** A focus refresh goes out at most once per this window, on the monotonic clock (RA-82). */
export const FOCUS_WINDOW_MS = 60_000;

/**
 * C-P7-1's additive Garmin device-model fact (CA-B2-21). Until the server sends it, Garmin stays hidden in app
 * builds (a cutover condition): this switch stays OFF until the backend change lands.
 */
export const GARMIN_DEVICE_MODEL_FACT = false;

export interface BodyAdapterDeps {
  readonly pulse?: PulseStateStore;
  readonly warm?: WarmStore;
  /** P2's health-state port: the lane verdict, the grant and the owed withdrawal. Absent means no live number. */
  readonly healthState?: HealthStatePort | null;
  readonly fetchConsent?: () => Promise<ApiResult<ConsentStatus>>;
  /** The health lane's last known granted set (r3 build note); `full` until the lane carries it. */
  readonly grantedAccess?: () => 'full' | 'partial' | 'none';
  readonly monotonicNow?: () => number;
  readonly wallNow?: () => number;
  readonly timeoutMs?: number;
}

export interface BodyAdapter extends BodyPort {
  /** Stops the store subscriptions and any expiry timer. */
  dispose(): void;
}

const parseTime = (iso: string | null | undefined): number | null => {
  if (typeof iso !== 'string') return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

const consentError = (r: { status?: number }): BodyError => {
  if (r.status === undefined) return 'network';
  if (r.status === 429) return 'rateLimited';
  return 'server';
};

const EMPTY_SLEEP = { deep: null, light: null, rem: null, night: null, at: null } as const;

export function createBodyAdapter(deps: BodyAdapterDeps = {}): BodyAdapter {
  const pulse = deps.pulse ?? pulseStateStore;
  const warm = deps.warm ?? defaultWarmStore;
  const hs = deps.healthState ?? null;
  const fetchConsent = deps.fetchConsent ?? fetchConsentStatus;
  const mono = deps.monotonicNow ?? (() => performance.now());
  const wall = deps.wallNow ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? PULSE_READ_TIMEOUT_MS;

  let consent: 'current' | 'none' | 'stale' | null = null;
  let ownError: BodyError | null = null;
  let inflight = false;
  let lastFocusAt: number | null = null;
  // The wall time of the last good read, taken once per read so the view stays stable between changes.
  let seenFetchedAt: number | null = null;
  let updatedWall: number | null = null;

  const subs = new Set<() => void>();
  let cached: BodyView | null = null;
  let cachedKey = '';
  let expiry: ReturnType<typeof setTimeout> | undefined;

  const notify = () => { subs.forEach((fn) => fn()); };

  function grant(): BodyGrant {
    const h = hs?.view();
    if (h?.owedWithdrawal) return 'none';
    const code = pulse.getState().consent;
    if (code === 'consent_stale') return 'stale';
    if (code === 'consent_required') return 'none';
    if (h?.grant === 'none') return 'none';
    return consent ?? 'unknown';
  }

  function live(g: BodyGrant): BodyLiveHr | null {
    if (g !== 'current' || hs === null || hs.view().verdict !== 'open') return null;
    const w = warm.getState();
    const value = freshLiveHr(w, mono());
    if (value === null || w.biometricSource === 'none') return null;
    return { value, source: w.biometricSource === 'ble' ? 'sensor' : 'healthConnect' };
  }

  function armExpiry(): void {
    clearTimeout(expiry);
    expiry = undefined;
    const at = warm.getState().liveHrAt;
    if (subs.size === 0 || at === null) return;
    const remaining = LIVE_HR_MAX_AGE_MS - (mono() - at);
    if (remaining >= 0) expiry = setTimeout(notify, remaining + 1);
  }

  function compute(): BodyView {
    const p = pulse.getState();
    const w = warm.getState();
    const g = grant();
    if (p.fetchedAt !== seenFetchedAt) {
      seenFetchedAt = p.fetchedAt;
      updatedWall = p.fetchedAt === null ? null : wall() - Math.max(0, mono() - p.fetchedAt);
    }
    const hcLinked = w.permissions.health === 'granted';
    const error = ownError ?? p.error?.kind ?? null;
    const common = {
      grant: g,
      hcSources: [],
      hcLinked: g === 'current' && hcLinked,
      access: deps.grantedAccess?.() ?? 'full',
      refreshing: inflight || p.loading,
      error: error === null ? null : { kind: error, retryAfterMs: null },
    } as const;
    const d = g === 'current' ? p.data : null;
    if (d === null) {
      return {
        ...common,
        affect: null, computedAt: null, updatedAt: null, restingHr: null, hrv: null, vitalsAt: null, vitalsFromHc: false,
        sleep: EMPTY_SLEEP, liveHr: live(g), garmin: { linked: false, model: null, bodyBattery: null },
      };
    }
    const a = d.affect;
    const garminLinked = GARMIN_DEVICE_MODEL_FACT && d.garminLinked;
    return {
      ...common,
      affect: a !== null && a.domain !== null && a.band !== null ? { domain: a.domain, band: a.band, confidence: a.confidence } : null,
      computedAt: parseTime(a?.computedAt ?? d.stateVector.computedAt),
      updatedAt: updatedWall,
      restingHr: d.vitals.restingHeartRate,
      hrv: d.vitals.hrv,
      vitalsAt: parseTime(d.lastAnalyzed ?? d.stateVector.computedAt),
      vitalsFromHc: hcLinked && !d.garminLinked,
      sleep: { deep: d.sleep.lastNight.deep, light: d.sleep.lastNight.light, rem: d.sleep.lastNight.rem, night: d.sleep.lastNight.date, at: parseTime(d.sleep.updatedAt) },
      liveHr: live(g),
      garmin: { linked: garminLinked, model: null, bodyBattery: garminLinked ? d.vitals.bodyBattery : null },
    };
  }

  function view(): BodyView {
    const next = compute();
    const key = JSON.stringify(next);
    if (cached === null || key !== cachedKey) {
      cached = next;
      cachedKey = key;
    }
    return cached;
  }

  const onStore = () => {
    if (hs?.view().owedWithdrawal && pulse.getState().data !== null) pulse.getState().clearForConsent('consent_required');
    armExpiry();
    notify();
  };
  const offs = [pulse.subscribe(onStore), warm.subscribe(onStore), ...(hs ? [hs.subscribe(onStore)] : [])];

  async function readConsent(): Promise<ApiResult<ConsentStatus> | 'timeout'> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bound = new Promise<'timeout'>((resolve) => { timer = setTimeout(() => resolve('timeout'), timeoutMs); });
    try {
      return await Promise.race([
        new Promise<ApiResult<ConsentStatus>>((resolve) => { resolve(fetchConsent()); })
          .catch((): ApiResult<ConsentStatus> => ({ ok: false, status: 500, error: 'threw' })),
        bound,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function run(): Promise<void> {
    inflight = true;
    notify();
    try {
      const r = await readConsent();
      if (hs?.view().owedWithdrawal) return;
      if (r === 'timeout') { ownError = 'timeout'; return; }
      if (!r.ok) { ownError = consentError(r); return; }
      ownError = null;
      const s = r.data;
      consent = s.granted && !s.staleVersion ? 'current' : s.granted ? 'stale' : 'none';
      if (consent === 'current') await pulse.getState().refresh();
      else pulse.getState().clearForConsent(consent === 'stale' ? 'consent_stale' : 'consent_required');
    } finally {
      inflight = false;
      notify();
    }
  }

  return {
    view,
    subscribe(fn) {
      subs.add(fn);
      armExpiry();
      return () => {
        subs.delete(fn);
        if (subs.size === 0) { clearTimeout(expiry); expiry = undefined; }
      };
    },
    refresh(trigger: BodyRefreshTrigger) {
      if (inflight) return;
      if (hs?.view().owedWithdrawal) return;
      const t = mono();
      if (trigger === 'focus') {
        if (lastFocusAt !== null && t - lastFocusAt <= FOCUS_WINDOW_MS) return;
      }
      lastFocusAt = t;
      run().catch(() => undefined);
    },
    openHcPermissions() {
      return hs === null ? Promise.resolve(false) : hs.openHcPermissions();
    },
    dispose() {
      offs.forEach((off) => off());
      clearTimeout(expiry);
      subs.clear();
    },
  };
}
