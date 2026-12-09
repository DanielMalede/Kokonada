// P6's per-lane outcome map (B3 P6 spec §5, QA-143: every outcome has a designed state and a wired way forward). Pure:
// the facts each lane reports in, the row it draws out. A raw code never reaches the screen and no provider is blamed
// (CMP-133): a lane's codes map to keys here, and an unknown code reads as the lane's generic outcome.

import type { ConsentStatus } from '../../app/ports/consent.ts';
import type { HcAvailability, HcGrant, HeartRateDeviceView, IntegrationsStatus } from '../../app/ports/integrations.ts';
import type { StatusMarkKind } from '../../design/v2/components/StatusMark/StatusMark.tsx';
import type { P6NeutralKey, P6RegulatedKey } from './copy/keys.ts';

export type LaneAction =
  | 'start' | 'setUp' | 'pair' | 'connect' | 'disconnect' | 'review' | 'turnOn' | 'retry'
  | 'chooseData' | 'getHealthConnect' | 'updateHealthConnect' | 'openHealthConnect' | 'openSettings';

export type RowLine =
  | { readonly kind: 'text'; readonly key: P6NeutralKey }
  | { readonly kind: 'held'; readonly key: P6RegulatedKey }
  | { readonly kind: 'progress'; readonly key: 'connect.status.connecting' | 'connect.status.waitingGarmin' };

export interface LaneRow {
  /** The status line; null while the lane's first read is pending. */
  readonly status: RowLine | null;
  readonly mark: StatusMarkKind | null;
  readonly actions: readonly LaneAction[];
  /** The lane ends connected: in connect mode it resolves the gate after the hold. */
  readonly connected: boolean;
  /** A second line under the status (a held explanation, or the needs-reach line). */
  readonly note?: RowLine;
  /** The strap's sanitised device name (shown isolated). */
  readonly label?: string | null;
  /** Monotonic ms of the last signal (the strap) for `connect.status.lastSignal`. */
  readonly lastAt?: number | null;
  /** Health Connect: the read Toggle row shows. */
  readonly readToggle?: boolean;
  /** Health Connect: Manage access shows (any permission granted). */
  readonly manageAccess?: boolean;
}

const text = (key: P6NeutralKey): RowLine => ({ kind: 'text', key });
const held = (key: P6RegulatedKey): RowLine => ({ kind: 'held', key });
const CONNECTING: RowLine = { kind: 'progress', key: 'connect.status.connecting' };
const WITHDRAWING: LaneRow = { status: text('connect.health.withdrawing'), mark: 'notice', actions: [], connected: false };

// ---------------------------------------------------------------------------------------------------------------------
// Health Connect
// ---------------------------------------------------------------------------------------------------------------------

/** What an action on the Health Connect row came back with, beyond what the grant read says. */
export type HcOutcome = 'notGiven' | 'readFailed';

export interface HcFacts {
  /** null while the first read is pending. */
  readonly availability: HcAvailability | null;
  readonly grant: HcGrant | null;
  readonly readSwitch: boolean;
  readonly consent: ConsentStatus | null;
  readonly outcome: HcOutcome | null;
  /** Linked on this phone, and the grant is now empty: access was turned off in Health Connect. */
  readonly revoked: boolean;
  readonly busy: boolean;
}

export function hcRow(f: HcFacts): LaneRow {
  if (f.consent?.owed === true) return WITHDRAWING;
  if (f.busy) return { status: CONNECTING, mark: null, actions: [], connected: false };
  if (f.availability === null) return { status: null, mark: null, actions: [], connected: false };
  if (f.availability === 'unsupported') {
    return { status: text('connect.status.notYetAvailable'), mark: 'unavailable', actions: [], connected: false };
  }
  if (f.availability === 'notInstalled') {
    return { status: text('connect.hc.notInstalled'), mark: 'notice', actions: ['getHealthConnect'], connected: false };
  }
  if (f.availability === 'needsUpdate') {
    return { status: text('connect.hc.needsUpdate'), mark: 'notice', actions: ['updateHealthConnect'], connected: false };
  }
  const granted = f.grant === 'all' || f.grant === 'partial';
  if (f.outcome === 'readFailed') {
    return { status: text('connect.hc.readFailed'), mark: 'notice', actions: ['retry'], connected: false, manageAccess: granted };
  }
  if (granted && f.consent?.grant === 'stale') {
    return { status: held('connect.health.stale'), mark: 'notice', actions: ['review'], connected: false, manageAccess: true };
  }
  if (granted && f.consent?.grant === 'none') {
    return { status: held('connect.health.off'), mark: 'off', actions: ['turnOn'], connected: false, manageAccess: true };
  }
  if (f.grant === 'all') {
    return f.readSwitch
      ? { status: text('connect.status.connected'), mark: 'done', actions: [], connected: true, readToggle: true, manageAccess: true }
      : { status: text('connect.status.notReading'), mark: 'off', actions: [], connected: true, readToggle: true, manageAccess: true };
  }
  if (f.grant === 'partial') {
    return { status: text('connect.status.partial'), mark: 'notice', actions: ['chooseData'], connected: false, manageAccess: true };
  }
  if (f.revoked) return { status: text('connect.hc.revoked'), mark: 'notice', actions: ['chooseData'], connected: false };
  if (f.outcome === 'notGiven') {
    return { status: text('connect.hc.notGiven'), mark: 'notice', actions: ['setUp', 'openHealthConnect'], connected: false };
  }
  return { status: text('connect.status.notConnected'), mark: 'off', actions: ['setUp'], connected: false, manageAccess: false };
}

