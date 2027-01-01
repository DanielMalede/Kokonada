// The production factory: no session → null (the v2 flow signs in); a session → the v3 socket opened with that
// token, and the grant the mount site passes in mapped to its grantId (null when the server's answer carries none).
// The mount site owns the consentApi import, as grantConsent(grantProvenance()) (MB-062's guard).
const mockSocket = { on: jest.fn(), off: jest.fn(), emit: jest.fn(), emitWithAck: jest.fn(), connect: jest.fn(), disconnect: jest.fn() };
const mockCreate = jest.fn((_token: string) => mockSocket);
let mockToken: string | null = null;
let mockUid: string | null = null;
let mockReader: (() => string | null) | null = null;
const mockGrant = jest.fn();

const mockRefresh = jest.fn(async (): Promise<string | null> => { mockToken = 'tok-2'; return mockToken; });
let mockHold: number | null = null;
/** authSession.sessionEpoch(): a sign-in, a switch or a sign-out moves it (a refresh does not). */
let mockEpoch = 1;
jest.mock('../../auth/session', () => ({
  authSession: { getAccessToken: () => mockToken, getSessionUid: () => mockUid, refresh: () => mockRefresh(), hasSession: () => mockToken !== null, refreshHold: () => mockHold, sessionEpoch: () => mockEpoch },
}));
// The socket reads its token at every handshake (RA-6): the mock records what the first handshake would carry.
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: () => string | null) => { mockReader = t; return mockCreate(t() as string); } }));
const mockSend = jest.fn(async (..._a: unknown[]) => ({ ok: true, data: {} }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn(), delete: jest.fn(), send: (...a: unknown[]) => mockSend(...a) } }));
// App Remote as the native module answers (SpotifyRemoteModule.kt): commands reject until a connect succeeded; a
// connect with no on-device sign-in rejects NOT_LOGGED_IN; authorize() is Spotify's own sign-in screen.
// A started track is reported through the state stream as the module does (RA-27); `quiet` loses that stream, so
// only getPlayerState knows the track.
const mockRemote = { linked: false, signedIn: true, installed: true, quiet: false, current: null as string | null, calls: [] as string[] };
const mockListeners = new Set<(s: { trackUri: string | null; isPaused: boolean }) => void>();
const mockNotLinked = () => Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' });
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: {
    configure: jest.fn(), // runs at the adapter's import, before the test's own state exists
    isSpotifyInstalled: jest.fn(async () => mockRemote.installed),
    isConnected: jest.fn(async () => mockRemote.linked),
    authorize: jest.fn(async () => { mockRemote.calls.push('authorize'); mockRemote.signedIn = true; return 'ok'; }),
    connect: jest.fn(async () => {
      mockRemote.calls.push('connect');
      if (!mockRemote.signedIn) throw Object.assign(new Error('not logged in'), { code: 'NOT_LOGGED_IN' });
      mockRemote.linked = true;
    }),
    playUri: jest.fn(async (u: string) => {
      if (!mockRemote.linked) throw mockNotLinked();
      mockRemote.calls.push(`play ${u}`);
      mockRemote.current = u;
      if (!mockRemote.quiet) setTimeout(() => mockListeners.forEach((cb) => cb({ trackUri: u, isPaused: false })), 0);
    }),
    getPlayerState: jest.fn(async () => { mockRemote.calls.push('read'); return { trackUri: mockRemote.current, isPaused: !mockRemote.current }; }),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => { if (!mockRemote.linked) throw mockNotLinked(); }),
    onPlayerStateChanged: jest.fn((cb: (s: { trackUri: string | null; isPaused: boolean }) => void) => { mockListeners.add(cb); return () => { mockListeners.delete(cb); }; }),
  },
}));

import { productionServices } from '../productionServices';
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

