// P6's stateful fakes (B3 P6 charter §1 PAGE SLICE): the ports ConnectPage takes, with real behaviour and a call log, for
// the page's tests and its lab scenes. Nothing here reaches a server, the radio or Health Connect.

import type { OnChange, Unsubscribe, WriteResult } from '../../../../app/ports/common.ts';
import type { ConsentIntent, ConsentOutcome, ConsentPort, ConsentStatus } from '../../../../app/ports/consent.ts';
import type {
  HcAvailability, HcGrant, HeartRateDeviceView, IntegrationsPort, IntegrationsStatus, LaneResult,
} from '../../../../app/ports/integrations.ts';
import type { ConnectionPort, ConnectionView, LifecyclePort } from '../../../../app/ports/shell.ts';
import type { MotionPorts } from '../../../v2/motion/ports.ts';

export interface FakeConnectOptions {
  status?: IntegrationsStatus | 'fail';
  availability?: HcAvailability;
  grant?: HcGrant;
  /** What the Health Connect sheet answers. */
  sheet?: HcGrant;
  readSwitch?: boolean;
  consentOutcome?: ConsentOutcome;
  consentStatus?: ConsentStatus;
  strap?: HeartRateDeviceView;
  /** What the chooser answers: chosen (then receiving), cancelled, or a failure code. */
  chooser?: 'chosen' | 'cancelled' | string;
  spotifyConnect?: LaneResult;
  disconnectSpotify?: LaneResult;
  connection?: ConnectionView;
  /** A pairing path is bound (false: no chooser in this build). */
  strapAvailable?: boolean;
}

export interface FakeConnect {
  readonly integrations: IntegrationsPort;
  readonly extras: { spotifyConnect(): Promise<LaneResult>; openHealthConnectStore(): void; openSettings(): void; epoch(): number; strapAvailable: boolean };
  readonly consent: ConsentPort;
  readonly connection: ConnectionPort;
  readonly lifecycle: LifecyclePort;
  readonly links: { openLegalDoc(doc: 'privacy' | 'terms'): void };
  readonly motion: MotionPorts;
  readonly incoming: { subscribe(onUrl: (url: string) => void): Unsubscribe };
  /** Every effect, in order. */
  readonly log: string[];
  deliver(url: string): void;
  setConnection(view: ConnectionView): void;
  setEpoch(epoch: number): void;
  setStrap(view: HeartRateDeviceView): void;
  setSpotifyConnected(on: boolean): void;
}

const CURRENT: ConsentStatus = { grant: 'current', owed: false, currentVersion: 1 };
const NO_STRAP: HeartRateDeviceView = { state: 'none', label: null, lastSignalAt: null };

function listeners() {
  const set = new Set<OnChange>();
  return {
    add(l: OnChange): Unsubscribe { set.add(l); return () => { set.delete(l); }; },
    fire() { [...set].forEach((l) => l()); },
  };
}

export function createFakeConnect(o: FakeConnectOptions = {}): FakeConnect {
  const log: string[] = [];
  let status: IntegrationsStatus | 'fail' = o.status ?? { garmin: { linked: false }, spotifyConnected: false, youtubeConnected: false };
  let grant: HcGrant = o.grant ?? 'none';
  let readSwitch = o.readSwitch ?? true;
  let strap: HeartRateDeviceView = o.strap ?? NO_STRAP;
  let connection: ConnectionView = o.connection ?? { status: 'up' };
  let epoch = 1;
  const strapL = listeners();
  const connL = listeners();
  const urlL = new Set<(url: string) => void>();

  const integrations: IntegrationsPort = {
    async status() {
      log.push('status');
      if (status === 'fail') throw new Error('status unavailable');
      return status;
    },
    healthConnect: {
      async availability() { return o.availability ?? 'available'; },
      async granted() { return grant; },
      async request() {
        log.push('hc.sheet');
        grant = o.sheet ?? 'all';
        return grant;
      },
      readSwitch: () => readSwitch,
      async setReadSwitch(on: boolean): Promise<WriteResult> {
        log.push(`hc.read=${on ? 1 : 0}`);
        readSwitch = on;
        return { ok: true };
      },
      async openSettings() { log.push('hc.settings'); return true; },
    },
    heartRateDevice: {
      view: () => strap,
      subscribe: (l) => strapL.add(l),
      async choose() {
        log.push('strap.chooser');
        const answer = o.chooser ?? 'chosen';
        if (answer === 'chosen') {
          strap = { state: 'receiving', label: 'Polar H10', lastSignalAt: 1 };
          strapL.fire();
          return { kind: 'chosen' };
        }
        if (answer === 'cancelled') return { kind: 'cancelled' };
        return { kind: 'failed', code: answer };
      },
      async forget() {
        log.push('strap.forget');
        strap = NO_STRAP;
        strapL.fire();
        return { ok: true };
      },
    },
    async connectGarmin() { log.push('garmin.ct'); return { ok: false, code: 'garmin_unconfigured' }; },
    async disconnectGarmin() { log.push('garmin.delete'); return { ok: false, code: 'garmin_unconfigured' }; },
    async disconnectSpotify() {
      log.push('spotify.delete');
      const res = o.disconnectSpotify ?? { ok: true };
      if (res.ok && status !== 'fail') status = { ...status, spotifyConnected: false };
      return res;
    },
  };

  const consent: ConsentPort = {
    async request({ intent }: { intent: ConsentIntent }) {
      log.push(`consent.${intent}`);
      return o.consentOutcome ?? 'proceed';
    },
    async status() { return o.consentStatus ?? CURRENT; },
    categories: () => [],
    async settleOwed() { return 'clear'; },
  };

  const still = { read: async () => true, subscribe: () => () => undefined };

  return {
    integrations,
    extras: {
      async spotifyConnect() {
        log.push('spotify.ct');
        return o.spotifyConnect ?? { ok: true };
      },
      openHealthConnectStore: () => { log.push('hc.store'); },
      openSettings: () => { log.push('os.settings'); },
      epoch: () => epoch,
      strapAvailable: o.strapAvailable ?? true,
    },
    consent,
    connection: {
      view: () => connection,
      subscribe: (l) => connL.add(l),
      reconnect: () => { log.push('reconnect'); },
    },
    lifecycle: { active: () => true, subscribe: () => () => undefined },
    links: { openLegalDoc: (doc) => { log.push(`legal.${doc}`); } },
    motion: { reduceMotion: still, powerSave: still },
    incoming: {
      subscribe(onUrl) {
        urlL.add(onUrl);
        return () => { urlL.delete(onUrl); };
      },
    },
    log,
    deliver: (url) => { [...urlL].forEach((l) => l(url)); },
    setConnection: (view) => { connection = view; connL.fire(); },
    setEpoch: (e) => { epoch = e; },
    setStrap: (view) => { strap = view; strapL.fire(); },
    setSpotifyConnected: (on) => { if (status !== 'fail') status = { ...status, spotifyConnected: on }; },
  };
}
