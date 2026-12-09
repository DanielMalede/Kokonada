import { configureStore } from '@reduxjs/toolkit';
import { createStore } from 'zustand/vanilla';
import emotionReducer, { hydrate } from '../../state/cold/emotionSlice';
import { createGenerationStatusStore } from '../../experience/generate/generationStatusStore';
import { createLiveModeStore } from '../../experience/generate/liveModeStore';
import type { PlaybackErrorState } from '../../experience/playback/playbackErrorStore';
import { createSessionAdapter, type SessionAdapterDeps } from '../adapters/sessionAdapter';
import { createFakeHealthState } from '../../design/lab/pages/P2/fakeAdapters';
import type { PlaybackAvailability } from '../ports/playback';

// SessionPort over the v1 cold lane and the v1 generation wiring (B2 P2 charter §2 C-P2-3, §4). Stateful fakes with
// the real behaviour: the REAL emotion reducer, the REAL generation-status store (its 30 s auto-settle included), the
// REAL Live store, and a socket fake that records packets the way KokonadaSocket emits them (emotion_update with the
// intent read at send time, then request_playlist).

interface Packet { readonly event: string; readonly payload: unknown }

function world(over: Partial<SessionAdapterDeps> = {}) {
  const cold = configureStore({ reducer: { emotion: emotionReducer } });
  const generation = createGenerationStatusStore(30_000);
  const playbackError = createStore<PlaybackErrorState>((set) => ({ message: null, set: (message) => set({ message }), clear: () => set({ message: null }) }));
  const liveMode = createLiveModeStore();
  const health = createFakeHealthState({ verdict: 'open', grant: 'current', reading: 'present' });
  const packets: Packet[] = [];
  let reqId = 0;
  let availability: PlaybackAvailability = 'ready';
  const availListeners = new Set<() => void>();
  let online = true;
  let active = true;
  const activeListeners = new Set<() => void>();
  const haptics: string[] = [];
  const effective: boolean[] = [];
  let clock = 0;
  const socket = {
    requestPlaylist() {
      reqId += 1;
      const e = cold.getState().emotion;
      packets.push({ event: 'emotion_update', payload: { taps: e.taps, textPrompt: e.textPrompt, activity: e.activity } });
      packets.push({ event: 'request_playlist', payload: { reqId } });
      generation.getState().begin();
      return reqId;
    },
    requestHeartPlaylist(heartRate: number | null) {
      reqId += 1;
      packets.push({ event: 'request_heart_playlist', payload: { reqId, heartRate } });
      generation.getState().begin();
      return reqId;
    },
    syncLiveMode() {
      packets.push({ event: 'live_mode', payload: { enabled: liveMode.getState().liveMode } });
    },
  };
  const deps: SessionAdapterDeps = {
    cold,
    socket,
    generation,
    playbackError,
    liveMode,
    connection: { online: () => online, subscribe: () => () => undefined },
    health,
    availability: { get: () => availability, subscribe: (l) => { availListeners.add(l); return () => availListeners.delete(l); } },
    foreground: { active: () => active, subscribe: (l) => { activeListeners.add(l); return () => activeListeners.delete(l); } },
    oneShot: async () => 72,
    haptics: { fire: (e) => haptics.push(e), commit: () => haptics.push('commit') },
    onEffectiveLive: (on) => effective.push(on),
    now: () => clock,
    settleMs: 30_000,
    owedTimeoutMs: 5_000,
    ...over,
  };
  const port = createSessionAdapter(deps);
  return {
    port, cold, generation, playbackError, liveMode, health, packets, haptics, effective,
    setAvailability(a: PlaybackAvailability) { availability = a; availListeners.forEach((l) => l()); },
    setOnline(o: boolean) { online = o; },
    setActive(a: boolean) { active = a; activeListeners.forEach((l) => l()); },
    tick(ms: number) { clock += ms; jest.advanceTimersByTime(ms); },
    serverReady() { generation.getState().settle(); playbackError.getState().clear(); },
    serverError(message: string) { generation.getState().settle(); playbackError.getState().set(message); },
  };
}

