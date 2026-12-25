// A stateful fake of the phone's device layer (DeviceServices): Spotify's link with its way back, Health Connect
// with its permission sheet and Android's deny-twice throttle, the strap chooser with the Android 8-11 location
// rule, the notification permission, and the on-phone settings. It keeps real state, so a screen that forgets a
// step fails here. Not a test file (under __fixtures__).
import type {
  Decision, DeviceServices, HcAvailability, HcGrant, Prefs, SpotifyConnectResult, SpotifyDisconnectResult, SpotifyStatus,
  StrapResult, SystemDialogs,
} from '../../deviceServices';
import { defaultPrefs } from '../../deviceServices';

export class FakeDevice implements DeviceServices {
  systemDialogs: SystemDialogs = 'illustrated';
  online = true;

  // Spotify
  /** `installed`: the Spotify app is on the phone (null: cannot tell). As the real layer: open() with no item goes to
   *  the Play listing only when Spotify is known not to be installed (MB-479, RA-34). */
  sp: { status: SpotifyStatus; recentlyDisconnected: boolean; next: SpotifyConnectResult; disconnectResult: SpotifyDisconnectResult; opened: string[]; installed: boolean | null } = {
    status: 'connected', recentlyDisconnected: false, next: 'connected', disconnectResult: 'done', opened: [], installed: false,
  };
  /** Spotify's status could not be read (the real layer throws). */
  statusFails = false;
  /** The status was refused for load, with the wait the server asked for (the real layer throws it). */
  statusWait: number | null = null;
  /** The calls about the link that left the phone, in their order. */
  spCalls: Array<'status' | 'connect' | 'disconnect'> = [];
  /** How long ago each disconnect said it was pressed (undefined: nothing said), when the account's link was made and what time it is,
   *  both by the server's clock (BE-888). */
  spDisconnectAgo: Array<number | undefined> = [];
  spLinkedAt: number | null = null;
  spServerNow: () => number = () => Date.now();
  /** What happens elsewhere while a disconnect is on its way. */
  onDisconnect: (() => void) | null = null;
  spConnects = 0;
  spCancelled = 0;
  /** A connect that never answers until `answerSpotify` is called. */
  holdSpotify = false;
  private heldAnswer: ((r: SpotifyConnectResult) => void) | null = null;

  // Health Connect
  /** `requestFails`: the request itself failed (C3: the library threw; Android showed nothing). */
  hc: { availability: HcAvailability; granted: HcGrant; grantOnAllow: HcGrant; denials: number; sheets: number; settingsOpened: number; disconnected: number; requestFails: boolean } = {
    availability: 'available', granted: 'none', grantOnAllow: 'all', denials: 0, sheets: 0, settingsOpened: 0, disconnected: 0, requestFails: false,
  };

  // The strap
  strapNow: { name: string } | null = null;
  strapDevice = 'HRM-Pro';
  /** Android refuses to end the association: the strap stays paired. */
  strapKept = false;
  androidApi = 34;
  locationOk = false;
  strapAsked = 0;
  /** A phone without the native strap layer: association answers 'unsupported'. */
  strapSupported = true;
  /** Android 12 and up: the "nearby devices" permission. */
  nearby = true;

  // Notifications
  ntf = { enabled: false, channelBlocked: false, asked: 0, settingsOpened: 0 };

  // Settings
  stored: Prefs = defaultPrefs();
  saves = 0;

