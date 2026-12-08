// SessionPort over the v1 cold lane and the v1 generation wiring (B2 P2 charter §1 "Ports", §2 C-P2-3, §3, §4).
// The real music path is v1's, unchanged: a commit calls playbackSocket.requestPlaylist(), which emits
// emotion_update {taps, textPrompt, activity} then request_playlist {reqId} (the wire is byte-unchanged), and the
// v1 orchestrator plays the playlist_ready it gets. COLD is written only through the existing reducers.
//
// What this adapter adds on the client, within its own file (fork P2-H A):
//   · the CTA latch: a press while its own request is pending sends nothing and fires no haptic (P2-I A); the commit
//     haptic fires inside commit(), only when the commit is accepted;
//   · the availability rule: a commit needs ready or disconnected (RA-57, RA-109); heart needs ready;
//   · the owed-withdrawal gate (items 112 and 119): while HealthStatePort reports one, a commit, a heart start and
//     Live on first run settleOwed(), bounded by owedTimeoutMs (DEC-087's T_timeout, OPEN: a placeholder); a block,
//     a throw or a timeout ends Genesis as `withdrawalOwed` and no start packet leaves;
//   · Genesis always ends (invariant 6): its own settle timer, at settleMs, ends a pending request as `abandoned`;
//     a reply after that is ignored by this machine (the socket's own abandon is C-P2-1, to main);
//   · server failures reach the page as closed codes only; the v1 message never crosses this port (RA-64). Until
//     C-P2-2 forwards `reason`, every server failure is GENERIC;
//   · the note under OD-10: refused without a current grant; wiped when the grant reads none (also after a
//     hydrate); held but never shown under unknown;
//   · the effective Live mode (effectiveLiveMode.ts), recomputed on every input change and handed to
//     onEffectiveLive (the composition root's lane.setPushDemand), with syncLiveMode() on each change; a lane
//     closed{withdrawn|noOptIn} stores Live off (RA-61).
//
// The adapter keeps its own subscriptions to the v1 stores for its whole life (the Live sync and the note wipe must
// run while P2 is not on screen); dispose() releases them. A page's subscribe() is a plain listener set.

import type { PlatePoint } from '../../design/v2/components/Plate/geometry.ts';
import type { PlateHapticEvent } from '../../design/v2/components/PlateTouch/plateTouchModel.ts';
import type { OnChange, Unsubscribe } from '../ports/common.ts';
import type { HealthStatePort, HealthStateView } from '../ports/healthState.ts';
import type { PlaybackAvailability, PlaybackPort } from '../ports/playback.ts';
import type { GenerationView, SessionFailure, SessionPort, SessionStart } from '../ports/session.ts';
import { addTap, clearTaps, setActivity, setTextPrompt, undoTap, type EmotionState, type Tap } from '../../state/cold/emotionSlice';
import { TapCommitter } from '../../state/hot/laneCommit';
import { effectiveLiveMode } from './effectiveLiveMode.ts';

interface Readable<S> {
  getState(): S;
  subscribe(listener: (state: S, prev: S) => void): () => void;
}

export interface SessionAdapterDeps {
  readonly cold: { getState(): { emotion: EmotionState }; dispatch(action: { type: string }): unknown; subscribe(listener: () => void): () => void };
  /** playbackServices' playbackSocket: each request also begins the generation-status store. */
  readonly socket: { requestPlaylist(): number; requestHeartPlaylist(hr: number | null, sampledAt?: number): number; syncLiveMode(): void };
  readonly generation: Readable<{ generating: boolean; message: string | null }>;
  readonly playbackError: Readable<{ message: string | null; clear(): void }>;
  readonly liveMode: Readable<{ liveMode: boolean; setLiveMode(on: boolean): void }>;
  readonly connection: { online(): boolean; subscribe(listener: () => void): () => void };
  readonly health: HealthStatePort;
  readonly availability: { get(): PlaybackAvailability; subscribe(listener: () => void): () => void };
  readonly foreground: { active(): boolean; subscribe(listener: () => void): () => void };
  /** The heart press's one reading (lane.oneShot()); sends nothing. */
  oneShot(): Promise<number | null>;
  /** ConsentPort.settleOwed (AG4R3-B2-06 A). Absent: an owed withdrawal blocks. */
  readonly settleOwed?: () => Promise<'clear' | 'blocked'>;
  readonly haptics: { fire(event: PlateHapticEvent): void; commit(): void };
  /** The composition root's single writer of the lane's push demand (C-P2-3, item 124). */
  readonly onEffectiveLive?: (on: boolean) => void;
  /** Monotonic ms. */
  readonly now?: () => number;
  readonly settleMs?: number;
  readonly owedTimeoutMs?: number;
}

