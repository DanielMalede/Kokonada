// The integrations adapter (B3 P6 charter §1 "Ports and adapters", §3; PR-SEAMS): IntegrationsPort over the real v1
// clients, for P6 and P9's Connections summary. createIntegrationsAdapter takes its effects as deps (tested over
// stateful fakes); createProdIntegrationsAdapter binds them to the production modules. It never imports src/pages.
//
//   · status: GET /api/integrations/status. Garmin's linked comes only from C-P6-1's `lanes.garmin.linked` (not on
//     main yet: it reads false, and P6 shows no Garmin block in this build); never from biometricProvider.
//   · Health Connect: the SDK status (2 = needs an update, distinct from not installed), the grant table against the
//     requested set (partial = a strict subset, CMP-071), the sheet only when the page asks after ConsentPort's
//     `proceed`, and the read switch `koko.prefs.<uid>.hcRead` (C-P6-4), which the health-read gate reads.
//   · The strap is local only: the chosen device under `koko.liveHr.<uid>.device` and the last on-phone reading.
//     TEST BUILD INTERIM: there is no companion chooser yet (C-P6-3, native, lane LA), so choose() asks the Nearby
//     devices permission (after P6's disclosure) and takes the first 0x180D advertiser a bounded scan finds: P6-B
//     option C, accepted by compliance only as an owner-only interim. Streaming stays v1's lane (C-P6-2 not landed).
//   · Spotify: status and Disconnect (server-first, profileController); Connect only through `extras.spotifyConnect`,
//     which P6 offers behind its test-build switch. The connect token rides only the browser URL (the pinned design);
//     it is never logged or stored.
//   · Garmin: off in this build (CA-B3W2-04: no official tile), so connect answers garmin_unconfigured.

import type { WriteResult } from '../ports/common.ts';
import type { HcAvailability, HcGrant, HeartRateDeviceView, IntegrationsPort, IntegrationsStatus, LaneResult } from '../ports/integrations.ts';

export const strapDeviceKey = (uid: string): string => `koko.liveHr.${uid}.device`;
export const hcReadSwitchKey = (uid: string): string => `koko.prefs.${uid}.hcRead`;

/** A first status read, a ct mint or a disconnect that never answers fails at this bound (P5 §0.7, RA-96: ≤ 30 s). */
export const ADAPTER_CALL_BOUND_MS = 15_000;
/** After a choice, how long the strap reads as connecting before "lost" (no first reading). */
export const STRAP_CONNECT_WINDOW_MS = 20_000;

export type ScanResult =
  | { readonly kind: 'found'; readonly id: string; readonly name: string | null }
  | { readonly kind: 'none' | 'btOff' | 'btUnsupported' };

type ApiAnswer<T> = { ok: true; data: T } | { ok: false };

interface StatusDto {
  readonly spotifyConnected?: boolean;
  readonly youtubeConnected?: boolean;
  readonly lanes?: { readonly garmin?: { readonly linked?: boolean } };
}

export interface IntegrationsAdapterDeps {
  apiGet<T>(path: string): Promise<ApiAnswer<T>>;
  spotifyConnectToken(): Promise<string | null>;
  disconnectSpotify(): Promise<{ ok: boolean }>;
  openUrl(url: string): Promise<void>;
  /** This app's page in the OS settings (Linking.openSettings). */
  openOsSettings(): void;
  backendUrl: string;
  os: string;
  hc: {
    /** react-native-health-connect's getSdkStatus: 3 available, 2 provider update required, 1 unavailable. */
    sdkStatus(): Promise<number>;
    granted(): Promise<ReadonlyArray<{ accessType?: string; recordType?: string }>>;
    request(): Promise<ReadonlyArray<{ accessType?: string; recordType?: string }>>;
    openSettings(): void;
    openStore(): void;
  };
  /** The manifest set the sheet asks for (permissions.ts HEALTH_PERMISSIONS' record types). */
  requestedRecordTypes: readonly string[];
  /** A real grant through the consent wall: the wearable link on this phone, the lane armed, the history sync. */
  afterHcGrant(): void;
  kv: { getString(key: string): string | null | undefined; set(key: string, value: string): void; delete(key: string): void } | null;
  uid(): string | null;
  notifyReadGate(): void;
  /** The radio; null while no pairing path is bound (no companion chooser yet, C-P6-3): the strap is then unavailable. */
  ble: {
    /** The Nearby devices permission (API 31+), or location on 26-30; asked only right after P6's disclosure. */
    requestPermission(): Promise<boolean>;
    scanFirst(timeoutMs: number): Promise<ScanResult>;
  } | null;
  afterStrapChosen(): void;
  afterStrapForgotten(): Promise<void>;
  /** The last on-phone heart-rate reading, monotonic ms (warmStore.liveHrAt). */
  liveHrAt(): number | null;
  subscribeLiveHr(onChange: () => void): () => void;
  /** The monotonic clock liveHrAt is on. */
  now(): number;
  /** DEC-087's freshness limit (LIVE_HR_MAX_AGE_MS). */
  maxAgeMs: number;
}

