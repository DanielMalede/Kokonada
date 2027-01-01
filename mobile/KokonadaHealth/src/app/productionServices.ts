// The production v3 services: the session's token opens the v3 socket (wire 3), HTTP goes through the app's REST
// client (PUT and headed calls through its send()), the player is Spotify App Remote, and consent is granted
// through the existing flow (src/health/consentApi.ts, owner (c)), whose answer carries the v3 grantId (H-23).
// The mount site passes that flow in as () => grantConsent(grantProvenance()) (MB-062): this file never imports it.
import { AppState, I18nManager } from 'react-native';
import { authSession } from '../auth/session';
import { apiClient } from '../net/apiClient';
import { createV3Socket } from '../net/socketFactory';
import { keepLine } from '../net/lineKeeper';
import { recoverV3Auth } from '../net/v3SocketAuth';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { spotifyRemoteAdapter } from '../experience/player/spotifyRemoteAdapter';
import type { RemoteLike } from './spotifyPlayer';
import { playOrder } from './playOrder';
import { BACKEND_URL } from '../health/config';
import { BUILD_WATCHDOG_MS } from './params';
import { createDeviceServices } from './deviceServices';
import { bindDeviceDeps, type SecureSource } from './productionDevice';
import { composeServices } from './services';
import type { AckSocket } from '../net/setClient';
import type { AppServices, LocalStore } from '../state/v3/appStore';
import { END_OVER } from '../state/v3/owedEnds';
import { Secure, Signals } from '../native';
import { subscribe as onConnectivity, captivePortal } from '../native/connectivity';
import { warmStore } from '../state/store';
import { monotonicNow } from '../state/warm/warmStore';
import { freshLiveHr, strapWarming } from '../health/liveHrLimits';
import { subscribeStrapSamples } from '../health/hrSampleTap';
import { versionPort } from './versionPort';
import { installationId } from '../native/installation';
import { startProductionHrSend } from './hrSendProduction';
import { getCurrentUserId } from '../auth/currentUser';

export type GrantFlow = () => Promise<{ ok: boolean; data?: unknown }>;
export type ProductionOptions = {
  /** The encrypted store the boot opened (src/prodBootstrap.ts bootSecureStore); none: memory only (SEC-378-5). */
  secure?: SecureSource;
};

/** The signed-in app's store and its "keep the set's order" setting, for the one Spotify below. */
let orderStore: SecureSource = () => null;
let orderWanted = async (): Promise<boolean> => true;
/** MB-755: Spotify's shuffle and repeat during a set and after it. One for the app, as Spotify is: a store rebuilt mid-way goes on with it. */
const order = playOrder({
  connected: async () => SpotifyRemote.isConnected(),
  connect: () => spotifyRemoteAdapter.connect('', { interactive: false }),
  read: async () => SpotifyRemote.getPlayOrder(),
  setShuffle: async (on) => SpotifyRemote.setShuffle(on),
  setRepeat: async (mode) => SpotifyRemote.setRepeat(mode),
  store: () => orderStore(),
  wanted: () => orderWanted(),
});

/**
 * MB-478: App Remote as the v3 player drives it. The link is opened through the v1 adapter's connect (its import
 * configured the module with the app's identity): non-interactive, a missing Spotify sign-in is NEEDS_SIGN_IN and
 * no screen opens; interactive (a pressed button), Spotify's one-time sign-in runs.
 */
const v3Remote: RemoteLike = {
  playUri: (uri) => { void order.off(); return SpotifyRemote.playUri(uri); }, // a repeat left on would play one song for ever
  playAt: async (contextUri, index) => {
    await order.off(); // before, so the place asked for is the playlist's own; and after, on what then plays
    await SpotifyRemote.skipToIndex(contextUri, index);
    void order.off();
  },
  setOver: () => order.back(),
  unlink: () => SpotifyRemote.disconnect(),
  onDropped: (cb) => SpotifyRemote.onRemoteDisconnected?.(cb) ?? (() => undefined),
  pause: () => SpotifyRemote.pause(),
  resume: () => SpotifyRemote.resume(),
  onPlayerStateChanged: (cb) => SpotifyRemote.onPlayerStateChanged(cb),
  connect: ({ interactive }) => spotifyRemoteAdapter.connect('', { interactive }),
  isConnected: () => SpotifyRemote.isConnected(),
  isInstalled: () => SpotifyRemote.isSpotifyInstalled(),
  getPlayerState: () => SpotifyRemote.getPlayerState(), // RA-27: the one read when no report of a start came
  canPlayOnDemand: async () => SpotifyRemote.canPlayOnDemand(),
  switchToLocalDevice: async () => SpotifyRemote.switchToLocalDevice(),
  phone: {
    watch: (on) => Signals.watch(on),
    sounding: () => Signals.sounding(),
    soundAfter: () => Signals.soundAfter(),
    onSound: (cb) => Signals.onSound(cb),
    onPlayers: (cb) => Signals.onPlayers(cb),
    pauseCause: (agoMs) => Signals.pauseCause(agoMs),
  },
};

