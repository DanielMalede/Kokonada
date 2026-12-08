// P9's stateful fakes (B3 P9 charter §1 PAGE SLICE; P5 §0.3: every lab state runs on stateful fakes). One world
// holds the account, the grant, the owed marker, the lanes, the preference and the connection; each port answers
// from it, and each call is recorded, so a test or a lab scene sees what an action did, not what it was told.
// No network, no native module, no store. Never used by the release graph.

import type { AccountIdentity, AccountPort, DeleteOutcome, ExportOutcome, IdentityRead, WithdrawOutcome } from '../../../../app/ports/account';
import type { OnChange } from '../../../../app/ports/common';
import type { ConsentOutcome, ConsentPort, ConsentStatus } from '../../../../app/ports/consent';
import type { HcGrant, HeartRateDeviceView, IntegrationsStatus } from '../../../../app/ports/integrations';
import type { PreferencesPort } from '../../../../app/ports/preferences';
import type { ConnectionView } from '../../../../app/ports/shell';
import type { MotionPorts } from '../../../v2/motion/ports';
import type { YouPorts } from '../../../../pages/P9/YouPage';

export interface P9World {
  identity: AccountIdentity | null;
  identityRead: 'loaded' | 'unreachable' | 'failed' | 'hang';
  grant: ConsentStatus['grant'];
  owed: boolean;
  /** What settleOwed answers: `clear` clears the marker (superseded, compensated, …). */
  settleAnswer: 'clear' | 'blocked';
  /** What a consent request settles; `proceed` records a current grant. */
  requestAnswer: ConsentOutcome;
  integrations: IntegrationsStatus | null;
  hcGrant: HcGrant;
  strap: HeartRateDeviceView;
  livingBackground: boolean;
  connection: ConnectionView;
  /** What each right answers; 'hang' never settles (a running state). */
  withdrawAnswer: WithdrawOutcome['kind'] | 'hang';
  exportAnswer: ExportOutcome | 'hang';
  deleteAnswer: DeleteOutcome['kind'] | 'hang';
  mailOpens: boolean;
  /** Every port call, in order. */
  calls: string[];
}

export function p9World(patch: Partial<P9World> = {}): P9World {
  return {
    identity: { displayName: 'Lab Sample', email: 'lab.sample@example.com' },
    identityRead: 'loaded',
    grant: 'current',
    owed: false,
    settleAnswer: 'clear',
    requestAnswer: 'unavailable',
    integrations: { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false },
    hcGrant: 'all',
    strap: { state: 'none', label: null, lastSignalAt: null },
    livingBackground: true,
    connection: { status: 'up' },
    withdrawAnswer: 'done',
    exportAnswer: { kind: 'saved' },
    deleteAnswer: 'deleted',
    mailOpens: true,
    calls: [],
    ...patch,
  };
}

const never = <T>() => new Promise<T>(() => {});

export function fakeAccountPort(w: P9World): AccountPort {
  return {
    privacyContact: 'privacy@example.com',
    async identity(): Promise<IdentityRead> {
      w.calls.push('account.identity');
      if (w.identityRead === 'hang') return never();
      if (w.identityRead === 'loaded' && w.identity !== null) return { kind: 'loaded', identity: w.identity };
      return { kind: w.identityRead === 'unreachable' ? 'unreachable' : 'failed' };
    },
    async revokeHealthConsent() {
      w.calls.push('account.revokeHealthConsent');
      if (w.withdrawAnswer === 'hang') return never();
      if (w.withdrawAnswer === 'done') w.grant = 'none';
      return { kind: w.withdrawAnswer };
    },
    async exportData() {
      w.calls.push('account.exportData');
      if (w.exportAnswer === 'hang') return never();
      return w.exportAnswer;
    },
    async deleteAccount() {
      w.calls.push('account.deleteAccount');
      if (w.deleteAnswer === 'hang') return never();
      if (w.deleteAnswer === 'deleted') w.identity = null;
      return { kind: w.deleteAnswer } as DeleteOutcome;
    },
    async logout() {
      w.calls.push('account.logout');
    },
    async openPrivacyContact() {
      w.calls.push('account.openPrivacyContact');
      return w.mailOpens;
    },
    openLegalDoc(doc) {
      w.calls.push(`account.openLegalDoc ${doc}`);
    },
  };
}

export function fakeConsentPort(w: P9World): ConsentPort {
  return {
    async request({ intent }) {
      w.calls.push(`consent.request ${intent}`);
      if (w.requestAnswer === 'proceed') w.grant = 'current';
      return w.requestAnswer;
    },
    async status() {
      w.calls.push('consent.status');
      return { grant: w.grant, owed: w.owed, currentVersion: 1 };
    },
    categories: () => [],
    async settleOwed() {
      w.calls.push('consent.settleOwed');
      if (w.settleAnswer === 'clear') w.owed = false;
      return w.settleAnswer;
    },
  };
}

export function fakeIntegrations(w: P9World): YouPorts['integrations'] {
  return {
    async status() {
      w.calls.push('integrations.status');
      if (w.integrations === null) throw new Error('unavailable');
      return w.integrations;
    },
    healthConnect: {
      async availability() { return 'available'; },
      async granted() { w.calls.push('hc.granted'); return w.hcGrant; },
      async request() { return w.hcGrant; },
      readSwitch: () => true,
      async setReadSwitch() { return { ok: true }; },
      async openSettings() { w.calls.push('hc.openSettings'); return true; },
    },
    heartRateDevice: {
      view: () => w.strap,
      subscribe: () => () => {},
      async choose() { return { kind: 'cancelled' }; },
      async forget() { return { ok: true }; },
    },
  };
}

export function fakePreferences(w: P9World): PreferencesPort {
  const listeners = new Set<OnChange>();
  return {
    livingBackground: () => w.livingBackground,
    async setLivingBackground(on) {
      w.calls.push(`prefs.livingBackground ${on ? 'on' : 'off'}`);
      w.livingBackground = on;
      for (const l of [...listeners]) l();
      return { ok: true };
    },
    subscribe(l) {
      listeners.add(l);
      return () => { listeners.delete(l); };
    },
  };
}

const still = { read: async () => false, subscribe: () => () => {} };
export const FAKE_MOTION: MotionPorts = { reduceMotion: still, powerSave: still };

/** Every port P9 reads, over one world. */
export function fakeYouPorts(w: P9World, nav: Partial<YouPorts['nav']> = {}): YouPorts {
  return {
    account: fakeAccountPort(w),
    consent: fakeConsentPort(w),
    integrations: fakeIntegrations(w),
    preferences: fakePreferences(w),
    connection: { view: () => w.connection, subscribe: () => () => {}, reconnect: () => {} },
    motion: FAKE_MOTION,
    nav: {
      back: () => { w.calls.push('nav.back'); },
      openIntegrations: () => { w.calls.push('nav.openIntegrations'); },
      openAbout: () => { w.calls.push('nav.openAbout'); },
      ended: (reason) => { w.calls.push(`nav.ended ${reason}`); },
      ...nav,
    },
  };
}
