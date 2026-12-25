// The phone's own connection state (MB-548): with no Kotlin module nothing is claimed; with one, its answers pass as they are.
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import * as Connectivity from '../connectivity';

const NM = NativeModules as Record<string, unknown>;
const settle = () => new Promise((r) => setTimeout(r, 0));
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
afterEach(() => { delete NM.KokonadaConnectivity; (Platform as { OS: string }).OS = os; });

it('with no module nothing is told and nothing throws', async () => {
  const seen: boolean[] = [];
  const off = Connectivity.subscribe((v) => seen.push(v));
  await settle(); off();
  expect(seen).toEqual([]);
});

it('tells the state now, then each change, until it is let go', async () => {
  NM.KokonadaConnectivity = { isOnline: async () => false };
  const seen: boolean[] = [];
  const off = Connectivity.subscribe((v) => seen.push(v));
  await settle();
  DeviceEventEmitter.emit('connectivityChanged', { online: true });
  off();
  DeviceEventEmitter.emit('connectivityChanged', { online: false });
  expect(seen).toEqual([false, true]);
});

it('a change that came before the first answer wins; a failed or odd answer tells nothing', async () => {
  let answer!: (v: unknown) => void;
  NM.KokonadaConnectivity = { isOnline: () => new Promise((r) => { answer = r; }) };
  const seen: boolean[] = [];
  Connectivity.subscribe((v) => seen.push(v));
  await settle();
  DeviceEventEmitter.emit('connectivityChanged', { online: true });
  answer(false); await settle();
  expect(seen).toEqual([true]);
  NM.KokonadaConnectivity = { isOnline: async () => { throw new Error('x'); } };
  Connectivity.subscribe((v) => seen.push(v));
  NM.KokonadaConnectivity = { isOnline: async () => 'yes' };
  Connectivity.subscribe((v) => seen.push(v));
  await settle();
  expect(seen).toEqual([true]);
});

// UI-1159: Android's own flag for a network with a sign-in page, as the module reports it. Anything else is "cannot tell" (null),
// never a guess: the down screen draws its captive-portal variant only on a true.
describe('captivePortal', () => {
  it('with no module, or a module without the method, it cannot tell', async () => {
    expect(await Connectivity.captivePortal()).toBeNull();
    NM.KokonadaConnectivity = { isOnline: async () => false };
    expect(await Connectivity.captivePortal()).toBeNull();
  });
  it('passes the module\'s true and false as they are', async () => {
    NM.KokonadaConnectivity = { isCaptivePortal: async () => true };
    expect(await Connectivity.captivePortal()).toBe(true);
    NM.KokonadaConnectivity = { isCaptivePortal: async () => false };
    expect(await Connectivity.captivePortal()).toBe(false);
  });
  it('a failed or odd answer cannot tell', async () => {
    NM.KokonadaConnectivity = { isCaptivePortal: async () => { throw new Error('x'); } };
    expect(await Connectivity.captivePortal()).toBeNull();
    NM.KokonadaConnectivity = { isCaptivePortal: async () => 'yes' };
    expect(await Connectivity.captivePortal()).toBeNull();
  });
});