export interface SessionAdapter extends SessionPort {
  effectiveLive(): boolean;
  listenerCount(): number;
  dispose(): void;
}

/** The chip ids the page shows (activity.*) and the v1 wire keys (activities.ts). A Map, never a literal lookup (RA-80). */
const ACTIVITY_TO_WIRE = new Map<string, string>([
  ['running', 'running'],
  ['walking', 'walking'],
  ['commuting', 'commuting'],
  ['workout', 'workout'],
  ['resting', 'resting'],
  ['windingDown', 'winding down'],
]);
const WIRE_TO_ACTIVITY = new Map<string, string>([...ACTIVITY_TO_WIRE].map(([id, wire]) => [wire, id]));
export const ACTIVITY_IDS: readonly string[] = [...ACTIVITY_TO_WIRE.keys()];

const SETTLE_MS = 30_000;
/** DEC-087's T_timeout is OPEN (T9): a placeholder. */
const OWED_TIMEOUT_MS = 10_000;
/** A settle within this of settleMs is the auto-settle, not a served set. */
const SETTLE_SLACK_MS = 1_000;

const monotonic = (): number => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

export function createSessionAdapter(deps: SessionAdapterDeps): SessionAdapter {
  const now = deps.now ?? monotonic;
  const settleMs = deps.settleMs ?? SETTLE_MS;
  const owedTimeoutMs = deps.owedTimeoutMs ?? OWED_TIMEOUT_MS;
  const listeners = new Set<OnChange>();
  const tell = () => {
    for (const l of [...listeners]) {
      try { l(); } catch { /* one reader never stops the rest */ }
    }
  };

  const committer = new TapCommitter({ dispatch: (tap: Tap) => { deps.cold.dispatch(addTap(tap)); }, now: () => Date.now(), minGapMs: 0 });

  // ── The manual machine ──
  let result: GenerationView = { phase: 'idle' };
  let own: { readonly token: number; readonly startedAt: number; timer: ReturnType<typeof setTimeout> | null } | null = null;
  let token = 0;
  let starting = false;

  const finish = (view: GenerationView) => {
    if (own?.timer) clearTimeout(own.timer);
    own = null;
    result = view;
    tell();
  };
  const fail = (failure: SessionFailure): SessionStart => {
    finish({ phase: 'failed', failure });
    return { kind: 'failed', failure };
  };
  const begin = (): number => {
    token += 1;
    const mine = token;
    if (own?.timer) clearTimeout(own.timer);
    own = { token: mine, startedAt: now(), timer: null };
    own.timer = setTimeout(() => {
      if (own?.token === mine) finish({ phase: 'failed', failure: { source: 'client', kind: 'abandoned' } });
    }, settleMs);
    result = { phase: 'pending', progress: null };
    tell();
    return mine;
  };

  const onGeneration = (s: { generating: boolean; message: string | null }) => {
    if (own === null) {
      tell();
      return;
    }
    if (s.generating) {
      const progress = s.message != null ? 'LIBRARY_BUILDING' : null;
      if (result.phase !== 'pending' || result.progress !== progress) {
        result = { phase: 'pending', progress };
        tell();
      }
      return;
    }
    // v1 settles the status first and sets the error right after, in the same call: decide after it.
    const mine = own.token;
    const startedAt = own.startedAt;
    Promise.resolve().then(() => {
      if (own?.token !== mine) return;
      if (deps.playbackError.getState().message != null) finish({ phase: 'failed', failure: { source: 'server', reason: 'GENERIC' } });
      else if (now() - startedAt >= settleMs - SETTLE_SLACK_MS) finish({ phase: 'failed', failure: { source: 'client', kind: 'abandoned' } });
      else finish({ phase: 'ready' });
    });
  };

  const settleOwedBounded = (): Promise<'clear' | 'blocked'> => {
    const settle = deps.settleOwed;
    if (!settle) return Promise.resolve('blocked');
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve('blocked'), owedTimeoutMs);
      let p: Promise<'clear' | 'blocked'>;
      try { p = settle(); } catch { p = Promise.resolve('blocked'); }
      p.then((r) => { clearTimeout(timer); resolve(r === 'clear' ? 'clear' : 'blocked'); },
        () => { clearTimeout(timer); resolve('blocked'); });
    });
  };

  const pending = () => starting || (own !== null && result.phase === 'pending');
  const health = (): HealthStateView => deps.health.view();
  const heartAllowed = (): boolean => {
    const h = health();
    return deps.cold.getState().emotion.taps.length === 0
      && deps.availability.get() === 'ready'
      && h.grant === 'current' && h.verdict === 'open' && h.reading === 'present' && !h.owedWithdrawal
      && !deps.liveMode.getState().liveMode;
  };

  // ── Live ──
  const computeEffective = (): boolean => {
    const h = health();
    return effectiveLiveMode({
      stored: deps.liveMode.getState().liveMode,
      foreground: deps.foreground.active(),
      availability: deps.availability.get(),
      verdict: h.verdict,
      grant: h.grant,
      owedWithdrawal: h.owedWithdrawal,
    });
  };
  let effective = computeEffective();
  const syncLive = () => {
    const next = computeEffective();
    if (next === effective) return;
    effective = next;
    try { deps.onEffectiveLive?.(next); } catch { /* the push demand's writer is best-effort here */ }
    try { deps.socket.syncLiveMode(); } catch { /* the next connect re-asserts it */ }
  };

  // ── The note (OD-10) ──
  const wipeNoteIfNoGrant = () => {
    if (health().grant === 'none' && deps.cold.getState().emotion.textPrompt !== '') deps.cold.dispatch(setTextPrompt(''));
  };

  // ── The adapter's own subscriptions, for its whole life ──
  let lastHealth = health();
  const onHealth = () => {
    const h = health();
    if (h.verdict === 'closed' && (h.closedReason === 'withdrawn' || h.closedReason === 'noOptIn') && deps.liveMode.getState().liveMode) {
      deps.liveMode.getState().setLiveMode(false);
    }
    wipeNoteIfNoGrant();
    syncLive();
    if (h !== lastHealth) {
      lastHealth = h;
      tell();
    }
  };
  const offs: Array<() => void> = [
    deps.cold.subscribe(() => { wipeNoteIfNoGrant(); tell(); }),
    deps.generation.subscribe(onGeneration),
    deps.liveMode.subscribe(() => { syncLive(); tell(); }),
    deps.foreground.subscribe(() => syncLive()),
    deps.availability.subscribe(() => { syncLive(); tell(); }),
    deps.health.subscribe(onHealth),
    deps.connection.subscribe(() => tell()),
  ];
  wipeNoteIfNoGrant();

  const port: SessionAdapter = {
    taps: (): readonly PlatePoint[] => deps.cold.getState().emotion.taps,
    place(point) { committer.commit(point); },
    removeLatest() { deps.cold.dispatch(undoTap()); },
    clear() { deps.cold.dispatch(clearTaps()); },
    haptics: { fire: (event) => { try { deps.haptics.fire(event); } catch { /* haptics are non-essential */ } } },

    async commit(): Promise<SessionStart> {
      if (pending()) return { kind: 'latched' };
      const a = deps.availability.get();
      if (deps.cold.getState().emotion.taps.length === 0) return { kind: 'latched' };
      if (!(a === 'ready' || a === 'disconnected' || a === 'connecting')) return { kind: 'latched' };
      if (health().owedWithdrawal) {
        starting = true;
        result = { phase: 'pending', progress: null };
        tell();
        const settled = await settleOwedBounded();
        starting = false;
        if (settled !== 'clear') return fail({ source: 'client', kind: 'withdrawalOwed' });
      }
      try { deps.haptics.commit(); } catch { /* non-essential */ }
      try { deps.playbackError.getState().clear(); } catch { /* best effort */ }
      begin();
      const reqId = deps.socket.requestPlaylist();
      return { kind: 'started', reqId };
    },

    async startHeart(): Promise<SessionStart> {
      if (pending() || !heartAllowed()) return { kind: 'latched' };
      starting = true;
      let value: number | null = null;
      try { value = await deps.oneShot(); } catch { value = null; }
      starting = false;
      // The grant, the lane or the owed marker may have changed while the reading was taken.
      if (!heartAllowed()) return { kind: 'latched' };
      const at = now();
      try { deps.playbackError.getState().clear(); } catch { /* best effort */ }
      begin();
      const reqId = deps.socket.requestHeartPlaylist(typeof value === 'number' && Number.isFinite(value) ? value : null, at);
      return { kind: 'started', reqId };
    },

    generation(): GenerationView {
      if (own === null && result.phase !== 'pending' && deps.generation.getState().generating && effective) {
        return ASSEMBLING;
      }
      return result;
    },

    live: () => deps.liveMode.getState().liveMode,
    setLive(on) {
      if (!on) {
        deps.liveMode.getState().setLiveMode(false);
        return;
      }
      if (!health().owedWithdrawal) {
        deps.liveMode.getState().setLiveMode(true);
        return;
      }
      settleOwedBounded().then((r) => {
        if (r === 'clear') deps.liveMode.getState().setLiveMode(true);
      }).catch(() => undefined);
    },

    note() {
      const h = health();
      return h.grant === 'current' && !h.owedWithdrawal ? deps.cold.getState().emotion.textPrompt : '';
    },
    setNote(text) {
      const h = health();
      if (h.grant === 'current' && !h.owedWithdrawal) {
        deps.cold.dispatch(setTextPrompt(text));
        return 'accepted';
      }
      wipeNoteIfNoGrant();
      return 'refused';
    },

    activity() {
      const wire = deps.cold.getState().emotion.activity;
      return wire === null ? null : WIRE_TO_ACTIVITY.get(wire) ?? null;
    },
    setActivity(id) {
      deps.cold.dispatch(setActivity(id === null ? null : ACTIVITY_TO_WIRE.get(id) ?? null));
    },

    subscribe(onChange): Unsubscribe {
      listeners.add(onChange);
      let live = true;
      return () => {
        if (!live) return;
        live = false;
        listeners.delete(onChange);
      };
    },

    effectiveLive: () => effective,
    listenerCount: () => listeners.size,
    dispose() {
      offs.forEach((off) => { try { off(); } catch { /* best effort */ } });
      if (own?.timer) clearTimeout(own.timer);
      listeners.clear();
    },
  };
  return port;
}