// ---------------------------------------------------------------------------------------------------------------------
// The strap
// ---------------------------------------------------------------------------------------------------------------------

export type StrapOutcome = 'btOff' | 'locationOff' | 'btUnsupported' | 'noneFound' | 'permissionDenied' | 'permissionBlocked';

const STRAP_CODES: readonly StrapOutcome[] = ['btOff', 'locationOff', 'btUnsupported', 'noneFound', 'permissionDenied', 'permissionBlocked'];

/** A chooser's failure code, mapped; anything unknown reads as "none found" (CMP-133: the raw code never shows). */
export function strapOutcomeFromCode(code: string): StrapOutcome {
  return (STRAP_CODES as readonly string[]).includes(code) ? (code as StrapOutcome) : 'noneFound';
}

export interface StrapFacts {
  readonly view: HeartRateDeviceView;
  readonly outcome: StrapOutcome | null;
  readonly consent: ConsentStatus | null;
  readonly busy: boolean;
  /** A pairing path is bound (the companion chooser, C-P6-3). Without one the row says so and offers nothing. */
  readonly available: boolean;
}

export function strapRow(f: StrapFacts): LaneRow {
  if (f.consent?.owed === true) return WITHDRAWING;
  if (!f.available && f.view.state === 'none') {
    return { status: text('connect.status.notYetAvailable'), mark: 'unavailable', actions: [], connected: false };
  }
  if (f.busy || f.view.state === 'pairing' || f.view.state === 'connecting') {
    return { status: CONNECTING, mark: null, actions: [], connected: false, label: f.view.label };
  }
  if (f.view.state === 'none') {
    switch (f.outcome) {
      case 'btUnsupported':
        return { status: text('connect.strap.btUnsupported'), mark: 'unavailable', actions: [], connected: false };
      case 'btOff':
        return { status: text('connect.strap.btOff'), mark: 'notice', actions: ['openSettings'], connected: false };
      case 'locationOff':
        return { status: text('connect.strap.locationOff'), mark: 'notice', actions: ['openSettings'], connected: false };
      case 'noneFound':
        return { status: text('connect.strap.noneFound'), mark: 'notice', actions: ['retry'], connected: false };
      case 'permissionDenied':
        return { status: text('connect.strap.permissionDenied'), mark: 'notice', actions: ['retry'], connected: false };
      case 'permissionBlocked':
        return { status: text('connect.strap.permissionDenied'), mark: 'notice', actions: ['openSettings'], connected: false };
      default:
        return { status: text('connect.status.notConnected'), mark: 'off', actions: ['pair'], connected: false };
    }
  }
  const device = { label: f.view.label, lastAt: f.view.lastSignalAt };
  if (f.consent?.grant === 'none' && f.view.state === 'refused') {
    return { status: held('connect.health.off'), mark: 'off', actions: ['turnOn'], connected: false, ...device };
  }
  if (f.view.state === 'receiving') {
    return { status: text('connect.status.connected'), mark: 'done', actions: ['disconnect'], connected: true, ...device };
  }
  // lost, or pushes refused after an attempt (RA-108): the same row and the same way forward.
  return { status: text('connect.strap.lost'), mark: 'notice', actions: ['retry', 'disconnect'], connected: false, ...device };
}

// ---------------------------------------------------------------------------------------------------------------------
// Music: Spotify (status, Disconnect; Connect only behind the test-build switch) and YouTube (status only)
// ---------------------------------------------------------------------------------------------------------------------

export interface SpotifyFacts {
  readonly status: IntegrationsStatus | null;
  readonly loadFailed: boolean;
  /** P1 reports Kokonada reachable. */
  readonly reachable: boolean;
  /** The test-build switch (connectModel.P6_TEST_BUILD.spotifyConnect): the owner may (re)connect. */
  readonly connectEnabled: boolean;
  readonly busy: boolean;
}

const UNAVAILABLE_STATUS = text('connect.status.unavailable');

export function spotifyRow(f: SpotifyFacts): LaneRow {
  if (!f.reachable) {
    return { status: UNAVAILABLE_STATUS, mark: 'unavailable', actions: [], connected: false, note: text('connect.needsReach') };
  }
  if (f.busy) return { status: CONNECTING, mark: null, actions: [], connected: false };
  if (f.status === null) {
    return f.loadFailed
      ? { status: UNAVAILABLE_STATUS, mark: 'unavailable', actions: [], connected: false }
      : { status: null, mark: null, actions: [], connected: false };
  }
  if (f.status.spotifyConnected) {
    return {
      status: text('connect.status.connected'),
      mark: 'done',
      // Connected is the real state, from the adapter: one action, Disconnect. Connect is for a lane that is not connected.
      actions: ['disconnect'],
      connected: true,
    };
  }
  return f.connectEnabled
    ? { status: text('connect.status.notConnected'), mark: 'off', actions: ['connect'], connected: false }
    : { status: held('connect.spotify.unavailable'), mark: 'unavailable', actions: [], connected: false };
}

export function youtubeRow(): LaneRow {
  return {
    status: text('connect.status.notYetAvailable'),
    mark: 'unavailable',
    actions: [],
    connected: false,
    note: held('connect.youtube.unavailable'),
  };
}
