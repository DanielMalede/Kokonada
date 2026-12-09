// P2's plain fakes for tests and the lab (moved from src/app/adapters/{healthStateAdapter,sessionAdapter}.ts by the test
// build's integration): the lab may not reach an adapter (F-4, labExclusion.test.ts), and a fake is no production code.

import type { PlatePoint } from '../../../v2/components/Plate/geometry.ts';
import type { OnChange } from '../../../../app/ports/common.ts';
import type { HealthStatePort, HealthStateView } from '../../../../app/ports/healthState.ts';
import type { GenerationView, SessionPort } from '../../../../app/ports/session.ts';

/** A plain fake for tests and the lab: a view you set. */
export interface FakeHealthState extends HealthStatePort {
  refreshGrant(): Promise<void>;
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

/** A plain stateful fake for tests and the lab: the cold lane's ring of three, a recorded wire, a settable generation. */
export interface FakeSessionPort extends SessionPort {
  /** What a real commit or heart start would have sent, in order. */
  readonly wire: Array<{ readonly event: string; readonly payload: unknown }>;
  setGeneration(view: GenerationView): void;
  /** Replace the taps (a restored mount, a lab scene). */
  setTaps(taps: readonly PlatePoint[]): void;
}

export function createFakeSessionPort(initial: { taps?: readonly PlatePoint[]; generation?: GenerationView; live?: boolean } = {}): FakeSessionPort {
  let taps: readonly PlatePoint[] = initial.taps ?? [];
  let generation: GenerationView = initial.generation ?? { phase: 'idle' };
  let live = initial.live ?? false;
  let note = '';
  let activity: string | null = null;
  let reqId = 0;
  const wire: Array<{ event: string; payload: unknown }> = [];
  const listeners = new Set<OnChange>();
  const tell = () => { for (const l of [...listeners]) l(); };
  return {
    wire,
    taps: () => taps,
    place(point) { taps = [...taps, { x: point.x, y: point.y }].slice(-3); tell(); },
    removeLatest() { taps = taps.slice(0, -1); tell(); },
    clear() { taps = []; tell(); },
    haptics: { fire: () => undefined },
    async commit() {
      if (generation.phase === 'pending' || taps.length === 0) return { kind: 'latched' };
      reqId += 1;
      wire.push({ event: 'emotion_update', payload: { taps, textPrompt: note, activity } });
      wire.push({ event: 'request_playlist', payload: { reqId } });
      generation = { phase: 'pending', progress: null };
      tell();
      return { kind: 'started', reqId };
    },
    async startHeart() {
      if (generation.phase === 'pending' || taps.length > 0) return { kind: 'latched' };
      reqId += 1;
      wire.push({ event: 'request_heart_playlist', payload: { reqId, heartRate: null } });
      generation = { phase: 'pending', progress: null };
      tell();
      return { kind: 'started', reqId };
    },
    generation: () => generation,
    live: () => live,
    setLive(on) { live = on; tell(); },
    note: () => note,
    setNote(text) { note = text; tell(); return 'accepted'; },
    activity: () => activity,
    setActivity(id) { activity = id; tell(); },
    subscribe(onChange) { listeners.add(onChange); return () => { listeners.delete(onChange); }; },
    setGeneration(view) { generation = view; tell(); },
    setTaps(next) { taps = next; tell(); },
  };
}