/** The app in front or away (the Kokonada lock's trigger). */
const foreground: NonNullable<AppServices['foreground']> = (cb) => {
  const sub = AppState.addEventListener('change', (st) => { if (st === 'active') cb(true); else if (st === 'background') cb(false); });
  return () => sub?.remove(); // the test preset's AppState mock returns no subscription
};

/**
 * This phone's live strap reading, for the board's pill and the Body screen only. A Health Connect sample in the warm
 * lane is left out: the lane does not keep when it was measured, so it cannot be called live.
 */
const liveHr: NonNullable<AppServices['liveHr']> = {
  current() {
    const w = warmStore.getState();
    const t = monotonicNow();
    const bpm = w.biometricSource === 'ble' ? freshLiveHr(w, t) : null;
    return bpm === null || w.liveHrAt === null ? null : { bpm, ageMs: t - w.liveHrAt };
  },
  subscribe: (cb) => warmStore.subscribe((s, prev) => {
    if (s.liveHrAt === prev.liveHrAt && s.biometricSource === prev.biometricSource) return;
    cb(s.biometricSource === 'ble' ? s.liveHr : null);
  }),
};

/** A store that lives only as long as this run: what is kept when no encrypted store could be opened. */
function memoryStore(): LocalStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); return true; }, removeItem: (k) => { m.delete(k); } };
}

/** What the phone itself gives the store, signed in or not. */
function phoneSide(secure: SecureSource): Pick<AppServices, 'local' | 'foreground' | 'connectivity' | 'captivePortal' | 'hideRecents' | 'systemLang' | 'version'> {
  const fallback = memoryStore();
  const local: LocalStore = {
    getItem: (k) => { const st = secure(); return st ? st.getItem(k) : fallback.getItem(k); },
    setItem: (k, v) => { const st = secure(); return st ? st.setItem(k, v) : fallback.setItem(k, v); },
    removeItem: (k) => { fallback.removeItem(k); secure()?.removeItem(k); },
  };
  return {
    local,
    version: versionPort(local), // UI-820: signed in or not, a build the server no longer accepts shows its screen
    foreground,
    connectivity: onConnectivity,
    captivePortal,
    hideRecents: (on) => Secure.setRecentsHidden(on),
    systemLang: () => String(I18nManager.getConstants?.()?.localeIdentifier ?? ''),
  };
}

/** RA-A1: a socket that is down for its own token renewal is not said to be down unless it stays so this long. */
const RENEW_DOWN_MS = 5_000;

/** RA-A1: what the socket's token renewal has to know of the packets, and the packets of the renewal. */
type Line = {
  /** Who is told that the socket dropped. */
  downs: Array<(why?: unknown) => void>;
  beforeSend(): void;
  waitsFor<T>(event: string, answer: Promise<T>): Promise<T>;
};

/**
 * SEC-378-1: the socket these services hand out stops at close(): it is disconnected once, and anything the old
 * store still tries afterwards (a set_start, a steer, an offer answer) is refused here, so nothing of the person who
 * signed out is sent on it and nothing reaches the next person's account through it.
 */
function closable(socket: AckSocket & { disconnect(): void }, line: Line): { socket: AckSocket; close(): void } {
  let closed = false;
  return {
    socket: {
      on: (e, cb) => { if (e === 'disconnect') line.downs.push(cb); else socket.on(e, cb); },
      off: (e, cb) => { if (e === 'disconnect') line.downs = line.downs.filter((d) => d !== cb); else socket.off(e, cb); },
      emit: (e, p) => { if (!closed) { line.beforeSend(); socket.emit(e, p); } },
      emitWithAck: (e, p, t) => {
        if (closed) return Promise.reject(new Error('closed'));
        line.beforeSend();
        return line.waitsFor(e, socket.emitWithAck(e, p, t));
      },
    },
    close() {
      if (closed) return;
      closed = true;
      socket.disconnect();
    },
  };
}

