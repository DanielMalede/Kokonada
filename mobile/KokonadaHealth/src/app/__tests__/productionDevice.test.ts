// The binding of the device layer to React Native's own pieces: the browser and deep links, Android's runtime
// permissions (the notification prompt from Android 13, location for a strap search on Android 8 to 11), the phone's
// settings page and the strap facade. The RN modules are replaced by fakes that keep their own state.
import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { bindDeviceDeps } from '../productionDevice';

const rest = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
const bind = () => bindDeviceDeps({ rest: rest as never, backendUrl: 'https://api.example.test' });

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

  it('links open through Linking, and the key-value store keeps what it is given', () => {
    const d = bind();
    d.kv.set('k', 'v');
    expect(d.kv.get('k')).toBe('v');
    expect(d.kv.get('missing')).toBeUndefined();
    const off = d.links.onUrl(() => undefined);
    expect(typeof off).toBe('function');
    off();
  });
});
