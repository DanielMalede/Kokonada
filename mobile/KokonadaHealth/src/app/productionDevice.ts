// Binds the device layer (deviceServices.ts) to React Native: the browser and deep links, Android's runtime
// permissions, the phone's settings page, the encrypted store for the on-phone settings and the strap facade
// (src/native, the JS fallback until track 5). Nothing here reads health data.
//
// SEC-378-5: the settings go to the encrypted store the boot opened (src/prodBootstrap.ts bootSecureStore, an
// AES MMKV whose key lives in the Keystore), never to a plaintext MMKV of their own. When no encrypted store could
// be opened they are kept in memory only, for this run.
import { AppState, Linking, PermissionsAndroid, Platform } from 'react-native';
import { Background, Strap } from '../native';
import { SpotifyRemote } from '../../modules/spotify-remote/src';
import { getGrantedPermissions, getSdkStatus, initialize, requestPermission, revokeAllPermissions, type Permission } from 'react-native-health-connect';
import { openHealthConnectInStore, openHealthConnectSettings } from '../health/healthConnect';
import { checkBlePermissions } from '../health/blePermissions';
import type { SecureStore } from '../storage/secureStore';
import type { DeviceDeps } from './deviceServices';

export type SecureSource = () => Pick<SecureStore, 'getItem' | 'setItem' | 'removeItem'> | null;

const NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS' as const;
const LOCATION = 'android.permission.ACCESS_FINE_LOCATION' as const;

/** The record types granted for reading (a write grant is not a read). */
const readTypes = (perms: unknown): string[] =>
  (Array.isArray(perms) ? perms : [])
    .filter((p: { accessType?: unknown; recordType?: unknown }) => p?.accessType === 'read' && typeof p.recordType === 'string')
    .map((p: { recordType: string }) => p.recordType);

/** MB-480: Health Connect through react-native-health-connect, on Android only. */
function healthConnectDeps(): DeviceDeps['healthConnect'] {
  if (Platform.OS !== 'android') return undefined;
  const ready = async () => { if (!(await initialize())) throw new Error('Health Connect failed to initialize'); };
  return {
    sdkStatus: () => getSdkStatus(),
    granted: async () => { await ready(); return readTypes(await getGrantedPermissions()); },
    request: async (types) => {
      await ready();
      const asked = types.map((recordType) => ({ accessType: 'read', recordType }) as Permission);
      return readTypes(await requestPermission(asked));
    },
    openSettings: async () => { openHealthConnectSettings(); },
    openStore: async () => { openHealthConnectInStore(); },
    revokeAll: async () => { await ready(); await revokeAllPermissions(); },
  };
}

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
        let all = true;
        for (const a of await Strap.associations()) all = (await Strap.disassociate(a.associationId)) && all;
        return all;
      },
      nearby: checkBlePermissions,
    },
    reminderChannelOff: async () => (await Background.notificationsState()).channels.reminder,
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
    spotifyInstalled: () => SpotifyRemote.isSpotifyInstalled(),
    healthConnect: healthConnectDeps(),
    androidApi: version,
    now: () => Date.now(),
  };
}
