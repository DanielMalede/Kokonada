// HealthStatePort over the v1 health lane (B2 P2 charter §1 "Ports", §2 C-P2-3 and C-P2-4, §3; P4 §3; RA-84).
// Presence and grant, never a number: the view carries no heart-rate value, and nothing here logs one.
//
//   · verdict: the lane's own (healthLane.verdict(): open = armed, closed{withdrawn|stale|noOptIn}, unknown);
//   · grant: an open (armed) lane holds a current grant by definition; a closed{withdrawn|stale} lane is `none`;
//     otherwise the last consent GET (/api/consent/status) decides: current, none, or unknown when it failed or
//     has not answered. It fails closed: unknown is never treated as current;
//   · reading: present while the warm lane's reading is within the live heart-rate limit (RA-62);
//   · owedWithdrawal: the owed marker, read only (AG4R3-B2-06 A). Its source is B3's; until the composition root
//     passes one, it reads false.
//
// Subscriptions are refcounted (RA-84): the first listener subscribes to the sources and fetches the grant once;
// the last one leaving unsubscribes, so 50 cycles return to the baseline. view() is stable between changes.

import type { HealthGrant, HealthStatePort, HealthStateView, LaneClosedReason, LaneVerdict } from '../ports/healthState.ts';
import type { OnChange, Unsubscribe } from '../ports/common.ts';
import { healthLane } from '../../health/healthLaneServices';
import { fetchConsentStatus } from '../../health/consentApi';
import { openHealthConnectSettings } from '../../health/healthConnect';
import { LIVE_HR_MAX_AGE_MS, freshLiveHr } from '../../health/liveHrLimits';
import { warmStore } from '../../state/store';
import { monotonicNow } from '../../state/warm/warmStore';

/** The v1 lane's verdict shape (src/health/healthLane.ts LaneVerdict). */
export type SourceLaneVerdict =
  | { readonly state: 'open' }
  | { readonly state: 'closed'; readonly reason: LaneClosedReason }
  | { readonly state: 'unknown' };

/** The v1 consent GET's answer (src/health/consentApi.ts over src/net/apiClient.ts). */
export type ConsentAnswer =
  | { readonly ok: true; readonly data: { readonly granted: boolean; readonly currentVersion: number; readonly staleVersion: boolean } }
  | { readonly ok: false; readonly error: string };

export interface HealthStateSources {
  readonly lane: { verdict(): SourceLaneVerdict; subscribe(listener: (v: SourceLaneVerdict) => void): () => void };
  readonly reading: { present(): boolean; subscribe(listener: () => void): () => void };
  readonly consent: { fetch(): Promise<ConsentAnswer> } | null;
  readonly owed: { read(): boolean; subscribe(listener: () => void): () => void } | null;
  openHcPermissions(): Promise<boolean>;
}

export interface HealthStateAdapter extends HealthStatePort {
  /** Re-read the grant (a fresh GET): the composition root calls it on foreground and after a consent change. */
  refreshGrant(): Promise<void>;
}

function grantOf(lane: SourceLaneVerdict, fetched: HealthGrant): HealthGrant {
  if (lane.state === 'open') return 'current';
  if (lane.state === 'closed' && (lane.reason === 'withdrawn' || lane.reason === 'stale')) return 'none';
  return fetched;
}

function sameView(a: HealthStateView, b: HealthStateView): boolean {
  return a.verdict === b.verdict && a.closedReason === b.closedReason && a.reading === b.reading && a.grant === b.grant && a.owedWithdrawal === b.owedWithdrawal;
}