const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };
const startPackets = (ps: readonly Packet[]) => ps.filter((p) => ['emotion_update', 'request_playlist', 'request_heart_playlist'].includes(p.event) || (p.event === 'live_mode' && (p.payload as { enabled: boolean }).enabled));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('taps (cold lane, zero packets)', () => {
  it('place, replace on the 4th, remove and clear send nothing (invariant 1)', () => {
    const w = world();
    w.port.place({ x: 0.1, y: 0.1 });
    w.port.place({ x: 0.2, y: 0.2 });
    w.port.place({ x: 0.3, y: 0.3 });
    w.port.place({ x: 0.4, y: 0.4 });
    expect(w.port.taps()).toEqual([{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }, { x: 0.4, y: 0.4 }]);
    w.port.removeLatest();
    expect(w.port.taps()).toHaveLength(2);
    w.port.clear();
    expect(w.port.taps()).toEqual([]);
    expect(w.packets).toEqual([]);
  });

  it('taps() is stable between changes and clamps to the disc', () => {
    const w = world();
    w.port.place({ x: 3, y: 0 });
    expect(w.port.taps()).toBe(w.port.taps());
    expect(w.port.taps()[0].x).toBeCloseTo(1);
  });

  it('haptics forwards the plate events', () => {
    const w = world();
    w.port.haptics.fire('place');
    expect(w.haptics).toEqual(['place']);
  });
});

describe('commit', () => {
  it('emits exactly emotion_update then request_playlist, fires the commit haptic once, and latches', async () => {
    const w = world();
    w.port.place({ x: 0.5, y: 0.5 });
    const first = await w.port.commit();
    expect(first).toEqual({ kind: 'started', reqId: 1 });
    expect(w.packets.map((p) => p.event)).toEqual(['emotion_update', 'request_playlist']);
    expect(w.haptics).toEqual(['commit']);
    expect(w.port.generation()).toEqual({ phase: 'pending', progress: null });
    const second = await w.port.commit();
    expect(second).toEqual({ kind: 'latched' });
    expect(w.packets).toHaveLength(2);
    expect(w.haptics).toEqual(['commit']);
  });

  it('with no taps it is latched and sends nothing', async () => {
    const w = world();
    expect(await w.port.commit()).toEqual({ kind: 'latched' });
    expect(w.packets).toEqual([]);
  });

  it('under a provider availability that bars it, nothing leaves (RA-57)', async () => {
    const w = world();
    w.port.place({ x: 0.5, y: 0.5 });
    w.setAvailability('noProvider');
    expect(await w.port.commit()).toEqual({ kind: 'latched' });
    expect(w.packets).toEqual([]);
  });

  it('a served set moves the generation to ready; a server failure to a closed code, never its message', async () => {
    const w = world();
    w.port.place({ x: 0.5, y: 0.5 });
    await w.port.commit();
    w.serverReady();
    await flush();
    expect(w.port.generation()).toEqual({ phase: 'ready' });
    await w.port.commit();
    w.serverError('Groq said: secret detail');
    await flush();
    expect(w.port.generation()).toEqual({ phase: 'failed', failure: { source: 'server', reason: 'GENERIC' } });
    expect(JSON.stringify(w.port.generation())).not.toMatch(/Groq/);
  });

  it('the building progress shows while pending (LIBRARY_BUILDING)', async () => {
    const w = world();
    w.port.place({ x: 0.5, y: 0.5 });
    await w.port.commit();
    w.generation.getState().begin('Setting up your library…');
    expect(w.port.generation()).toEqual({ phase: 'pending', progress: 'LIBRARY_BUILDING' });
  });

  it('Genesis always ends: the settle abandons, and a late reply after it changes nothing (invariant 6, RA-60)', async () => {
    const w = world();
    w.port.place({ x: 0.5, y: 0.5 });
    await w.port.commit();
    w.tick(30_000);
    await flush();
    expect(w.port.generation()).toEqual({ phase: 'failed', failure: { source: 'client', kind: 'abandoned' } });
    w.serverReady();
    await flush();
    expect(w.port.generation()).toEqual({ phase: 'failed', failure: { source: 'client', kind: 'abandoned' } });
    expect(await w.port.commit()).toMatchObject({ kind: 'started' });
  });

  it('a biometric generation never moves an idle manual machine to ready (RA-67)', async () => {
    const w = world();
    w.generation.getState().begin('assembling');
    w.generation.getState().settle();
    await flush();
    expect(w.port.generation()).toEqual({ phase: 'idle' });
  });
});

