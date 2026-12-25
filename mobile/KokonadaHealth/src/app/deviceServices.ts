// The production device layer behind the v3 store's DeviceServices port. Everything here is built from pieces that
// exist in the JS build: the integrations routes (status, connect token, disconnect), the browser and deep-link
// return of the Spotify approval, Android's own notification prompt, the Bluetooth strap facade (src/native) and a
// key-value store for the on-phone settings. What the JS build cannot do yet is answered honestly, never
// pretended: Health Connect asks for and counts only the heart-rate and resting-heart-rate reads (DEC-212; MB-480
// binds it to the library), and is "unsupported" where there is no binding; the strap is "unsupported" until the
// native strap module answers. No heart-rate value passes through this file.
import { parseSpotifyConnectReturn } from '../experience/profile/spotifyConnectReturn';
import { hcReadKey, notifyHealthReadGateChanged } from '../health/healthReadGate';
import {
  defaultPrefs, SPOTIFY_HOME, type DeviceServices, type HcAvailability, type HcGrant, type Prefs, type ReminderTime, type SpotifyConnectResult,
} from '../state/v3/deviceServices';

type Res<T> = { ok: true; data: T } | { ok: false; error: string; code?: string; status?: number; retryAfterSec?: number; malformed?: true };

export type DeviceDeps = {
  rest: {
    get<T>(path: string): Promise<Res<T>>;
    post<T>(path: string, body?: unknown): Promise<Res<T>>;
    delete<T>(path: string): Promise<Res<T>>;
  };
  backendUrl: string;
  /** The browser / app launcher and the deep links that come back into the app. */
  links: { open(url: string): Promise<void>; onUrl(cb: (url: string) => void): () => void };
  /** The phone's own key-value store, encrypted (not for health data: only these settings and one date; SEC-378-5). */
  kv: { get(key: string): string | undefined; set(key: string, value: string): void; remove(key: string): void };
  strap: {
    supported(): boolean;
    associate(): Promise<{ name: string } | { cancelled: true }>;
    current(): Promise<{ name: string } | null>;
    /** True only when every pairing ended (RA-B17). */
    forget(): Promise<boolean>;
    /** The Bluetooth permissions are granted (checked, never asked for here). Absent: not known. */
    nearby?(): Promise<boolean>;
  };
  notifications: { check(): Promise<boolean>; request(): Promise<boolean>; openSettings(): Promise<void> };
  /** The reminder's notification channel was turned off in the phone settings (native.md N-01); absent: not known, so on. */
  reminderChannelOff?: () => Promise<boolean>;
  location: { has(): Promise<boolean>; request(): Promise<boolean> };
  androidApi(): number;
  now(): number;
  connectTimeoutMs?: number;
  /**
   * MB-480: Health Connect (react-native-health-connect, Android only; absent elsewhere). The record types are the
   * ones granted for reading; the request is handed the exact list, never more.
   */
  healthConnect?: {
    sdkStatus(): Promise<number>;
    granted(): Promise<string[]>;
    request(recordTypes: readonly string[]): Promise<string[]>;
    openSettings(): Promise<void>;
    openStore(): Promise<void>;
    /** SEC-378-13: takes back every permission the app holds (revokeAllPermissions). */
    revokeAll(): Promise<void>;
  };
  /** MB-479: whether the Spotify app is on the phone (App Remote's isSpotifyInstalled). Absent: not known. */
  spotifyInstalled?(): Promise<boolean>;
  /** RA-18: the app came back to the foreground (AppState 'active'); returns the unsubscribe. */
  onActive?(cb: () => void): () => void;
  /** SEC-378-17: the account these services belong to (its Health Connect read switch is the one a disconnect turns off). */
  account?(): string | null;
  /**
   * SP-8: the account GET /me named (getCurrentUserId). An old v1 session pair carries no uid, so `account` answers
   * null for it; the switch is then written under this identity, which is the one the health-read gate reads.
   */
  me?(): string | null;
};

