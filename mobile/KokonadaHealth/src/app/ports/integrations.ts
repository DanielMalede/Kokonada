// The integrations port (B3 P6 charter §1 SHARED BASE: "it includes HeartRateDevicePort and the Health
// Connect read switch", §3, §4; P9 §3 "Connections"; PR-SEAMS). integrationsAdapter.ts implements it; P6 and
// P9's Connections summary read it, never `biometricProvider`. Types only.
//   · Health Connect: not installed and "needs update" are distinct; partial is a strict subset of the
//     requested set (CMP-071); an empty answer cannot tell denied, dismissed and throttled apart (RA-107).
//     Its permission ask runs only after ConsentPort settles `proceed` (QA-099), never at boot (H2-8).
//   · The strap is local only: the `koko.liveHr.<uid>.device` key and the last on-phone reading (r3,
//     AG4-B3-13 A, build note 11). Its label is sanitised (RA-111) and it is never labelled Garmin.
//   · Garmin comes from C-P6-1's `garmin:{linked}` only.
//   · An error is a per-lane outcome code mapped to a key by the page; the raw code is never shown (CMP-133).

import type { OnChange, Unsubscribe, WriteResult } from './common.ts';

export type HcAvailability = 'unsupported' | 'notInstalled' | 'needsUpdate' | 'available';

/** Granted against the requested set. `none` covers denied, dismissed and throttled alike (RA-107). */
export type HcGrant = 'all' | 'partial' | 'none';

export interface HealthConnectLane {
  availability(): Promise<HcAvailability>;
  granted(): Promise<HcGrant>;
  /** Asks for the missing manifest types only. Called only after ConsentPort settled `proceed`. */
  request(): Promise<HcGrant>;
  /** (C-P6-4) The Health Connect read switch; while it is off, healthReadAllowed is false for Health Connect reads. */
  readSwitch(): boolean;
  setReadSwitch(on: boolean): Promise<WriteResult>;
  /** Health Connect's own app-permissions screen. False when it could not open. */
  openSettings(): Promise<boolean>;
}

/** (C-P6-2) The strap's state on this phone. */
export type StrapState = 'none' | 'pairing' | 'connecting' | 'receiving' | 'lost' | 'refused';

export interface HeartRateDeviceView {
  readonly state: StrapState;
  /** The chosen device's sanitised label: control and bidi characters stripped, at most 32 characters. */
  readonly label: string | null;
  /** Monotonic ms of the last on-phone reading, or null. */
  readonly lastSignalAt: number | null;
}

export interface HeartRateDevicePort {
  view(): HeartRateDeviceView;
  subscribe(onChange: OnChange): Unsubscribe;
  /** The companion chooser (C-P6-3). Called only after ConsentPort settled `proceed`. */
  choose(): Promise<{ readonly kind: 'chosen' | 'cancelled' } | { readonly kind: 'failed'; readonly code: string }>;
  forget(): Promise<WriteResult>;
}

export interface IntegrationsStatus {
  readonly garmin: { readonly linked: boolean };
  readonly spotifyConnected: boolean;
  /** Status only (DEC-043, DEC-122). */
  readonly youtubeConnected: boolean;
}

/** A lane action's answer; `code` is the lane's outcome code, which the page maps to a key. */
export type LaneResult = { readonly ok: true } | { readonly ok: false; readonly code: string };

export interface IntegrationsPort {
  status(): Promise<IntegrationsStatus>;
  readonly healthConnect: HealthConnectLane;
  readonly heartRateDevice: HeartRateDevicePort;
  /** The browser connect (`GET /garmin/connect` with a connect token); a link only triggers a re-pull (RA-106). */
  connectGarmin(): Promise<LaneResult>;
  disconnectGarmin(): Promise<LaneResult>;
  /** An existing Spotify link shows status and Disconnect only (OD-18, item 34). */
  disconnectSpotify(): Promise<LaneResult>;
}
