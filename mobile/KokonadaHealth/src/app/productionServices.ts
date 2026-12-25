// The production v3 services: the session's token opens the v3 socket (wire 3), HTTP goes through the app's REST
// client (PUT and headed calls through its send()), the player is Spotify App Remote, and consent is granted
// through the existing flow (src/health/consentApi.ts, owner (c)), whose answer carries the v3 grantId (H-23).
// The mount site passes that flow in as () => grantConsent(grantProvenance()) (MB-062): this file never imports it.
import { AppState, I18nManager } from 'react-native';
import { authSession } from '../auth/session';
import { apiClient } from '../net/apiClient';
import { createV3Socket } from '../net/socketFactory';
import { recoverV3Auth } from '../net/v3SocketAuth';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { spotifyRemoteAdapter } from '../experience/player/spotifyRemoteAdapter';
import type { RemoteLike } from './spotifyPlayer';
import { BACKEND_URL } from '../health/config';
import { createDeviceServices } from './deviceServices';
import { bindDeviceDeps, type SecureSource } from './productionDevice';
import { composeServices } from './services';
import type { AckSocket } from '../net/setClient';
import type { AppServices, LocalStore } from '../state/v3/appStore';
import { Secure } from '../native';
import { subscribe as onConnectivity } from '../native/connectivity';
import { warmStore } from '../state/store';
import { monotonicNow } from '../state/warm/warmStore';
import { freshLiveHr } from '../health/liveHrLimits';
import { versionPort } from './versionPort';
import { installationId } from '../native/installation';
import { startProductionHrSend } from './hrSendProduction';
import { getCurrentUserId } from '../auth/currentUser';

export type GrantFlow = () => Promise<{ ok: boolean; data?: unknown }>;
export type ProductionOptions = {
  /** The encrypted store the boot opened (src/prodBootstrap.ts bootSecureStore); none: memory only (SEC-378-5). */
  secure?: SecureSource;
};

/**
 * MB-478: App Remote as the v3 player drives it. The link is opened through the v1 adapter's connect (its import
 * configured the module with the app's identity): non-interactive, a missing Spotify sign-in is NEEDS_SIGN_IN and
 * no screen opens; interactive (a pressed button), Spotify's one-time sign-in runs.
 */
const v3Remote: RemoteLike = {
  playUri: (uri) => SpotifyRemote.playUri(uri),
  pause: () => SpotifyRemote.pause(),
  resume: () => SpotifyRemote.resume(),
  onPlayerStateChanged: (cb) => SpotifyRemote.onPlayerStateChanged(cb),
  connect: ({ interactive }) => spotifyRemoteAdapter.connect('', { interactive }),
  isConnected: () => SpotifyRemote.isConnected(),
  isInstalled: () => SpotifyRemote.isSpotifyInstalled(),
  getPlayerState: () => SpotifyRemote.getPlayerState(), // RA-27: the one read when no report of a start came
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
function phoneSide(secure: SecureSource): Pick<AppServices, 'local' | 'foreground' | 'connectivity' | 'hideRecents' | 'systemLang' | 'version'> {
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
    hideRecents: (on) => Secure.setRecentsHidden(on),
    systemLang: () => String(I18nManager.getConstants?.()?.localeIdentifier ?? ''),
  };
}

/**
 * SEC-378-1: the socket these services hand out stops at close(): it is disconnected once, and anything the old
 * store still tries afterwards (a set_start, a steer, an offer answer) is refused here, so nothing of the person who
 * signed out is sent on it and nothing reaches the next person's account through it.
 */
function closable(socket: AckSocket & { disconnect(): void }): { socket: AckSocket; close(): void } {
  let closed = false;
  return {
    socket: {
      on: (e, cb) => socket.on(e, cb),
      off: (e, cb) => socket.off(e, cb),
      emit: (e, p) => { if (!closed) socket.emit(e, p); },
      emitWithAck: (e, p, t) => (closed ? Promise.reject(new Error('closed')) : socket.emitWithAck(e, p, t)),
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
  const raw = createV3Socket(() => {
    if (mine()) return authSession.getAccessToken();
    void Promise.resolve().then(closeSocket);
    return null;
  });
  // MB-625: whether the socket is connected now, as socket.io reports it: the heart-rate sender drops a sample rather
  // than let socket.io buffer it for a reconnect.
  let connected = false;
  raw.on('connect', () => { connected = true; });
  raw.on('disconnect', () => { connected = false; });
  raw.on('connect_error', () => { connected = false; });
  // RA-30: a refused token (auth_expired, a refused handshake) is refreshed and the socket connects again, only
  // while the session is still this account's; close() ends it.
  const recovery = recoverV3Auth(raw, {
    refresh: () => (mine() ? authSession.refresh() : Promise.resolve(null)),
    hasSession: () => authSession.hasSession() && mine(),
    holdMs: () => authSession.refreshHold(), // RA-30 residue: a hold after a 429 is waited out, never hammered
  }, {
    onActive: (cb) => {
      const sub = AppState.addEventListener('change', (st) => { if (st === 'active') cb(); });
      return () => sub?.remove(); // the test preset's AppState mock returns no subscription
    },
  });
  raw.connect();
  const closed = closable(raw);
  const socket = closed.socket;
  let stopHr = () => {};
  const close = () => { stopHr(); recovery.stop(); closed.close(); };
  closeSocket = close;
  const secure: SecureSource = opts.secure ?? (() => null);
  const services = composeServices({
    socket,
    rest: apiClient,
    remote: v3Remote,
    deviceId: async () => (await installationId()) ?? '', // MB-413; the server stores none for ''
    // SEC-378-17: a Health Connect disconnect turns this account's read switch off.
    device: createDeviceServices({ ...bindDeviceDeps({ rest: apiClient, backendUrl: BACKEND_URL, secure }), account: () => uid, me: getCurrentUserId }),
    grant: grantFlow && (async () => {
      const r = await grantFlow();
      const id = r.ok ? (r.data as { grantId?: unknown } | undefined)?.grantId : null;
      return typeof id === 'string' && id ? id : null;
    }),
  });
  // MB-625: the heart-rate sender of this account's socket; close() stops it first (an account switch closes these).
  const hr = startProductionHrSend({ socket: { emit: (e, p) => socket.emit(e, p), connected: () => connected }, player: services.player, mine, foreground });
  stopHr = () => hr.stop();
  return {
    ...services, ...phoneSide(secure), close, liveHr, bodyScreen: hr.bodyScreen,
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