  readonly spotify: DeviceServices['spotify'] = {
    status: async () => {
      this.spCalls.push('status');
      if (this.statusWait !== null) throw Object.assign(new Error('status unavailable'), { status: 429, retryAfterSec: this.statusWait });
      if (this.statusFails) throw new Error('status unavailable');
      return { status: this.sp.status, recentlyDisconnected: this.sp.recentlyDisconnected };
    },
    connect: async () => {
      this.spConnects += 1;
      this.spCalls.push('connect');
      if (!this.online) return 'offline';
      const r = this.holdSpotify ? await new Promise<SpotifyConnectResult>((res) => { this.heldAnswer = res; }) : this.sp.next;
      if (r === 'connected') { this.sp.status = 'connected'; this.sp.recentlyDisconnected = false; }
      return r;
    },
    cancel: () => { this.spCancelled += 1; },
    disconnect: async (agoMs) => {
      this.spCalls.push('disconnect');
      this.spDisconnectAgo.push(agoMs);
      this.onDisconnect?.();
      const kept = agoMs !== undefined && this.spLinkedAt !== null && this.spLinkedAt > this.spServerNow() - agoMs;
      const r = !this.online ? 'queued' : kept && this.sp.disconnectResult === 'done' ? 'superseded' : this.sp.disconnectResult;
      // 'queued' is no answer: the server still holds the link.
      if (r === 'done') { this.sp.status = 'not_connected'; this.sp.recentlyDisconnected = true; }
      return r;
    },
    // As the real layer: no item and Spotify installed opens nothing; the door's address (Spotify itself) is the Play listing only when
    // Spotify is known not to be there, else a link to open.spotify.com (L2 G1, UI-1036).
    open: async (uri) => {
      if (uri === undefined && this.sp.installed !== false) return;
      this.sp.opened.push(uri === 'https://open.spotify.com' && this.sp.installed === false ? 'app' : uri ?? 'app');
    },
    installed: async () => this.sp.installed,
  };

  /** The answer of a held connect. */
  answerSpotify(r: SpotifyConnectResult) { this.heldAnswer?.(r); this.heldAnswer = null; }

  readonly healthConnect: DeviceServices['healthConnect'] = {
    availability: async () => this.hc.availability,
    granted: async () => this.hc.granted,
    request: async (decision?: Decision) => {
      // Android shows the sheet at most twice; after two denials it answers at once with nothing (RA-107).
      if (this.hc.requestFails) return 'error';
      if (this.hc.denials >= 2) return 'none';
      this.hc.sheets += 1;
      const allow = this.systemDialogs === 'native' ? true : decision === 'allow';
      if (allow) this.hc.granted = this.hc.grantOnAllow;
      else this.hc.denials += 1;
      return this.hc.granted;
    },
    openSettings: async () => { this.hc.settingsOpened += 1; return true; },
    disconnect: async () => { this.hc.granted = 'none'; this.hc.disconnected += 1; return true; },
  };

  readonly strap: DeviceServices['strap'] = {
    current: async () => this.strapNow,
    needsLocation: async () => this.androidApi >= 26 && this.androidApi <= 30 && !this.locationOk,
    requestLocation: async () => { this.locationOk = true; return true; },
    associate: async (decision?: 'pick' | 'cancel'): Promise<StrapResult> => {
      this.strapAsked += 1;
      if (!this.strapSupported) return 'unsupported';
      if (this.systemDialogs === 'illustrated' && decision !== 'pick') return 'cancelled';
      this.strapNow = { name: this.strapDevice };
      return this.strapNow;
    },
    forget: async () => { if (this.strapKept) return false; this.strapNow = null; return true; },
    blocked: async () => this.strapNow !== null && !this.nearby,
  };

  readonly notifications: DeviceServices['notifications'] = {
    state: async () => ({ enabled: this.ntf.enabled, channelBlocked: this.ntf.channelBlocked }),
    request: async (decision?: Decision) => {
      this.ntf.asked += 1;
      const allow = this.systemDialogs === 'native' ? true : decision === 'allow';
      if (allow) this.ntf.enabled = true;
      return this.ntf.enabled;
    },
    openSettings: async () => { this.ntf.settingsOpened += 1; },
  };

  readonly prefs: DeviceServices['prefs'] = {
    load: async () => ({ ...this.stored }),
    save: async (p) => { this.stored = { ...p }; this.saves += 1; },
  };

  /** What the phone keeps for the account is forgotten: the settings and the Spotify disconnect time. */
  cleared = 0;
  async clearLocal() {
    this.cleared += 1;
    this.stored = defaultPrefs();
    this.sp.recentlyDisconnected = false;
  }
}
