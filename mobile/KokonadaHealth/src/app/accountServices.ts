// The account part of the production services: the Google-only account port, the phone's side doors, the two native
// facades and the email flag. Built without a session (sign-in happens before there is a token), so it is separate
// from productionServices, which returns null until one exists; the mount site merges the two.
// The facades are the src/native seams: until track 5 wires the native modules their isSupported() is false, the
// app lock never unlocks by default and the outbox queues nothing (a deletion that needs it then says so).
// The phone's side doors answer 'unsupported' where the build has no way (no clipboard library; the export without its
// native module); the screens say so plainly.
import { Linking, Platform } from 'react-native';
import { AppLock, Outbox } from '../native';
import * as Installation from '../native/installation';
import * as Share from '../native/share';
import { APP_VERSION } from '../appVersion';
import { EMAIL_ACCOUNTS_ENABLED } from './flags';
import { googleAccountPort } from './accountPort';
import { exportDoors } from './exportFiles';
import type { AccountSession, DevicePort } from '../state/v3/accountPort';
import type { AppServices } from '../state/v3/appStore';

export function phoneDevicePort(): DevicePort {
  return {
    async openMail(to, subject, body) {
      const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      try {
        if (!(await Linking.canOpenURL(url))) return false;
        await Linking.openURL(url);
        return true;
      } catch { return false; }
    },
    // No clipboard library is installed (package.json), so nothing is copied and the screen offers the address to read.
    async copy() { return false; },
    async openSettings() { try { await Linking.openSettings(); } catch { /* the settings screen is the phone's own */ } },
    // Removes the shared picture and both copies of the export.
    clearShared: () => Share.clearShared(),
    ...exportDoors,
    supportDetails: () => `Kokonada ${APP_VERSION} · Android ${String(Platform.Version)}`,
  };
}

/** SP-1: the lock's mark outside the encrypted store (src/native/appLock.ts); a build without it answers "not known". */
const lockMark = (m: { isSupported(): boolean; readonly flagAtStart?: boolean | null; setFlag?(on: boolean): Promise<void> }) => ({
  flagAtStart: m.flagAtStart ?? null,
  setFlag: async (on: boolean) => { await m.setFlag?.(on); },
});

/** `known`: the account the app already holds a session for (the mount passes it; see googleAccountPort). */
export function accountServices(known?: () => AccountSession | null, beforeShown?: (accountId: string) => Promise<void>): Pick<AppServices, 'account' | 'phone' | 'appLock' | 'outbox' | 'emailAccounts'> {
  return {
    account: googleAccountPort(known, beforeShown),
    phone: phoneDevicePort(),
    appLock: {
      canAuthenticate: AppLock.canAuthenticate,
      authenticate: AppLock.authenticate,
      elapsedRealtime: AppLock.elapsedRealtime,
      ...lockMark(AppLock),
      onDeviceLockRemoved: (cb) => { const sub = AppLock.addListener('deviceLockRemoved', cb); return () => sub.remove(); },
    },
    outbox: {
      // The outbox takes no item without the id of this phone, and the store has none to give (MB-413).
      enqueue: async (item) => Outbox.enqueue(item.deviceId ? item : { ...item, deviceId: (await Installation.installationId()) ?? '' }),
      forget: (accountId) => Outbox.forgetAccount(accountId),
    },
    emailAccounts: EMAIL_ACCOUNTS_ENABLED,
  };
}