/**
 * `close()` disconnects the socket these services opened; the store calls it when its session ends, the mount when the
 * sign-in changes. MB-629: `bodyScreen(open)` tells the heart-rate sender the Body screen opened or closed.
 */
export function productionServices(grantFlow?: GrantFlow, opts: ProductionOptions = {}): (AppServices & { close(): void; bodyScreen(open: boolean): void }) | null {
  const token = authSession.getAccessToken();
  if (!token) return null;
  // SEC-378-10: this socket belongs to the account it was opened for. RA-6: every handshake reads the session's
  // current token (a refresh rotates it), but only while that session is still this account's: after a switch or a
  // sign-out the handshake carries none and the socket closes, never B's token on A's socket nor A's last token.
  const uid = authSession.getSessionUid();
  // MB-504: a v1 pair has no uid (null), so two of them are told apart only by the session's epoch (a sign-in, a
  // switch or a sign-out moves it; a refresh does not).
  const epoch = authSession.sessionEpoch();
  const mine = () => authSession.sessionEpoch() === epoch && authSession.getSessionUid() === uid;
  let closeSocket = () => {};
  /** RA-A1: the token of the last handshake: the one whose end the server counts for this connection. */
  let carried: string | null = null;
  const raw = createV3Socket(() => {
    if (mine()) { carried = authSession.getAccessToken(); return carried; }
    void Promise.resolve().then(closeSocket);
    return null;
  });
  // MB-625: whether the socket is connected now, as socket.io reports it: the heart-rate sender drops a sample rather
  // than let socket.io buffer it for a reconnect.
  let connected = false;
  let lateDown: ReturnType<typeof setTimeout> | null = null;
  const stopLateDown = () => { if (lateDown) clearTimeout(lateDown); lateDown = null; };
  raw.on('connect', () => { connected = true; stopLateDown(); });
  raw.on('disconnect', (why) => {
    connected = false;
    stopLateDown();
    const tell = () => { lateDown = null; line.downs.forEach((cb) => cb(why)); };
    if (recovery.renewing()) lateDown = setTimeout(tell, RENEW_DOWN_MS); else tell();
  });
  // RA-A1: the acks that are out, and the build whose result comes to this connection only.
  let acksOut = 0;
  let buildSince: number | null = null;
  const buildOver = () => { buildSince = null; };
  raw.on('playlist_ready', buildOver);
  raw.on('playlist_error', buildOver);
  raw.on('playlist_building', () => { if (buildSince !== null) buildSince = Date.now(); }); // MB-790: it still works
  raw.on('connect_error', () => { connected = false; });
  // MB-1010: a set from its request until the server took its end: the line is looked for behind another app too.
  let setOn = false;
  /** Moved by every start, so the late answer to an older set's end says nothing about the newer one. */
  let sets = 0;
  raw.on('playlist_ready', () => { setOn = true; });
  raw.on('set_ended', () => { setOn = false; });
  raw.on('playlist_error', () => { setOn = false; });
  const stopLine = keepLine(raw, { foreground, connectivity: onConnectivity, holdsSet: () => setOn });
  // RA-30: a refused token (auth_expired, a refused handshake) is refreshed and the socket connects again, only
  // while the session is still this account's; close() ends it.
  const recovery = recoverV3Auth(raw, {
    refresh: () => (mine() ? authSession.refresh() : Promise.resolve(null)),
    hasSession: () => authSession.hasSession() && mine(),
    holdMs: () => authSession.refreshHold(), // RA-30 residue: a hold after a 429 is waited out, never hammered
  }, {
    onActive: (cb) => {
      const off = foreground((active) => { if (active) cb(); });
      let online: boolean | null = null;
      const offNet = onConnectivity((v) => { if (online === false && v) cb(); online = v; }); // MB-1010: a returned network is one try too
      return () => { off(); offNet(); };
    },
    token: () => carried,
    quiet: () => acksOut === 0 && (buildSince === null || Date.now() - buildSince > BUILD_WATCHDOG_MS),
  });
  const line: Line = {
    downs: [],
    beforeSend: () => recovery.beforeSend(),
    waitsFor: (event, answer) => {
      acksOut += 1;
      if (event === 'set_start') buildSince = Date.now();
      if (event === 'set_start' || event === 'set_playing') { setOn = true; sets += 1; }
      const mySet = sets;
      const back = () => { acksOut -= 1; };
      // An end taken, or refused for good, is the end; one refused for now (RATE_LIMITED) or lost is still owed (RA-5). A start refused or
      // unanswered leaves no set to be reached for.
      const said = (a: unknown) => {
        back();
        const { ok, code } = (a ?? {}) as { ok?: unknown; code?: unknown };
        const over = event === 'set_end' ? ok === true || END_OVER.includes(String(code)) : event === 'set_start' && ok === false;
        if (over && mySet === sets) setOn = false;
      };
      void Promise.resolve(answer).then(said, () => { back(); if (event === 'set_start') setOn = false; });
      return answer;
    },
  };
  raw.connect();
  const closed = closable(raw, line);
  const socket = closed.socket;
  let stopHr = () => {};
  let stopOrder = () => {};
  const close = () => { stopHr(); stopOrder(); recovery.stop(); stopLine(); closed.close(); stopLateDown(); };
  closeSocket = close;
  const secure: SecureSource = opts.secure ?? (() => null);
  // SEC-378-17: a Health Connect disconnect turns this account's read switch off.
  const device = createDeviceServices({ ...bindDeviceDeps({ rest: apiClient, backendUrl: BACKEND_URL, secure }), account: () => uid, me: getCurrentUserId });
  const services = composeServices({
    socket,
    rest: apiClient,
    remote: v3Remote,
    trace: __DEV__ ? (line) => console.log(`[koko-set] ${line}`) : undefined,
    deviceId: async () => (await installationId()) ?? '', // MB-413; the server stores none for ''
    device,
    grant: grantFlow && (async () => {
      const r = await grantFlow();
      const id = r.ok ? (r.data as { grantId?: unknown } | undefined)?.grantId : null;
      return typeof id === 'string' && id ? id : null;
    }),
  });
  // RA-5: a set whose music did not start has failed; the answer of a play that a newer one replaced is not this set's.
  const play = services.player.play.bind(services.player);
  let plays = 0;
  services.player.play = (uris, how) => {
    plays += 1;
    const mine = plays;
    return play(uris, how).then((ok) => { if (!ok && mine === plays) setOn = false; return ok; });
  };
  // RA-A1: a token that is over is renewed here, before the sender looks: the sample of that moment is dropped, not held.
  const hrLine = () => { recovery.beforeSend(); return connected; };
  // MB-625: the heart-rate sender of this account's socket; close() stops it first (an account switch closes these).
  const hr = startProductionHrSend({ socket: { emit: (e, p) => socket.emit(e, p), connected: hrLine }, player: services.player, mine, foreground });
  stopHr = () => hr.stop();
  orderStore = secure;
  orderWanted = async () => (await device.prefs.load()).keepOrder;
  // An app Android stopped during a set gives back what it turned off, and closes the link it opened for that (MB-896).
  const giveOrder = () => { void order.owed().then((opened) => { if (opened) services.player.release?.(); }); };
  giveOrder();
  stopOrder = foreground((active) => { if (active) giveOrder(); });
  return {
    ...services, ...phoneSide(secure), close, liveHr, bodyScreen: hr.bodyScreen,
    // MB-599: whether the strap still settles, by the sender's own rule; the reading itself does not go this way.
    strapWarming: (cb) => subscribeStrapSamples((r) => cb(strapWarming(r))),
    lastExit: Signals.lastExit, // MB-600
  };
}

