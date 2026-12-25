// The binding of the device layer to React Native's own pieces: the browser and deep links, Android's runtime
// permissions (the notification prompt from Android 13, location for a strap search on Android 8 to 11), the phone's
// settings page and the strap facade. The RN modules are replaced by fakes that keep their own state.
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { bindDeviceDeps } from '../productionDevice';
import { SecureStore } from '../../storage/secureStore';
import { fakeStrap, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';
import type { KVBackend } from '../../platform/kvBackend';

// SEC-378-5: every MMKV the binding opens is recorded, so a plaintext store is caught.
const mockMmkvOpened: Array<{ id?: string; encryptionKey?: string }> = [];
jest.mock('react-native-mmkv', () => ({
  MMKV: class {
    _m = new Map();
    constructor(o: { id?: string; encryptionKey?: string } = {}) { mockMmkvOpened.push(o); }
    getString(k: string) { return this._m.get(k); }
    set(k: string, v: string) { this._m.set(k, v); }
    delete(k: string) { this._m.delete(k); }
    getAllKeys() { return [...this._m.keys()]; }
    clearAll() { this._m.clear(); }
  },
}));

/** The encrypted store the boot opened (src/prodBootstrap.ts bootSecureStore): an encrypted backend that keeps state. */
function encryptedStore() {
  const disk = new Map<string, string>();
  const backend: KVBackend = {
    encrypted: true,
    getString: (k) => disk.get(k), set: (k, v) => { disk.set(k, v); }, delete: (k) => { disk.delete(k); },
    getAllKeys: () => [...disk.keys()], clearAll: () => disk.clear(),
  };
  const cipher = { encrypt: (v: string) => `enc:${v}`, decrypt: (v: string) => v.replace(/^enc:/, '') };
  return { disk, store: new SecureStore({ backend, cipher }) };
}

const rest = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
let mockSecure: SecureStore | null = null;
const bind = () => bindDeviceDeps({ rest: rest as never, backendUrl: 'https://api.example.test', secure: () => mockSecure });

describe('production device bindings', () => {
  // Platform's fields are getters; a value defined on it stands in for the phone's Android version.
  const setVersion = (v: number) => Object.defineProperty(Platform, 'Version', { value: v, configurable: true });
  const granted = new Set<string>();
  beforeEach(() => {
    granted.clear();
    setVersion(34);
    jest.spyOn(PermissionsAndroid, 'check').mockImplementation(async (p) => granted.has(p));
    jest.spyOn(PermissionsAndroid, 'request').mockImplementation(async (p) => { granted.add(p); return 'granted'; });
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('notifications: asked at runtime from Android 13, on by default before it, and the settings page opens', async () => {
    const d = bind();
    expect(await d.notifications.check()).toBe(false);
    expect(await d.notifications.request()).toBe(true);
    expect(await d.notifications.check()).toBe(true);
    setVersion(31);
    granted.clear();
    expect(await d.notifications.check()).toBe(true);
    await d.notifications.openSettings();
    expect(Linking.openSettings).toHaveBeenCalledTimes(1);
  });

  it('MB-480: Health Connect is bound on Android: the SDK status, and a request for exactly the two heart-rate reads', async () => {
    const hcLib = jest.requireMock('react-native-health-connect') as Record<string, jest.Mock>;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    hcLib.getSdkStatus.mockResolvedValueOnce(3);
    hcLib.requestPermission.mockResolvedValueOnce([{ accessType: 'read', recordType: 'HeartRate' }, { accessType: 'write', recordType: 'RestingHeartRate' }]);
    const hc = bind().healthConnect!;
    expect(await hc.sdkStatus()).toBe(3);
    expect(await hc.request(['HeartRate', 'RestingHeartRate'])).toEqual(['HeartRate']); // a write grant is not a read
    expect(hcLib.initialize).toHaveBeenCalled();
    expect(hcLib.requestPermission).toHaveBeenLastCalledWith([
      { accessType: 'read', recordType: 'HeartRate' }, { accessType: 'read', recordType: 'RestingHeartRate' },
    ]);
  });

  it('SEC-378-13: revokeAll initializes the client, then calls the library\'s revokeAllPermissions', async () => {
    const hcLib = jest.requireMock('react-native-health-connect') as Record<string, jest.Mock>;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    hcLib.initialize.mockClear();
    const hc = bind().healthConnect!;
    await hc.revokeAll();
    expect(hcLib.initialize).toHaveBeenCalled();
    expect(hcLib.revokeAllPermissions).toHaveBeenCalledTimes(1);
  });

  it('MB-480: off Android there is no Health Connect binding', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    expect(bind().healthConnect).toBeUndefined();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  });

  it('location: asked as fine location, remembered by Android', async () => {
    const d = bind();
    expect(await d.location.has()).toBe(false);
    expect(await d.location.request()).toBe(true);
    expect(await d.location.has()).toBe(true);
    expect(d.androidApi()).toBe(34);
  });

  it('the strap facade of the JS build is unsupported, so nothing is offered', async () => {
    const d = bind();
    expect(d.strap.supported()).toBe(false);
    expect(await d.strap.current()).toBeNull();
  });

  it('SEC-378-5: the settings live in the encrypted store the boot opened, never in a plaintext MMKV, and can be removed', () => {
    const enc = encryptedStore();
    mockSecure = enc.store;
    mockMmkvOpened.length = 0;
    const d = bind();
    d.kv.set('pebble.prefs.v1', '{"reminder":true}');
    expect(d.kv.get('pebble.prefs.v1')).toBe('{"reminder":true}');
    expect(enc.disk.get('pebble.prefs.v1')).toBe('enc:{"reminder":true}');
    d.kv.remove('pebble.prefs.v1');
    expect(d.kv.get('pebble.prefs.v1')).toBeUndefined();
    expect(enc.disk.has('pebble.prefs.v1')).toBe(false);
    expect(mockMmkvOpened).toEqual([]);
  });

  it('SEC-378-5: with no encrypted store opened, the settings stay in memory only (nothing written in plaintext)', () => {
    mockSecure = null;
    mockMmkvOpened.length = 0;
    const d = bind();
    d.kv.set('k', 'v');
    expect(d.kv.get('k')).toBe('v');
    expect(mockMmkvOpened).toEqual([]);
    expect(bind().kv.get('k')).toBeUndefined();
  });

  it('links open through Linking, and the key-value store keeps what it is given', () => {
    mockSecure = encryptedStore().store;
    const d = bind();
    d.kv.set('k', 'v');
    expect(d.kv.get('k')).toBe('v');
    expect(d.kv.get('missing')).toBeUndefined();
    const off = d.links.onUrl(() => undefined);
    expect(typeof off).toBe('function');
    off();
  });
});

describe('RA-B17 (MB-746): the strap is let go only when Android says so for every pairing', () => {
  beforeEach(() => { Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true }); });
  afterEach(() => uninstallAll());

  it('true when each one ended, false when one was refused; the others are still asked', async () => {
    const { mod, s } = fakeStrap();
    install('KokonadaStrap', mod);
    await mod.associate(); await mod.associate();
    const d = bind();
    mod.disassociate.mockImplementationOnce(() => Promise.resolve(false));
    expect(await d.strap.forget()).toBe(false);
    expect([mod.disassociate.mock.calls.length, s.list.length]).toEqual([2, 1]);
    expect(await d.strap.forget()).toBe(true);
    expect(await d.strap.current()).toBeNull();
  });
});
