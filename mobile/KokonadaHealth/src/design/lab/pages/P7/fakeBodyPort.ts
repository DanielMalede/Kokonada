// A plain, stateful BodyPort for the lab and P7's tests (spec base rules, ruling 114: every grant state in the lab
// comes from a fake BodyPort). It holds a BodyView, answers subscribe like the real adapter, counts every read and
// lets a scene or a test move the view. No network, no health read.

import type { BodyPort, BodyRefreshTrigger, BodyView } from '../../../../app/ports/body.ts';

const HOUR = 3_600_000;

/** A full, current-grant view at `now` (the P7-01 capture). */
export function fullBodyView(now: number): BodyView {
  return {
    grant: 'current',
    affect: { domain: 'rest', band: 'mid', confidence: 0.8 },
    computedAt: now - 5 * 60_000,
    updatedAt: now - 60_000,
    restingHr: 58,
    hrv: 42,
    vitalsAt: now - 10 * 60_000,
    vitalsFromHc: true,
    sleep: { deep: 70, light: 220, rem: 90, night: '2026-12-07', at: now - 3 * HOUR },
    liveHr: { value: 72, source: 'sensor' },
    hcSources: [],
    hcLinked: true,
    access: 'full',
    garmin: { linked: false, model: null, bodyBattery: null },
    refreshing: false,
    error: null,
  };
}

export interface FakeBodyPort extends BodyPort {
  set(next: Partial<BodyView>): void;
  readonly refreshes: BodyRefreshTrigger[];
  readonly hcOpens: number;
}

export function createFakeBodyPort(initial: BodyView): FakeBodyPort {
  let v = initial;
  const subs = new Set<() => void>();
  const refreshes: BodyRefreshTrigger[] = [];
  let hcOpens = 0;
  return {
    view: () => v,
    subscribe(fn) {
      subs.add(fn);
      return () => { subs.delete(fn); };
    },
    refresh(trigger) { refreshes.push(trigger); },
    openHcPermissions() { hcOpens += 1; return Promise.resolve(true); },
    set(next) { v = { ...v, ...next }; subs.forEach((fn) => fn()); },
    refreshes,
    get hcOpens() { return hcOpens; },
  };
}