/** Nobody is signed in: every call answers so here, and nothing is requested. */
const signedOut = async () => ({ ok: false as const, code: 'SIGNED_OUT', error: 'signed out' });
const NO_REST = { get: signedOut, post: signedOut, delete: signedOut, send: signedOut };
const NO_SOCKET: AckSocket = { on: () => undefined, off: () => undefined, emit: () => undefined, emitWithAck: () => Promise.reject(new Error('signed out')) };
const NO_REMOTE: RemoteLike = {
  playUri: () => Promise.reject(new Error('signed out')), pause: async () => undefined, resume: async () => undefined,
  onPlayerStateChanged: () => () => undefined,
};

/**
 * MB-441: the v3 app before a sign-in: the phone's side alone (the encrypted store, the settings, the device layer). No
 * socket is opened, no request is made and Spotify is not touched; the account ports are the mount's (accountServices).
 */
export function signedOutServices(opts: ProductionOptions = {}): AppServices {
  const secure: SecureSource = opts.secure ?? (() => null);
  const services = composeServices({
    socket: NO_SOCKET, rest: NO_REST, remote: NO_REMOTE, deviceId: () => '',
    device: createDeviceServices(bindDeviceDeps({ rest: NO_REST, backendUrl: BACKEND_URL, secure })),
  });
  return { ...services, ...phoneSide(secure), signedOut: true };
}
