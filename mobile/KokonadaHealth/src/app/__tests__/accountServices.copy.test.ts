// MB-787: "copy" on the no-mail sheet, and what the details for support hold.
import { NativeModules, Platform } from 'react-native';
import { phoneDevicePort, supportLine } from '../accountServices';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaClipboard; (Platform as { OS: string }).OS = os; });

it.each([['copied', true], ['shown', 'shown'], ['?', false]] as const)('the phone says %s: the port answers %s', async (native, port) => {
  const texts: string[] = [];
  NM.KokonadaClipboard = { copyText: async (t: string) => { texts.push(t); return native; } };
  const d = phoneDevicePort();
  expect(await d.copy(d.supportDetails())).toBe(port);
  expect(texts).toEqual([d.supportDetails()]);
});

it('the details are the version, the phone model and the Android version, as the sheet says, and nothing else the phone tells', () => {
  const phone = { Model: 'Pixel 8', Release: '16', Serial: 'S3RIAL', Fingerprint: 'google/f1nger', ServerHost: '10.0.0.2' };
  expect(supportLine('1.0 (1)', phone)).toBe('Kokonada 1.0 (1) · Pixel 8 · Android 16');
  expect(supportLine('1.0 (1)', undefined)).toBe('Kokonada 1.0 (1) · Android');
});
