// Binds the device layer (deviceServices.ts) to React Native: the browser and deep links, Android's runtime
// permissions, the phone's settings page, an MMKV store for the on-phone settings and the strap facade
// (src/native, the JS fallback until track 5). Nothing here reads health data.
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { MMKV } from 'react-native-mmkv';
import { Strap } from '../native';
import type { DeviceDeps } from './deviceServices';

const NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS' as const;
const LOCATION = 'android.permission.ACCESS_FINE_LOCATION' as const;

export function bindDeviceDeps({ rest, backendUrl }: { rest: DeviceDeps['rest']; backendUrl: string }): DeviceDeps {
  let store: MMKV | null = null;
  const kv = () => (store ??= new MMKV({ id: 'kokonada.pebble.settings' }));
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
    kv: { get: (k) => kv().getString(k), set: (k, v) => kv().set(k, v) },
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
    androidApi: version,
    now: () => Date.now(),
  };
}