describe('productionServices', () => {
  beforeEach(() => { mockCreate.mockClear(); mockSocket.connect.mockClear(); mockGrant.mockReset(); });

  it('MB-478: the player opens App Remote\'s link itself before it plays (the v1 boot\'s connect is not needed)', async () => {
    mockToken = 'tok';
    Object.assign(mockRemote, { linked: false, signedIn: true, installed: true, calls: [] });
    const s = productionServices()!;
    expect(await s.player.play(['spotify:track:a'])).toBe(true);
    expect(mockRemote.calls).toEqual(['connect', 'play spotify:track:a']);
  });

  it('MB-478: with no Spotify sign-in, a silent connect never opens the sign-in screen; a pressed one does', async () => {
    mockToken = 'tok';
    Object.assign(mockRemote, { linked: false, signedIn: false, installed: true, calls: [] });
    const s = productionServices()!;
    expect(await s.player.play(['spotify:track:a'])).toBe(false);
    expect(await s.player.connect!({ interactive: false })).toBe('needs_sign_in');
    expect(mockRemote.calls).not.toContain('authorize');
    expect(await s.player.connect!({ interactive: true })).toBe('connected');
    expect(mockRemote.calls).toContain('authorize');
    expect(await s.player.play(['spotify:track:a'])).toBe(true);
  });

  it('RA-27: with the state stream lost, the production player reads the state once and hears the track playing', async () => {
    jest.useFakeTimers();
    try {
      mockToken = 'tok';
      Object.assign(mockRemote, { linked: true, signedIn: true, installed: true, quiet: true, current: null, calls: [] });
      const s = productionServices()!;
      const p = s.player.play(['spotify:track:q']);
      for (let i = 0; i < 9; i++) await jest.advanceTimersByTimeAsync(1_000);
      expect(await p).toBe(true);
      expect(mockRemote.calls).toEqual(['play spotify:track:q', 'read']);
    } finally {
      mockRemote.quiet = false;
      jest.useRealTimers();
    }
  });

  it('RA-30: a server disconnect after auth_expired refreshes the session and connects the socket again; after close() nothing does', async () => {
    mockToken = 'tok';
    mockRefresh.mockClear();
    const handlers = new Map<string, (p?: unknown) => void>();
    mockSocket.on.mockImplementation((e: string, cb: (p?: unknown) => void) => { handlers.set(e, cb); });
    const s = productionServices()!;
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);
    handlers.get('auth_expired')?.();
    handlers.get('disconnect')!('io server disconnect');
    for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockSocket.connect).toHaveBeenCalledTimes(2);
    s.close();
    handlers.get('disconnect')?.('io server disconnect');
    for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    mockSocket.on.mockReset();
  });

  it('RA-30 residue: a refresh with no verdict waits the session\'s own hold; back in the foreground it is tried at once', async () => {
    jest.useFakeTimers();
    const { AppState } = jest.requireActual('react-native') as typeof import('react-native');
    const listeners: Array<(s: string) => void> = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: (s: string) => void) => {
      listeners.push(cb);
      return { remove: () => undefined };
    }) as never);
    try {
      mockToken = 'tok';
      mockHold = 30_000;
      mockRefresh.mockReset();
      mockRefresh.mockImplementation(async () => null); // inside the hold: no verdict
      const handlers = new Map<string, (p?: unknown) => void>();
      mockSocket.on.mockImplementation((e: string, cb: (p?: unknown) => void) => { handlers.set(e, cb); });
      const s = productionServices()!;
      handlers.get('disconnect')!('io server disconnect');
      await jest.advanceTimersByTimeAsync(10_000);
      expect(mockRefresh).toHaveBeenCalledTimes(1); // not every 5 s while the session holds
      listeners.forEach((l) => l('active'));
      await jest.advanceTimersByTimeAsync(0);
      expect(mockRefresh).toHaveBeenCalledTimes(2);
      s.close();
    } finally {
      spy.mockRestore();
      mockHold = null;
      mockRefresh.mockImplementation(async () => { mockToken = 'tok-2'; return mockToken; });
      mockSocket.on.mockReset();
      jest.useRealTimers();
    }
  });

  it('no session: null, and no socket is opened', () => {
    mockToken = null;
    expect(productionServices()).toBeNull();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('a session: the v3 socket is built with its token and connected', () => {
    mockToken = 'tok';
    const s = productionServices();
    expect(s).not.toBeNull();
    expect(mockCreate).toHaveBeenCalledWith('tok');
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);
  });

  it('close() disconnects the socket it opened (the mount closes the old services when the sign-in changes)', () => {
    mockToken = 'tok';
    mockSocket.disconnect.mockClear();
    const s = productionServices()!;
    expect(mockSocket.disconnect).not.toHaveBeenCalled();
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('SEC-378-1: after close() nothing more reaches that socket (a set_start is refused locally) and close is once', async () => {
    mockToken = 'tok';
    mockSocket.disconnect.mockClear();
    mockSocket.emit.mockClear();
    mockSocket.emitWithAck.mockClear();
    const s = productionServices()!;
    s.close();
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    const r = await s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    expect(r.ack).toEqual({ ok: false, code: 'DISCONNECTED' });
    s.set.playback('s1', 'paused', 't');
    expect(mockSocket.emitWithAck).not.toHaveBeenCalled();
    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it('SEC-378-5: the settings and the local store go to the encrypted store it is given, else memory only', () => {
    mockToken = 'tok';
    const kept = new Map<string, string>();
    const secure = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); return true; }, removeItem: (k: string) => { kept.delete(k); } };
    const s = productionServices(undefined, { secure: () => secure })!;
    s.local!.setItem('pebble.onb.seen', '1');
    expect(kept.get('pebble.onb.seen')).toBe('1');
    expect(productionServices()!.local!.getItem('pebble.onb.seen')).toBeNull();
  });

  // SEC-378-10: the handshake token belongs to the account the socket was opened for.
  it("SEC-378-10: opened as A, a session of B is never authenticated on A's socket, and the socket closes", async () => {
    mockToken = 'tokA'; mockUid = 'uA';
    mockSocket.disconnect.mockClear();
    const s = productionServices()!;
    expect(mockReader!()).toBe('tokA'); // A's own refreshed token is still read at every handshake
    mockToken = 'tokA2';
    expect(mockReader!()).toBe('tokA2');
    mockToken = 'tokB'; mockUid = 'uB'; // the account switched
    expect(mockReader!()).not.toBe('tokB');
    expect(mockReader!()).toBeNull();
    await Promise.resolve();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1); // closed once
  });

  it('SEC-378-10: after the session is cleared the socket carries no token (no fallback to the first one) and closes', async () => {
    mockToken = 'tokA'; mockUid = 'uA';
    mockSocket.disconnect.mockClear();
    productionServices();
    mockToken = null; mockUid = null;
    expect(mockReader!()).toBeNull();
    await Promise.resolve();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('MB-504: two sessions with no uid (v1 pairs) are told apart by the session epoch: B is never read, refreshed or kept for A', async () => {
    mockToken = 'tokA'; mockUid = null; mockEpoch = 7;
    mockSocket.disconnect.mockClear();
    mockRefresh.mockClear();
    const handlers = new Map<string, (p?: unknown) => void>();
    mockSocket.on.mockImplementation((e: string, cb: (p?: unknown) => void) => { handlers.set(e, cb); });
    try {
      productionServices();
      expect(mockReader!()).toBe('tokA');
      mockToken = 'tokB'; mockEpoch = 8; // another v1 pair signed in: its uid is null too
      handlers.get('disconnect')!('io server disconnect'); // A's socket refused before its next handshake
      for (let i = 0; i < 4; i++) await Promise.resolve();
      expect(mockRefresh).not.toHaveBeenCalled(); // B's refresh family is never spent for A's socket
      expect(mockReader!()).toBeNull();
      await Promise.resolve();
      expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    } finally {
      mockEpoch = 1;
      mockSocket.on.mockReset();
    }
  });

  it('the grant passed in maps to its grantId, and to null when there is none or it failed', async () => {
    mockToken = 'tok';
    const s = productionServices(() => mockGrant())!;
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true, grantId: 'g1' } });
    expect(await s.grantConsent!()).toBe('g1');
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true } });
    expect(await s.grantConsent!()).toBeNull();
    mockGrant.mockResolvedValueOnce({ ok: false, error: 'x' });
    expect(await s.grantConsent!()).toBeNull();
    expect(mockGrant).toHaveBeenCalledTimes(3);
  });

  it("MB-413: a withdrawal carries this phone's installation id, and '' while the phone has none", async () => {
    mockToken = 'tok';
    const sent = async () => { mockSend.mockClear(); await productionServices()!.consent.withdraw('g1'); return (mockSend.mock.calls[0][2] as { body: { deviceId: unknown } }).body.deviceId; };
    expect(await sent()).toBe('');
    const modules = NativeModules as Record<string, unknown>;
    modules.KokonadaInstallation = { installationId: async () => 'inst-1' };
    const os = Platform.OS;
    (Platform as { OS: string }).OS = 'android'; // a facade looks for its module on Android only
    try { expect(await sent()).toBe('inst-1'); } finally { delete modules.KokonadaInstallation; (Platform as { OS: string }).OS = os; }
  });

  it('MB-857: the count of players a debug build tells after a lost link reaches the development log', () => {
    mockToken = 'tok';
    const modules = NativeModules as Record<string, unknown>;
    modules.KokonadaSignals = {};
    const os = Platform.OS;
    (Platform as { OS: string }).OS = 'android';
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      productionServices();
      DeviceEventEmitter.emit('phonePlayers', { ms: 100, players: 1 });
      expect(log.mock.calls).toContainEqual(['[koko-set] after the link ended ms=100 players=1']);
    } finally { log.mockRestore(); delete modules.KokonadaSignals; (Platform as { OS: string }).OS = os; }
  });

  it('no grant passed in: the services carry no grant, so consent is never given without its provenance', () => {
    mockToken = 'tok';
    expect(productionServices()!.grantConsent).toBeUndefined();
  });

  it('does not import the consent API itself (the mount site wraps it with its provenance)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../productionServices.ts'), 'utf8') as string;
    expect(src).not.toMatch(/from\s*['"][^'"]*consentApi['"]/);
  });
});