export function createHealthStateAdapter(src: HealthStateSources): HealthStateAdapter {
  let fetched: HealthGrant = 'unknown';
  let fetchedOnce = false;
  const listeners = new Set<OnChange>();
  let detach: (() => void) | null = null;

  const compute = (): HealthStateView => {
    let lane: SourceLaneVerdict;
    let present = false;
    let owed = false;
    try { lane = src.lane.verdict(); } catch { lane = { state: 'unknown' }; }
    try { present = src.reading.present() === true; } catch { present = false; }
    try { owed = src.owed?.read() === true; } catch { owed = false; }
    const verdict: LaneVerdict = lane.state;
    return {
      verdict,
      closedReason: lane.state === 'closed' ? lane.reason : null,
      reading: present ? 'present' : 'absent',
      grant: grantOf(lane, fetched),
      owedWithdrawal: owed,
    };
  };

  let held = compute();
  const changed = () => {
    const next = compute();
    if (sameView(held, next)) return;
    held = next;
    for (const l of [...listeners]) {
      try { l(); } catch { /* one reader never stops the rest */ }
    }
  };

  const refreshGrant = async (): Promise<void> => {
    fetchedOnce = true;
    let answer: ConsentAnswer;
    try {
      answer = src.consent ? await src.consent.fetch() : { ok: false, error: 'none' };
    } catch {
      answer = { ok: false, error: 'threw' };
    }
    fetched = answer.ok
      ? (answer.data.granted === true && answer.data.staleVersion === false ? 'current' : 'none')
      : 'unknown';
    changed();
  };

  const attach = () => {
    const offs = [
      src.lane.subscribe(() => changed()),
      src.reading.subscribe(() => changed()),
      src.owed ? src.owed.subscribe(() => changed()) : () => undefined,
    ];
    detach = () => offs.forEach((off) => { try { off(); } catch { /* best effort */ } });
    changed();
    if (!fetchedOnce) refreshGrant().catch(() => undefined);
  };

  return {
    view() {
      if (listeners.size === 0) {
        const next = compute();
        if (!sameView(held, next)) held = next;
      }
      return held;
    },
    subscribe(onChange: OnChange): Unsubscribe {
      listeners.add(onChange);
      if (listeners.size === 1) attach();
      let live = true;
      return () => {
        if (!live) return;
        live = false;
        listeners.delete(onChange);
        if (listeners.size === 0 && detach) {
          detach();
          detach = null;
        }
      };
    },
    openHcPermissions: () => src.openHcPermissions().catch(() => false),
    refreshGrant,
  };
}

/** A plain fake for tests and the lab: a view you set. */
export interface FakeHealthState extends HealthStateAdapter {
  set(next: Partial<HealthStateView>): void;
}

export function createFakeHealthState(initial: Partial<HealthStateView> = {}): FakeHealthState {
  let view: HealthStateView = { verdict: 'unknown', closedReason: null, reading: 'absent', grant: 'unknown', owedWithdrawal: false, ...initial };
  const listeners = new Set<OnChange>();
  return {
    view: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    openHcPermissions: async () => true,
    refreshGrant: async () => undefined,
    set(next) {
      view = { ...view, ...next };
      for (const l of [...listeners]) l();
    },
  };
}

/**
 * The warm lane's reading as presence: present while within LIVE_HR_MAX_AGE_MS (RA-62). A timer re-reads it at the
 * moment the reading would go stale, so presence ends on time with no new sample; it runs only while subscribed.
 */
export function warmReadingSource(
  warm: { getState(): { liveHr: number | null; liveHrAt: number | null }; subscribe(l: () => void): () => void } = warmStore,
  now: () => number = monotonicNow,
): HealthStateSources['reading'] {
  const present = () => freshLiveHr(warm.getState(), now()) !== null;
  return {
    present,
    subscribe(listener) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const arm = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        const at = warm.getState().liveHrAt;
        if (at === null || !present()) return;
        timer = setTimeout(() => { timer = null; listener(); }, Math.max(0, at + LIVE_HR_MAX_AGE_MS - now()) + 1);
      };
      const off = warm.subscribe(() => { arm(); listener(); });
      arm();
      return () => {
        off();
        if (timer !== null) clearTimeout(timer);
      };
    },
  };
}

/**
 * The production adapter: the v1 health lane singleton, the warm lane's reading, the consent GET. `owed` is B3's
 * owed-withdrawal read (consentAdapter), which the composition root passes once it exists; without it, false.
 */
export function createProdHealthStateAdapter(o: { readonly owed?: HealthStateSources['owed'] } = {}): HealthStateAdapter {
  return createHealthStateAdapter({
    lane: { verdict: () => healthLane.verdict(), subscribe: (l) => healthLane.subscribe(l) },
    reading: warmReadingSource(),
    consent: { fetch: () => fetchConsentStatus() },
    owed: o.owed ?? null,
    openHcPermissions: async () => {
      try {
        openHealthConnectSettings();
        return true;
      } catch {
        return false;
      }
    },
  });
}