/** What P6 needs beyond IntegrationsPort in this test build (structurally P6's ConnectExtras). */
export interface IntegrationsExtras {
  /** TEST BUILD: the Spotify browser connect (mint a ct, open the backend's connect URL, return to the app). */
  spotifyConnect(): Promise<LaneResult>;
  /** Health Connect's Play listing (install or update). */
  openHealthConnectStore(): void;
  /** The OS settings (Bluetooth off, permission blocked). */
  openSettings(): void;
  /** The session epoch: it moves when the signed-in account changes (RA-94). */
  epoch(): number;
  /** A pairing path is bound: false while there is no companion chooser (C-P6-3). */
  readonly strapAvailable: boolean;
}

export interface IntegrationsBinding {
  readonly port: IntegrationsPort;
  readonly extras: IntegrationsExtras;
}

function bounded<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('bound')), ms);
    work.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

interface StoredDevice {
  readonly id: string;
  readonly name: string | null;
}

// RA-111, the same rule as P6's deviceName.ts (kept here so the adapter never imports a page): control, format and bidi
// characters stripped, whitespace collapsed, at most 32 code points.
const STRIP = new RegExp(
  '[\\u0000-\\u001F\\u007F-\\u009F\\u00AD\\u061C\\u180E\\u200B-\\u200F\\u2028-\\u202E\\u2060-\\u206F\\uFEFF\\uFFF9-\\uFFFB]',
  'g',
);
function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(STRIP, '').replace(/\s+/g, ' ').trim();
  return cleaned === '' ? null : Array.from(cleaned).slice(0, 32).join('').trim();
}

