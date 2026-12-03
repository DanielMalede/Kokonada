// UI-528 T2: the app's one inset adapter. It measures the window once (safe-area-context for the bars and
// the cutout, the Keyboard events for the IME) and provides the v2 port; it also turns the system-bar
// icons with the face. Driven through the real SafeAreaProvider and RN's real Keyboard emitter.

import React from 'react';
import * as RN from 'react-native';
import { DeviceEventEmitter, Dimensions, I18nManager, StatusBar } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SystemInsetsRoot } from '../SystemInsetsRoot';
import { useSystemInsets, type SystemInsets } from '../../design/v2/insets/systemInsets';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 5, right: 9, bottom: 48 } };

let read: SystemInsets | undefined;
function Probe() {
  read = useSystemInsets();
  return null;
}

const tree = (face: 'light' | 'dark' = 'dark') => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <SystemInsetsRoot face={face}><Probe /></SystemInsetsRoot>
  </SafeAreaProvider>
);

async function mount(face: 'light' | 'dark' = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { r = ReactTestRenderer.create(tree(face)); });
  return r;
}

const keyboard = (event: 'keyboardDidShow' | 'keyboardDidHide', screenY: number) =>
  ReactTestRenderer.act(async () => {
    DeviceEventEmitter.emit(event, {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: { screenX: 0, screenY, width: 390, height: Math.max(0, Dimensions.get('window').height - screenY) },
    });
  });

let live: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(async () => {
  for (const r of live) { await ReactTestRenderer.act(async () => { r.unmount(); }); }
  live = [];
  read = undefined;
  jest.restoreAllMocks();
});

describe('SystemInsetsRoot', () => {
  it('provides the safe-area insets of the window it measures, with no keyboard', async () => {
    live.push(await mount());
    expect(read).toEqual({ top: 24, bottom: 48, start: 5, end: 9, keyboard: 0 });
  });

  it('maps left and right to end and start under RTL', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    live.push(await mount());
    expect(read).toEqual({ top: 24, bottom: 48, start: 9, end: 5, keyboard: 0 });
  });

  it('keyboardDidShow sets keyboard to the overlap with the window; keyboardDidHide sets 0', async () => {
    live.push(await mount());
    const windowHeight = Dimensions.get('window').height;
    await keyboard('keyboardDidShow', windowHeight - 300);
    expect(read?.keyboard).toBe(300);
    await keyboard('keyboardDidHide', windowHeight);
    expect(read?.keyboard).toBe(0);
  });

  it('stops listening to the keyboard once unmounted', async () => {
    const r = await mount();
    const before = DeviceEventEmitter.listenerCount('keyboardDidShow');
    await ReactTestRenderer.act(async () => { r.unmount(); });
    expect(DeviceEventEmitter.listenerCount('keyboardDidShow')).toBe(before - 1);
  });

  it('sets dark status-bar icons on the light face and light icons on the dark face, once per change', async () => {
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    const r = await mount('light');
    live.push(r);
    expect(setBarStyle.mock.calls.map((c) => c[0])).toEqual(['dark-content']);
    await ReactTestRenderer.act(async () => { r.update(tree('light')); });
    expect(setBarStyle).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => { r.update(tree('dark')); });
    expect(setBarStyle.mock.calls.map((c) => c[0])).toEqual(['dark-content', 'light-content']);
  });

  it.each([
    ['light', 'dark-content'],
    ['dark', 'light-content'],
    [null, 'light-content'], // DEC-034: a phone that reports no display mode reads as the dark face
  ] as const)('with no forced face it follows the phone: scheme %s sets %s', async (scheme, style) => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue(scheme as never);
    const setBarStyle = jest.spyOn(StatusBar, 'setBarStyle');
    await ReactTestRenderer.act(async () => {
      live.push(ReactTestRenderer.create(
        <SafeAreaProvider initialMetrics={METRICS}><SystemInsetsRoot><Probe /></SystemInsetsRoot></SafeAreaProvider>,
      ));
    });
    expect(setBarStyle.mock.calls.map((c) => c[0])).toEqual([style]);
  });
});
