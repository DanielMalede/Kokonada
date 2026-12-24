// UI-705, UI-773: the app's own UiProvider hears Android's battery saver through the native module, from the first screen on.
import React from 'react';
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { UiProvider } from '../primitives';
import { usePG } from '../../../design/pg/theme/PGProvider';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaPower; (Platform as { OS: string }).OS = os; });

async function mounted() {
  const seen: boolean[] = [];
  function Probe() { seen.push(usePG().lowPower); return null; }
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { r = ReactTestRenderer.create(<UiProvider theme="night" lang="he"><Probe /></UiProvider>); await new Promise((d) => setTimeout(d, 0)); });
  return { now: () => seen[seen.length - 1], r };
}
const saver = (on: boolean) => act(async () => { DeviceEventEmitter.emit('powerSaveChanged', { on }); });

it('the phone already saves battery: the app is in low power, and leaves it when the phone does', async () => {
  NM.KokonadaPower = { isPowerSave: async () => true };
  const h = await mounted();
  expect(h.now()).toBe(true);
  await saver(false);
  expect(h.now()).toBe(false);
  await saver(true);
  expect(h.now()).toBe(true);
  await act(async () => { h.r.unmount(); });
});

it('a build without the module counts as not saving', async () => {
  const h = await mounted();
  expect(h.now()).toBe(false);
  await act(async () => { h.r.unmount(); });
});