describe('the owed-withdrawal gate (items 112 and 119; fork P2-H A)', () => {
  it.each([
    ['blocked', async () => 'blocked' as const],
    ['throws', async () => { throw new Error('net'); }],
    ['times out', () => new Promise<'clear'>(() => undefined)],
  ])('settle %s: zero start packets, failure withdrawalOwed', async (_n, settleOwed) => {
    const w = world({ settleOwed: settleOwed as () => Promise<'clear' | 'blocked'> });
    w.health.set({ owedWithdrawal: true });
    w.port.place({ x: 0.5, y: 0.5 });
    const p = w.port.commit();
    w.tick(5_000);
    expect(await p).toEqual({ kind: 'failed', failure: { source: 'client', kind: 'withdrawalOwed' } });
    expect(startPackets(w.packets)).toEqual([]);
    expect(w.port.generation()).toEqual({ phase: 'failed', failure: { source: 'client', kind: 'withdrawalOwed' } });
  });

  it('with no settle bound it is blocked', async () => {
    const w = world();
    w.health.set({ owedWithdrawal: true });
    w.port.place({ x: 0.5, y: 0.5 });
    expect(await w.port.commit()).toMatchObject({ kind: 'failed' });
    expect(startPackets(w.packets)).toEqual([]);
  });

  it('a confirmed settle lets the commit through', async () => {
    const w = world({ settleOwed: async () => 'clear' });
    w.health.set({ owedWithdrawal: true });
    w.port.place({ x: 0.5, y: 0.5 });
    expect(await w.port.commit()).toMatchObject({ kind: 'started' });
    expect(w.packets.map((p) => p.event)).toEqual(['emotion_update', 'request_playlist']);
  });

  it('Live on while owed settles first; blocked keeps Live off', async () => {
    const w = world({ settleOwed: async () => 'blocked' });
    w.health.set({ owedWithdrawal: true });
    w.port.setLive(true);
    await flush();
    expect(w.liveMode.getState().liveMode).toBe(false);
  });
});

describe('heart', () => {
  it('sends the one-shot value only when allowed', async () => {
    const w = world();
    expect(await w.port.startHeart()).toMatchObject({ kind: 'started' });
    expect(w.packets).toEqual([{ event: 'request_heart_playlist', payload: { reqId: 1, heartRate: 72 } }]);
  });

  it.each([
    ['grant unknown', { grant: 'unknown' }],
    ['lane closed', { verdict: 'closed' }],
    ['owed', { owedWithdrawal: true }],
    ['no reading', { reading: 'absent' }],
  ] as const)('is barred when %s', async (_n, over) => {
    const w = world({ settleOwed: async () => 'clear' });
    w.health.set(over);
    expect(await w.port.startHeart()).toEqual({ kind: 'latched' });
    expect(w.packets).toEqual([]);
  });

  it('is barred with taps on the plate and under disconnected', async () => {
    const w = world();
    w.setAvailability('disconnected');
    expect(await w.port.startHeart()).toEqual({ kind: 'latched' });
    expect(w.packets).toEqual([]);
  });
});