const PREFS_KEY = 'pebble.prefs.v1';
const DISCONNECTED_KEY = 'pebble.spotify.disconnectedAt';
/** H-67: the server refuses an older press than this. */
const AGO_MAX_MS = 30 * 24 * 3_600_000;
const RECENT_MS = 5 * 24 * 3_600_000;
const STORE_PAGE = 'https://play.google.com/store/apps/details?id=com.spotify.music';
const TIMES: ReminderTime[] = ['morning', 'midday', 'evening'];
/** DEC-212: the only Health Connect reads the app asks for (T4: adding one is a new collection). */
export const HC_READS: readonly string[] = ['HeartRate', 'RestingHeartRate'];
/**
 * getSdkStatus: 3 SDK_AVAILABLE, 2 an update of the provider is needed, 1 SDK_UNAVAILABLE. C2: from Android 14 Health
 * Connect is part of the system, so 1 there (and below Android 9, where it never runs) means unsupported; 1 between
 * them means its app is not installed. A status it does not know is `unknown`.
 */
const HC_MIN_API = 28;
const HC_SYSTEM_API = 34;
const hcAvailability = (status: number, api: number): HcAvailability => {
  if (status === 3) return 'available';
  if (status === 2) return 'needsUpdate';
  if (status === 1) return api >= HC_SYSTEM_API || api < HC_MIN_API ? 'unsupported' : 'notInstalled';
  return 'unknown';
};
const grantOf = (types: readonly string[]): HcGrant => {
  const n = HC_READS.filter((t) => types.includes(t)).length;
  return n === HC_READS.length ? 'all' : n > 0 ? 'partial' : 'none';
};
/** SEC-378-4: the only URIs open() hands to the phone; a server-supplied value is never opened as it comes. */
const SPOTIFY_ITEM = /^spotify:(track|album|playlist):([A-Za-z0-9]+)$/;

function readPrefs(raw: string | undefined): Prefs {
  const base = defaultPrefs();
  if (!raw) return base;
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    const bool = (k: keyof Prefs, d: boolean) => (typeof p[k] === 'boolean' ? (p[k] as boolean) : d);
    return {
      bgOffers: bool('bgOffers', base.bgOffers),
      keepOrder: bool('keepOrder', base.keepOrder),
      reminder: bool('reminder', base.reminder),
      reminderTime: TIMES.includes(p.reminderTime as ReminderTime) ? (p.reminderTime as ReminderTime) : base.reminderTime,
      notifyRequestDone: bool('notifyRequestDone', base.notifyRequestDone),
      notifySetReady: bool('notifySetReady', base.notifySetReady),
      liveField: bool('liveField', base.liveField),
    };
  } catch {
    return base;
  }
}