const ASSEMBLING: GenerationView = { phase: 'pending', progress: 'ASSEMBLING' };

/** What the composition root passes the production adapter: the other lanes' ports and its own writers. */
export interface ProdSessionAdapterOptions {
  readonly health: HealthStatePort;
  /** P3's PlaybackPort (availability only). */
  readonly playback: Pick<PlaybackPort, 'availability' | 'subscribe'>;
  /** P1's LifecyclePort. */
  readonly lifecycle: { active(): boolean; subscribe(listener: () => void): () => void };
  readonly settleOwed?: () => Promise<'clear' | 'blocked'>;
  readonly onEffectiveLive?: (on: boolean) => void;
}

/**
 * The production adapter over the v1 singletons (only adapters import them, charter §0.2). Required lazily so a
 * page's closure, or a test of the pure adapter, never loads the native graph.
 */
export function createProdSessionAdapter(o: ProdSessionAdapterOptions): SessionAdapter {
  const { store, warmStore } = require('../../state/store') as typeof import('../../state/store');
  const services = require('../../experience/playback/playbackServices') as typeof import('../../experience/playback/playbackServices');
  const { generationStatusStore } = require('../../experience/generate/generationStatusStore') as typeof import('../../experience/generate/generationStatusStore');
  const { playbackErrorStore } = require('../../experience/playback/playbackErrorStore') as typeof import('../../experience/playback/playbackErrorStore');
  const { liveModeStore } = require('../../experience/generate/liveModeStore') as typeof import('../../experience/generate/liveModeStore');
  const { healthLane } = require('../../health/healthLaneServices') as typeof import('../../health/healthLaneServices');
  const { fireHaptic } = require('../../design/haptics') as typeof import('../../design/haptics');
  return createSessionAdapter({
    cold: store,
    socket: services.playbackSocket,
    generation: generationStatusStore,
    playbackError: playbackErrorStore,
    liveMode: liveModeStore,
    connection: {
      online: () => warmStore.getState().connection === 'connected',
      subscribe: (l) => warmStore.subscribe((s, prev) => { if (s.connection !== prev.connection) l(); }),
    },
    health: o.health,
    availability: { get: () => o.playback.availability(), subscribe: (l) => o.playback.subscribe(l) },
    foreground: o.lifecycle,
    oneShot: () => healthLane.oneShot(),
    settleOwed: o.settleOwed,
    haptics: { fire: () => fireHaptic('selection'), commit: () => fireHaptic('commit') },
    onEffectiveLive: o.onEffectiveLive,
  });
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
