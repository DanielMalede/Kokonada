// UI-820 the version gate on the phone (src/app/versionGate.ts decides; this gives it the network, the store and the Play
// listing). One gate for the whole run: every store built (a sign-in builds another) shares its six-hour memory, and the
// store it reads is the encrypted one the boot opened, whichever services asked.
//
// What goes out: one unauthenticated GET /health with no body, no header of ours and no id (the answer is the same for
// everyone). What opens: the app's own page in Google Play, a fixed address with no user data in it.
import { Linking } from 'react-native';
import { apiClient } from '../net/apiClient';
import { Outbox } from '../native';
import type { LocalStore } from '../state/v3/appStore';
import type { VersionPort } from '../state/v3/updateSlice';
import { createVersionGate, type Health, type VersionGate } from './versionGate';

/** The app's id on Google Play (android/app/build.gradle applicationId). */
export const PLAY_APP_ID = 'com.kokonada.health';
/** The Play app first; where it is missing, the same page on the web. */
export const PLAY_MARKET_URL = `market://details?id=${PLAY_APP_ID}`;
export const PLAY_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_APP_ID}`;

async function fetchHealth(): Promise<Health> {
  const r = await apiClient.send<unknown>('GET', '/health', { auth: 'none' });
  return r.ok ? { ok: true, data: r.data } : { ok: false };
}

let current: LocalStore | undefined;
let gate: VersionGate | null = null;
const shared = (): VersionGate => (gate ??= createVersionGate({
  fetchHealth,
  local: { getItem: (k) => current?.getItem(k) ?? null, setItem: (k, v) => current?.setItem(k, v) ?? false, removeItem: (k) => current?.removeItem(k) },
  now: () => Date.now(),
}));

/** The port the store is built with. `local` is the phone's encrypted store (it may be the in-memory fallback). */
export function versionPort(local: LocalStore): VersionPort {
  current = local;
  const g = shared();
  return {
    remembered: () => g.remembered(),
    check: () => g.check(),
    async openListing() {
      try { await Linking.openURL(PLAY_MARKET_URL); return true; } catch { /* no Play app: the web page */ }
      try { await Linking.openURL(PLAY_WEB_URL); return true; } catch { return false; }
    },
    async owed(accountId) {
      const items = await Outbox.list(accountId);
      return { deletion: items.some((i) => i.kind === 'account_delete'), withdrawal: items.some((i) => i.kind === 'consent_withdraw') };
    },
  };
}

