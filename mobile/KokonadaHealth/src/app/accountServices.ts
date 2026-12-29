// The account part of the production services: the account port, the phone's side doors, the two native
// facades and the email flag. Built without a session (sign-in happens before there is a token), so it is separate
// from productionServices, which returns null until one exists; the mount site merges the two.
// The facades are the src/native seams: until track 5 wires the native modules their isSupported() is false, the
// app lock never unlocks by default and the outbox queues nothing (a deletion that needs it then says so).
// The phone's side doors answer 'unsupported' where the build has no way (the export without its
// native module); the screens say so plainly.
import { Linking, Platform } from 'react-native';
import { AppLock, Outbox } from '../native';
import * as Clipboard from '../native/clipboard';
import * as Installation from '../native/installation';
import * as Share from '../native/share';
import { APP_VERSION } from '../appVersion';
import { EMAIL_ACCOUNTS_ENABLED } from './flags';
import { googleAccountPort } from './accountPort';
import { exportDoors } from './exportFiles';
import { keepEraseToken } from './eraseToken';
import type { Lang, StrKey } from '../i18n/v3/t';
import type { AccountSession, DevicePort } from '../state/v3/accountPort';
import type { AppServices } from '../state/v3/appStore';

/** The details for support, as the sheet lists them (nomail.body): version, phone model, Android version. No id, no account, no health value. */
export const supportLine = (version: string, phone: { Model?: string; Release?: string } | undefined): string =>
  [`Kokonada ${version}`, phone?.Model, `Android ${phone?.Release ?? ''}`.trim()].filter(Boolean).join(' · ');

export function phoneDevicePort(): DevicePort {
  return {
    async openMail(to, subject, body) {
      const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      // MB-808: never canOpenURL first. Android 11+ answers no for a mailto the app has not declared, mail app or not.
      try {
        await Linking.openURL(url);
        return true;
      } catch { return false; }
    },
    async copy(text) {
      const r = await Clipboard.copyText(text);
      return r === 'copied' ? true : r === 'shown' ? 'shown' : false;
    },
    async openSettings() { try { await Linking.openSettings(); } catch { /* the settings screen is the phone's own */ } },
    // Removes the shared picture, the waiting export and its shared files.
    clearShared: () => Share.clearShared(),
    ...exportDoors,
    supportDetails: () => supportLine(APP_VERSION, Platform.constants as { Model?: string; Release?: string } | undefined),
  };
}

/** `known`: the account the app already holds a session for (the mount passes it; see googleAccountPort). `lang`: what the app speaks now. */
export function accountServices(known?: () => AccountSession | null, beforeShown?: (accountId: string, toast?: StrKey) => Promise<void>, lang?: () => Lang): Pick<AppServices, 'account' | 'phone' | 'appLock' | 'outbox' | 'emailAccounts'> {
  return {
    account: googleAccountPort(known, beforeShown, lang),
    phone: phoneDevicePort(),
    appLock: {
      canAuthenticate: AppLock.canAuthenticate,
      authenticate: AppLock.authenticate,
      elapsedRealtime: AppLock.elapsedRealtime,
      // SP-1: the lock's mark outside the encrypted store, read once as the services are made; null is "not known".
      flagAtStart: AppLock.flagAtStart(),
      setFlag: (on: boolean) => AppLock.setFlag(on),
      onDeviceLockRemoved: (cb) => { const sub = AppLock.addListener('deviceLockRemoved', cb); return () => sub.remove(); },
    },
    outbox: {
      // The outbox takes no item without the id of this phone, and the store has none to give (MB-413).
      enqueue: async (item) => Outbox.enqueue(item.deviceId ? item : { ...item, deviceId: (await Installation.installationId()) ?? '' }),
      cancel: Outbox.cancel,
      deletionConfirmed: Outbox.deletionConfirmed,
      onDeletionSent: (cb) => {
        const sub = Outbox.addListener('outboxSent', (e) => { if (e.kind === 'account_delete' && e.result === 'done') cb(); });
        return () => sub.remove();
      },
      onWithdrawal: (cb) => {
        const sub = Outbox.addListener('outboxSent', (e) => { if (e.kind === 'consent_withdraw' && e.result !== 'not_found') cb(e.id, e.result); });
        return () => sub.remove();
      },
      waiting: async (accountId, id) => {
        const items = await Outbox.read(accountId);
        if (!items) return null;
        const item = items.find((i) => i.id === id);
        return !item ? 'gone' : item.state === 'needs_sign_in' ? 'needs_sign_in' : 'queued';
      },
      forget: (accountId) => Outbox.forgetAccount(accountId),
      renewToken: (accountId) => keepEraseToken(accountId),
      // MB-428: the reports kept while nobody could hear them, then each one as it comes. The event's own id counts too:
      // a phone that could not keep the report still tells it.
      onUnreadable: (cb) => {
        let on = true;
        const read = async (told: string[]) => {
          const ids = [...new Set([...told, ...(await Outbox.takeUnreadable())])];
          if (on && ids.length) cb(ids);
        };
        const sub = Outbox.addListener('outboxUnreadable', (e) => { void read([e.accountId]); });
        void read([]);
        return () => { on = false; sub.remove(); };
      },
    },
    emailAccounts: EMAIL_ACCOUNTS_ENABLED,
  };
}