export function createIntegrationsAdapter(d: IntegrationsAdapterDeps): IntegrationsBinding {
  const read = (key: string): string | null => {
    try {
      return d.kv?.getString(key) ?? null;
    } catch {
      return null;
    }
  };

  const grantOf = (granted: ReadonlyArray<{ accessType?: string; recordType?: string }>): HcGrant => {
    const have = new Set(granted.filter((p) => p.accessType === 'read').map((p) => p.recordType));
    const count = d.requestedRecordTypes.filter((t) => have.has(t)).length;
    if (count === 0) return 'none';
    return count === d.requestedRecordTypes.length ? 'all' : 'partial';
  };

  // ---- the strap ----------------------------------------------------------------------------------------------------
  const chosenAt = new Map<string, number>();
  const device = (uid: string): StoredDevice | null => {
    const raw = read(strapDeviceKey(uid));
    if (raw === null) return null;
    try {
      const v = JSON.parse(raw) as { id?: unknown; name?: unknown };
      return typeof v.id === 'string' ? { id: v.id, name: cleanName(v.name) } : null;
    } catch {
      return null;
    }
  };
  const NONE: HeartRateDeviceView = { state: 'none', label: null, lastSignalAt: null };
  let lastView: HeartRateDeviceView = NONE;
  const computeView = (): HeartRateDeviceView => {
    const uid = d.uid();
    const dev = uid ? device(uid) : null;
    if (!uid || !dev) return NONE;
    const at = d.liveHrAt();
    const now = d.now();
    let state: HeartRateDeviceView['state'];
    if (at !== null && now - at <= d.maxAgeMs && now >= at) state = 'receiving';
    else {
      const since = chosenAt.get(uid);
      state = since !== undefined && now - since <= STRAP_CONNECT_WINDOW_MS ? 'connecting' : 'lost';
    }
    return { state, label: dev.name, lastSignalAt: at };
  };
  // A stable snapshot for useSyncExternalStore: the same object while nothing it shows changed.
  const view = (): HeartRateDeviceView => {
    const next = computeView();
    if (next.state !== lastView.state || next.label !== lastView.label || next.lastSignalAt !== lastView.lastSignalAt) lastView = next;
    return lastView;
  };
  const strapListeners = new Set<() => void>();
  const notifyStrap = () => strapListeners.forEach((l) => { try { l(); } catch { /* one listener never stops the rest */ } });

  // ---- the epoch ----------------------------------------------------------------------------------------------------
  let epochUid: string | null | undefined;
  let epochCount = 0;
  const epoch = (): number => {
    const uid = d.uid();
    if (epochUid === undefined) epochUid = uid;
    else if (uid !== epochUid) {
      epochUid = uid;
      epochCount += 1;
    }
    return epochCount;
  };
  epoch();

  const port: IntegrationsPort = {
    async status(): Promise<IntegrationsStatus> {
      const res = await bounded(d.apiGet<StatusDto>('/api/integrations/status'), ADAPTER_CALL_BOUND_MS);
      if (!res.ok) throw new Error('status unavailable');
      return {
        garmin: { linked: res.data?.lanes?.garmin?.linked === true },
        spotifyConnected: res.data?.spotifyConnected === true,
        youtubeConnected: res.data?.youtubeConnected === true,
      };
    },
    healthConnect: {
      async availability(): Promise<HcAvailability> {
        if (d.os !== 'android') return 'unsupported';
        const s = await d.hc.sdkStatus();
        if (s === 3) return 'available';
        if (s === 2) return 'needsUpdate';
        return 'notInstalled';
      },
      async granted() {
        return grantOf(await d.hc.granted());
      },
      async request() {
        const grant = grantOf(await d.hc.request());
        if (grant !== 'none') {
          try { d.afterHcGrant(); } catch { /* the lane never breaks the connect flow */ }
        }
        return grant;
      },
      readSwitch() {
        const uid = d.uid();
        if (!uid) return false;
        return read(hcReadSwitchKey(uid)) !== '0';
      },
      async setReadSwitch(on: boolean): Promise<WriteResult> {
        const uid = d.uid();
        if (!uid || !d.kv) return { ok: false };
        try {
          d.kv.set(hcReadSwitchKey(uid), on ? '1' : '0');
        } catch {
          return { ok: false };
        }
        d.notifyReadGate();
        return { ok: true };
      },
      async openSettings() {
        try {
          d.hc.openSettings();
          return true;
        } catch {
          return false;
        }
      },
    },
    heartRateDevice: {
      view,
      subscribe(onChange) {
        strapListeners.add(onChange);
        const off = d.subscribeLiveHr(onChange);
        // Freshness ends without an event: tick while someone watches, so "receiving" turns "lost" on time.
        const tick = setInterval(onChange, 5_000);
        return () => {
          strapListeners.delete(onChange);
          off();
          clearInterval(tick);
        };
      },
      async choose() {
        const uid = d.uid();
        const radio = d.ble;
        if (radio === null) return { kind: 'failed', code: 'unavailable' };
        if (!uid || !d.kv) return { kind: 'failed', code: 'noneFound' };
        let allowed = false;
        try { allowed = await radio.requestPermission(); } catch { allowed = false; }
        if (!allowed) return { kind: 'failed', code: 'permissionDenied' };
        let found: ScanResult;
        try { found = await radio.scanFirst(10_000); } catch { found = { kind: 'none' }; }
        if (found.kind !== 'found') return { kind: 'failed', code: found.kind === 'none' ? 'noneFound' : found.kind };
        try {
          d.kv.set(strapDeviceKey(uid), JSON.stringify({ id: found.id, name: cleanName(found.name) }));
        } catch {
          return { kind: 'failed', code: 'noneFound' };
        }
        chosenAt.set(uid, d.now());
        try { d.afterStrapChosen(); } catch { /* the lane never breaks the pairing */ }
        notifyStrap();
        return { kind: 'chosen' };
      },
      async forget(): Promise<WriteResult> {
        const uid = d.uid();
        if (!uid || !d.kv) return { ok: false };
        try {
          d.kv.delete(strapDeviceKey(uid));
        } catch {
          return { ok: false };
        }
        chosenAt.delete(uid);
        try { await d.afterStrapForgotten(); } catch { /* forgotten here anyway */ }
        notifyStrap();
        return { ok: true };
      },
    },
    async connectGarmin() {
      return { ok: false, code: 'garmin_unconfigured' };
    },
    async disconnectGarmin() {
      return { ok: false, code: 'garmin_unconfigured' };
    },
    async disconnectSpotify() {
      try {
        const res = await bounded(d.disconnectSpotify(), ADAPTER_CALL_BOUND_MS);
        return res.ok ? { ok: true } : { ok: false, code: 'spotify_disconnect' };
      } catch {
        return { ok: false, code: 'spotify_disconnect' };
      }
    },
  };

  const extras: IntegrationsExtras = {
    async spotifyConnect() {
      let ct: string | null = null;
      try { ct = await bounded(d.spotifyConnectToken(), ADAPTER_CALL_BOUND_MS); } catch { ct = null; }
      if (!ct) return { ok: false, code: 'spotify_ct' };
      try {
        await d.openUrl(`${d.backendUrl}/api/integrations/spotify/connect?ct=${encodeURIComponent(ct)}&returnTo=app`);
        return { ok: true };
      } catch {
        return { ok: false, code: 'spotify_browser' };
      }
    },
    openHealthConnectStore: () => { try { d.hc.openStore(); } catch { /* nothing to open */ } },
    openSettings: () => { try { d.openOsSettings(); } catch { /* nothing to open */ } },
    epoch,
    strapAvailable: d.ble !== null,
  };

  return { port, extras };
}