export function createDeviceServices(deps: DeviceDeps): DeviceServices {
  /** SEC-378-17: this account's Health Connect read switch (healthReadGate), written here and announced at once. */
  const hcReads = (on: boolean) => {
    const uid = deps.account?.() || deps.me?.() || null;
    if (!uid) return;
    deps.kv.set(hcReadKey(uid), on ? '1' : '0');
    notifyHealthReadGateChanged();
  };
  // RA-18: a Spotify login can take minutes; the wait ends on the way back, a cancel, or this long.
  const timeoutMs = deps.connectTimeoutMs ?? 5 * 60_000;
  let leave: (() => void) | null = null;

  const status = async () => {
    const r = await deps.rest.get<{ spotifyConnected?: boolean; spotifyRevoked?: boolean; spotifyEraseOwed?: boolean }>('/api/integrations/status');
    if (!r.ok) throw Object.assign(new Error('status unavailable'), { status: r.status, retryAfterSec: r.retryAfterSec });
    const connected = r.data.spotifyConnected === true;
    const at = Number(deps.kv.get(DISCONNECTED_KEY));
    // BE-864 (MB-809): Spotify refused the grant (the server says so, H-63 spotifyRevoked), marked or already erased: the
    // prototype's spRevoked, never "expired". Anything but a literal true is not a revocation.
    const revoked = r.data.spotifyRevoked === true;
    // MB-811: a disconnect here ends a revocation, so one remembered while revoked was before that link: the server's word alone counts.
    const recent = !connected && !revoked && Number.isFinite(at) && at > 0 && deps.now() - at < RECENT_MS;
    return { status: revoked ? ('revoked' as const) : connected ? ('connected' as const) : ('not_connected' as const), recentlyDisconnected: recent || r.data.spotifyEraseOwed === true };
  };

  return {
    systemDialogs: 'native',
    spotify: {
      status,
      connect() {
        leave?.();
        return new Promise<SpotifyConnectResult>((resolve) => {
          let done = false;
          let unsub: () => void = () => undefined;
          let unActive: () => void = () => undefined;
          let timer: ReturnType<typeof setTimeout> | undefined;
          const finish = (r: SpotifyConnectResult) => {
            if (done) return;
            done = true;
            unsub();
            unActive();
            if (timer) clearTimeout(timer);
            if (leave === quit) leave = null;
            resolve(r);
          };
          const quit = () => finish('no_answer');
          leave = quit;
          unsub = deps.links.onUrl((url) => {
            const back = parseSpotifyConnectReturn(url);
            if (back.kind === 'none') return;
            if (back.kind === 'cancelled') { finish('denied'); return; }
            if (back.kind === 'failed') { finish(back.reason === 'not_listed' ? 'not_listed' : 'error'); return; }
            // Only the server knows whether the link was made.
            status().then((s) => finish(s.status === 'connected' ? 'connected' : 'error'), () => finish('error'));
          });
          timer = setTimeout(() => finish('no_answer'), timeoutMs);
          // RA-18: the way back may never arrive (a browser that drops it): back in the app, ask the server.
          unActive = deps.onActive?.(() => { status().then((s) => { if (s.status === 'connected') finish('connected'); }, () => undefined); }) ?? unActive;
          (async () => {
            const t = await deps.rest.post<{ connectToken?: string }>('/api/integrations/connect-token');
            const token = t.ok ? t.data.connectToken : undefined;
            if (!token) { finish('error'); return; }
            if (done) return;
            await deps.links.open(`${deps.backendUrl}/api/integrations/spotify/connect?ct=${encodeURIComponent(token)}&returnTo=app`);
          })().catch(() => finish('error'));
        });
      },
      cancel() { leave?.(); },
      // BE-865, BE-888: how long ago an owed disconnect was pressed, never the phone's own time (its clock may be wrong, MB-823); the
      // server keeps a link made after the press.
      async disconnect(agoMs?: number) {
        const when = typeof agoMs === 'number' && Number.isFinite(agoMs) && agoMs >= 0 ? `?agoMs=${Math.min(Math.round(agoMs), AGO_MAX_MS)}` : '';
        const r = await deps.rest.delete<{ message?: string; superseded?: boolean }>(`/api/integrations/spotify/disconnect${when}`);
        // MB-807: nothing answered, so the server may still hold the link: the store keeps the request and sends it again.
        if (!r.ok) return r.status === undefined && !r.malformed ? 'queued' : 'failed';
        if (r.data?.superseded === true) return 'superseded'; // a newer link stands: the request is complete, nothing was disconnected
        deps.kv.set(DISCONNECTED_KEY, String(deps.now()));
        return 'done';
      },
      async open(uri) {
        // RA-8 / MB-437: with no item, Spotify's Play listing (never the bare scheme HX-4 M1 retired), and MB-479: only
        // when Spotify is not on the phone; an installed Spotify is woken through App Remote by the caller instead.
        if (uri === undefined) {
          // RA-34: a check that throws tells nothing: no jump to the Play listing on a guess.
          if (deps.spotifyInstalled && (await deps.spotifyInstalled().catch(() => true))) return;
          try { await deps.links.open(STORE_PAGE); } catch { /* nothing can open it */ }
          return;
        }
        if (uri === SPOTIFY_HOME) {
          // UI-1036: the door at the end of a list. Missing Spotify is the Play listing; installed, or a check that cannot tell, a link (a web
          // address opens in Spotify's app when it is there and in the browser when it is not, so a guess costs nothing).
          const missing = deps.spotifyInstalled ? (await deps.spotifyInstalled().then((v) => !v, () => false)) : false;
          try { await deps.links.open(missing ? STORE_PAGE : SPOTIFY_HOME); } catch { /* nothing can open it */ }
          return;
        }
        const m = SPOTIFY_ITEM.exec(uri);
        if (!m) return; // not a Spotify item: nothing is opened (SEC-378-4)
        try {
          await deps.links.open(m[0]);
        } catch {
          try { await deps.links.open(`https://open.spotify.com/${m[1]}/${m[2]}`); } catch { /* nothing can open it */ }
        }
      },
      async installed() {
        if (!deps.spotifyInstalled) return null;
        try { return await deps.spotifyInstalled(); } catch { return null; }
      },
    },
    healthConnect: {
      availability: async () => {
        if (!deps.healthConnect) return 'unsupported';
        try { return hcAvailability(await deps.healthConnect.sdkStatus(), deps.androidApi()); } catch { return 'unknown'; }
      },
      granted: async () => {
        if (!deps.healthConnect) return 'none';
        // RA-A14: reads this account turned off are not a connection, whatever Android still grants: a revoke that failed
        // leaves the grant, and one that succeeded is applied only after an app restart (SEC-378-17).
        const uid = deps.account?.() || deps.me?.() || null;
        if (uid && (deps.kv.get(hcReadKey(uid)) ?? '1') !== '1') return 'none';
        try { return grantOf(await deps.healthConnect.granted()); } catch { return 'none'; }
      },
      request: async () => {
        if (!deps.healthConnect) return 'none';
        let g: HcGrant;
        try { g = grantOf(await deps.healthConnect.request(HC_READS)); } catch { return 'error'; } // C3: not a refusal
        if (g !== 'none') hcReads(true); // SEC-378-17: only a new grant turns the reads on again
        return g;
      },
      openSettings: async () => {
        const hc = deps.healthConnect;
        if (!hc) return false;
        try {
          // Missing or too old: its store page; there are no settings to open yet.
          if ((await hc.sdkStatus()) === 3) await hc.openSettings(); else await hc.openStore();
          return true;
        } catch { return false; }
      },
      // SEC-378-13: the dialog promises Health Connect is asked to close the permissions: it is, and only a revoke that
      // succeeded is "done".
      // SEC-378-17: Health Connect applies the revoke only after an app restart, so this account's read switch is
      // turned off first (and the readers told): no read starts from here on, whether the revoke succeeds or not.
      disconnect: async () => {
        if (!deps.healthConnect) return false;
        hcReads(false);
        try { await deps.healthConnect.revokeAll(); return true; } catch { return false; }
      },
    },
    strap: {
      current: async () => (deps.strap.supported() ? deps.strap.current() : null),
      needsLocation: async () => {
        const api = deps.androidApi();
        return api >= 26 && api <= 30 && !(await deps.location.has());
      },
      requestLocation: () => deps.location.request(),
      associate: async () => {
        if (!deps.strap.supported()) return 'unsupported';
        const r = await deps.strap.associate();
        return 'name' in r ? { name: r.name } : 'cancelled';
      },
      forget: () => deps.strap.forget(),
      blocked: async () => !!deps.strap.nearby && deps.strap.supported() && (await deps.strap.current()) !== null && !(await deps.strap.nearby()),
    },
    notifications: {
      state: async () => ({ enabled: await deps.notifications.check(), channelBlocked: (await deps.reminderChannelOff?.()) === true }),
      request: () => deps.notifications.request(),
      openSettings: () => deps.notifications.openSettings(),
    },
    prefs: {
      load: async () => readPrefs(deps.kv.get(PREFS_KEY)),
      save: async (p) => { deps.kv.set(PREFS_KEY, JSON.stringify(p)); },
    },
    async clearLocal() {
      deps.kv.remove(PREFS_KEY);
      deps.kv.remove(DISCONNECTED_KEY);
    },
  };
}