describe('the note (OD-10, RA-93)', () => {
  it('accepted only with a current grant', () => {
    const w = world();
    expect(w.port.setNote('rainy')).toBe('accepted');
    expect(w.port.note()).toBe('rainy');
    expect(w.cold.getState().emotion.textPrompt).toBe('rainy');
  });

  it('unknown: refused, held but never shown', () => {
    const w = world();
    w.port.setNote('rainy');
    w.health.set({ grant: 'unknown' });
    expect(w.port.note()).toBe('');
    expect(w.port.setNote('other')).toBe('refused');
    expect(w.cold.getState().emotion.textPrompt).toBe('rainy');
  });

  it('none: refused and the stored note wiped, also on a change while subscribed and at hydrate', () => {
    const w = world();
    const off = w.port.subscribe(() => undefined);
    w.port.setNote('rainy');
    w.health.set({ grant: 'none' });
    expect(w.cold.getState().emotion.textPrompt).toBe('');
    w.cold.dispatch(hydrate({ textPrompt: 'restored' }));
    expect(w.cold.getState().emotion.textPrompt).toBe('');
    expect(w.port.setNote('again')).toBe('refused');
    off();
  });

  it('an owed withdrawal hides the note', () => {
    const w = world();
    w.port.setNote('rainy');
    w.health.set({ owedWithdrawal: true });
    expect(w.port.note()).toBe('');
  });
});

describe('activity', () => {
  it('maps the chip ids to the wire keys and back, and refuses an unknown id', () => {
    const w = world();
    w.port.setActivity('windingDown');
    expect(w.cold.getState().emotion.activity).toBe('winding down');
    expect(w.port.activity()).toBe('windingDown');
    w.port.setActivity('working');
    expect(w.cold.getState().emotion.activity).toBeNull();
    w.port.setActivity(null);
    expect(w.port.activity()).toBeNull();
  });
});

describe('Live (RA-96, RA-54, RA-57, RA-61)', () => {
  it('the effective mode follows every input and is pushed on each change', async () => {
    const w = world({ settleOwed: async () => 'clear' });
    const off = w.port.subscribe(() => undefined);
    w.port.setLive(true);
    await flush();
    expect(w.port.live()).toBe(true);
    expect(w.port.effectiveLive()).toBe(true);
    w.setActive(false);
    expect(w.port.effectiveLive()).toBe(false);
    w.setActive(true);
    w.setAvailability('disconnected');
    expect(w.port.effectiveLive()).toBe(false);
    expect(w.port.live()).toBe(true);
    w.setAvailability('ready');
    expect(w.effective).toEqual([true, false, true, false, true]);
    expect(w.packets.filter((p) => p.event === 'live_mode').length).toBeGreaterThanOrEqual(5);
    off();
  });

  it('a withdrawn or noOptIn lane stores Live off; stale keeps the preference', () => {
    const w = world();
    const off = w.port.subscribe(() => undefined);
    w.liveMode.getState().setLiveMode(true);
    w.health.set({ verdict: 'closed', closedReason: 'stale' });
    expect(w.liveMode.getState().liveMode).toBe(true);
    w.health.set({ verdict: 'closed', closedReason: 'withdrawn' });
    expect(w.liveMode.getState().liveMode).toBe(false);
    off();
  });
});

describe('subscribe', () => {
  it('refcounts: 50 cycles leave no source listener', () => {
    const w = world();
    for (let n = 0; n < 50; n += 1) {
      const offs = [w.port.subscribe(() => undefined), w.port.subscribe(() => undefined)];
      offs.forEach((o) => o());
    }
    expect(w.port.listenerCount()).toBe(0);
  });

  it('tells a change of the taps and of the generation', async () => {
    const w = world();
    let n = 0;
    const off = w.port.subscribe(() => { n += 1; });
    w.port.place({ x: 0.5, y: 0.5 });
    const before = n;
    await w.port.commit();
    expect(n).toBeGreaterThan(before);
    off();
  });
});
