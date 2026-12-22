// Binds the device layer (deviceServices.ts) to React Native: the browser and deep links, Android's runtime
// permissions, the phone's settings page, the encrypted store for the on-phone settings and the strap facade
// (src/native, the JS fallback until track 5). Nothing here reads health data.
//
// SEC-378-5: the settings go to the encrypted store the boot opened (src/prodBootstrap.ts bootSecureStore, an
// AES MMKV whose key lives in the Keystore), never to a plaintext MMKV of their own. When no encrypted store could
// be opened they are kept in memory only, for this run.
import { AppState, Linking, PermissionsAndroid, Platform } from 'react-native';
import { Strap } from '../native';
import type { SecureStore } from '../storage/secureStore';
import type { DeviceDeps } from './deviceServices';

export type SecureSource = () => Pick<SecureStore, 'getItem' | 'setItem' | 'removeItem'> | null;

const NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS' as const;
const LOCATION = 'android.permission.ACCESS_FINE_LOCATION' as const;

export function bindDeviceDeps({ rest, backendUrl, secure }: { rest: DeviceDeps['rest']; backendUrl: string; secure: SecureSource }): DeviceDeps {
  const memory = new Map<string, string>();
  const version = () => (typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version));
  return {
    rest,
    backendUrl,
    links: {
      open: (url) => Linking.openURL(url),
      onUrl: (cb) => {
        const sub = Linking.addEventListener('url', (e: { url: string }) => cb(e.url));
        return () => sub.remove();
      },
    },
    kv: {
      get: (k) => { const st = secure(); return st ? st.getItem(k) ?? undefined : memory.get(k); },
      set: (k, v) => { const st = secure(); if (st) st.setItem(k, v); else memory.set(k, v); },
      remove: (k) => { memory.delete(k); secure()?.removeItem(k); },
    },
    strap: {
      supported: () => Strap.isSupported(),
      associate: async () => {
        const r = await Strap.associate();
        return 'cancelled' in r ? { cancelled: true as const } : { name: r.name };
      },
      current: async () => {
        const all = await Strap.associations();
        return all.length ? { name: all[0].name } : null;
      },
      forget: async () => {
        for (const a of await Strap.associations()) await Strap.disassociate(a.associationId);
      },
    },
    notifications: {
      // Before Android 13 notifications are on unless the person turned them off in the phone settings.
      check: async () => (version() < 33 ? true : PermissionsAndroid.check(NOTIFICATIONS)),
      request: async () => (version() < 33 ? true : (await PermissionsAndroid.request(NOTIFICATIONS)) === PermissionsAndroid.RESULTS.GRANTED),
      openSettings: () => Linking.openSettings(),
    },
    location: {
      has: () => PermissionsAndroid.check(LOCATION),
      request: async () => (await PermissionsAndroid.request(LOCATION)) === PermissionsAndroid.RESULTS.GRANTED,
    },
    onActive: (cb) => {
      const sub = AppState.addEventListener('change', (s) => { if (s === 'active') cb(); });
      return () => sub.remove();
    },
    androidApi: version,
    now: () => Date.now(),
  };
}
