// The phone's battery saver (UI-773): with no Kotlin module nothing is claimed; with one, its answers pass as they are.
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import * as Power from '../power';

const NM = NativeModules as Record<string, unknown>;
const settle = () => new Promise((r) => setTimeout(r, 0));
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaPower; (Platform as { OS: string }).OS = os; });

it('with no module nothing is told and nothing throws', async () => {
  const seen: boolean[] = [];
  const off = Power.subscribe((v) => seen.push(v));
  await settle(); off();
  expect(seen).toEqual([]);
});

it('tells the state now, then each change, until it is let go', async () => {
  NM.KokonadaPower = { isPowerSave: async () => false };
  const seen: boolean[] = [];
  const off = Power.subscribe((v) => seen.push(v));
  await settle();
  DeviceEventEmitter.emit('powerSaveChanged', { on: true });
  off();
  DeviceEventEmitter.emit('powerSaveChanged', { on: false });
  expect(seen).toEqual([false, true]);
});

it('a change that came before the first answer wins; a failed or odd answer tells nothing', async () => {
  let answer!: (v: unknown) => void;
  NM.KokonadaPower = { isPowerSave: () => new Promise((r) => { answer = r; }) };
  const seen: boolean[] = [];
  Power.subscribe((v) => seen.push(v));
  await settle();
  DeviceEventEmitter.emit('powerSaveChanged', { on: true });
  answer(false); await settle();
  expect(seen).toEqual([true]);
  NM.KokonadaPower = { isPowerSave: async () => { throw new Error('x'); } };
  Power.subscribe((v) => seen.push(v));
  NM.KokonadaPower = { isPowerSave: async () => 'yes' };
  Power.subscribe((v) => seen.push(v));
  await settle();
  expect(seen).toEqual([true]);
});
