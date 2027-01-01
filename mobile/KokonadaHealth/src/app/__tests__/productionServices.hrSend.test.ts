// MB-629: the heart-rate sender (MB-625) as the production v3 services start it: a strap reading published on the
// tap during a playing set reaches the services' own socket as biometric_push; close() stops it; an account switch
// leaves exactly one sender. MB-626 (SP-8, the production half): a session with no uid turns off the read switch of
// the account GET /me named. Composed over the real services, player, tap, health-read gate and current-user store;
// the lane's verdict is a stateful fake (the real lane needs the device), the socket and App Remote are fakes.
// The socket as socket.io reports it: 'connect' once the handshake is through, 'disconnect' when it drops.
const mockHandlers = new Map<string, Set<(p?: unknown) => void>>();
const mockFire = (e: string, p?: unknown) => { [...(mockHandlers.get(e) ?? [])].forEach((cb) => cb(p)); };
const mockSocket = {
  on: jest.fn((e: string, cb: (p?: unknown) => void) => { if (!mockHandlers.has(e)) mockHandlers.set(e, new Set()); mockHandlers.get(e)!.add(cb); }),
  off: jest.fn((e: string, cb: (p?: unknown) => void) => { mockHandlers.get(e)?.delete(cb); }),
  emit: jest.fn(), emitWithAck: jest.fn(),
  connect: jest.fn(() => { setTimeout(() => mockFire('connect'), 0); }),
  disconnect: jest.fn(() => { mockFire('disconnect', 'io client disconnect'); }),
  active: true,
};
let mockToken: string | null = 'tok';
let mockUid: string | null = 'u-a';
let mockEpoch = 1;
let mockReader: (() => string | null) | null = null;
jest.mock('../../auth/session', () => ({
  authSession: {
    getAccessToken: () => mockToken, getSessionUid: () => mockUid, refresh: async () => mockToken,
    hasSession: () => mockToken !== null, refreshHold: () => null, sessionEpoch: () => mockEpoch,
  },
}));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: () => string | null) => { mockReader = t; return mockSocket; } }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(async () => ({ ok: false })), post: jest.fn(), delete: jest.fn() } }));

const mockListeners = new Set<(s: { trackUri: string | null; isPaused: boolean }) => void>();
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: {
    configure: jest.fn(),
    isSpotifyInstalled: jest.fn(async () => true),
    isConnected: jest.fn(async () => true),
    authorize: jest.fn(async () => 'ok'),
    connect: jest.fn(async () => undefined),
    playUri: jest.fn(async (u: string) => { setTimeout(() => mockListeners.forEach((cb) => cb({ trackUri: u, isPaused: false })), 0); }),
    getPlayerState: jest.fn(async () => ({ trackUri: null, isPaused: true })),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    onPlayerStateChanged: jest.fn((cb: (s: { trackUri: string | null; isPaused: boolean }) => void) => { mockListeners.add(cb); return () => { mockListeners.delete(cb); }; }),
  },
}));

// The lane's verdict as the real lane reports it: a state and a change signal.
const mockLane = { state: 'open' as 'open' | 'closed' | 'unknown', subs: new Set<() => void>() };
jest.mock('../../health/healthLaneServices', () => ({
  ...jest.requireActual('../../health/healthLaneServices'),
  healthLane: {
    verdict: () => ({ state: mockLane.state }),
    subscribe: (cb: () => void) => { mockLane.subs.add(cb); return () => { mockLane.subs.delete(cb); }; },
  },
}));

import { AppState, Platform } from 'react-native';
import { readRecords } from 'react-native-health-connect';
import { productionServices } from '../productionServices';
import * as tap from '../../health/hrSampleTap';
import { publishStrapSample } from '../../health/hrSampleTap';
import { configureHealthReadGate, healthReadAllowed } from '../../health/healthReadGate';
import { currentUserStore } from '../../auth/currentUser';

const kv = new Map<string, string>();
/** The senders listening on the tap now: each subscription the real tap took, less those given back. */
let liveTaps = 0;
const realSubscribe = tap.subscribeStrapSamples; // the real tap, taken before the spy replaces the export
jest.spyOn(tap, 'subscribeStrapSamples').mockImplementation((cb) => {
  const un = realSubscribe(cb);
  liveTaps += 1;
  let done = false;
  return () => { if (!done) { done = true; liveTaps -= 1; } un(); };
});
const strapListenerCount = () => liveTaps;
const secure = () => ({ getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => { kv.set(k, v); return true; }, removeItem: (k: string) => { kv.delete(k); } });
const tick = () => new Promise((r) => setTimeout(r, 5));
const pushes = () => mockSocket.emit.mock.calls.filter(([e]) => e === 'biometric_push');
const reading = (bpm: number) => { const at = Date.now(); publishStrapSample({ bpm, at, linkedAt: at - 61_000 }); };

describe('productionServices: the heart-rate sender (MB-629)', () => {
  const opened: Array<{ close(): void }> = [];
  beforeEach(() => {
    mockSocket.emit.mockClear();
    mockHandlers.clear();
    mockToken = 'tok'; mockUid = 'u-a'; mockEpoch = 1; mockLane.state = 'open';
    kv.clear();
    configureHealthReadGate({ kv: { getString: (k) => kv.get(k) ?? null } });
    currentUserStore.getState().setUser({ id: 'u-a' } as never);
  });
  afterEach(() => { opened.splice(0).forEach((s) => s.close()); });

  it('a strap reading published during a playing set reaches the services\' socket as biometric_push', async () => {
    const s = productionServices(undefined, { secure })!;
    opened.push(s);
    expect(await s.player.play(['spotify:track:a'])).toBe(true);
    await tick();
    reading(71);
    expect(pushes()).toHaveLength(1);
    expect(pushes()[0][1]).toEqual(expect.objectContaining({ source: 'ble_strap', raw: expect.objectContaining({ bpm: 71, settled: true }) }));
  });

  it('close() stops the sender: no listener is left on the tap and a later reading sends nothing', async () => {
    const base = strapListenerCount();
    const s = productionServices(undefined, { secure })!;
    expect(strapListenerCount()).toBe(base + 1);
    await s.player.play(['spotify:track:a']);
    await tick();
    s.close();
    expect(strapListenerCount()).toBe(base);
    reading(72);
    expect(pushes()).toHaveLength(0);
  });

  it('an account switch leaves one sender: the old services close at their next handshake, the new ones send once', async () => {
    const base = strapListenerCount();
    const a = productionServices(undefined, { secure })!;
    opened.push(a);
    const readerA = mockReader!;
    await a.player.play(['spotify:track:a']);
    await tick();
    mockEpoch = 2; mockUid = 'u-b';
    currentUserStore.getState().setUser({ id: 'u-b' } as never);
    expect(readerA()).toBeNull(); // the old socket's handshake carries no token and closes it
    await tick();
    expect(strapListenerCount()).toBe(base);
    const b = productionServices(undefined, { secure })!;
    opened.push(b);
    await b.player.play(['spotify:track:b']);
    await tick();
    expect(strapListenerCount()).toBe(base + 1);
    reading(73);
    expect(pushes()).toHaveLength(1);
  });

  it('SP-8 (MB-626): with no session uid, a Health Connect disconnect turns off the switch of the account /me named', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try {
      mockUid = null;
      currentUserStore.getState().setUser({ id: 'u-me' } as never);
      const s = productionServices(undefined, { secure })!;
      opened.push(s);
      expect(healthReadAllowed('u-me')).toBe(true);
      expect(await s.device!.healthConnect.disconnect()).toBe(true);
      expect(healthReadAllowed('u-me')).toBe(false);
    } finally {
      Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    }
  });

  it('MB-629: between sets, the Body screen in front sends a fresh Health Connect record; leaving the foreground or the screen stops it', async () => {
    const listeners: Array<(s: string) => void> = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      listeners.push(cb);
      return { remove: () => undefined };
    }) as never);
    const read = readRecords as jest.Mock;
    try {
      read.mockImplementation(async () => ({ records: [{ metadata: { dataOrigin: 'com.example.beat' }, samples: [{ time: new Date(Date.now() - 2_000).toISOString(), beatsPerMinute: 64 }] }] }));
      const s = productionServices(undefined, { secure })! as ReturnType<typeof productionServices> & { bodyScreen(open: boolean): void };
      opened.push(s!);
      await tick();
      s.bodyScreen(true);
      await tick();
      expect(pushes().map(([, p]) => (p as { source: string }).source)).toEqual(['health_connect']);
      listeners.forEach((l) => l('background'));
      read.mockClear();
      s.bodyScreen(false);
      s.bodyScreen(true); // opened again while the app is away: nothing is read
      await tick();
      expect(read).not.toHaveBeenCalled();
      expect(pushes()).toHaveLength(1);
    } finally {
      spy.mockRestore();
      read.mockReset();
      read.mockResolvedValue({ records: [] });
    }
  });
});
