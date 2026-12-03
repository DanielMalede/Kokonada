// RA-2 (PR349_resilience_ship_90a2acb): on API 26–34 the window metrics RN reports leave out the nav bar
// (DisplayMetricsHolder.kt:76), while the edge-to-edge root reaches the bottom of the screen. The overlap must be
// measured against the root frame.
import React from 'react';
import * as RN from 'react-native';
import { DeviceEventEmitter } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SystemInsetsRoot } from '../app/SystemInsetsRoot';
import { useSystemInsets, type SystemInsets } from '../design/v2/insets/systemInsets';

const FRAME_H = 844; const NAV = 48;
const METRICS = { frame: { x: 0, y: 0, width: 390, height: FRAME_H }, insets: { top: 24, left: 0, right: 0, bottom: NAV } };
let read: SystemInsets | undefined;
function Probe() { read = useSystemInsets(); return null; }

afterEach(() => { jest.restoreAllMocks(); read = undefined; });

it('RA-2: keyboard is the part of the edge-to-edge root the IME covers, even when window metrics exclude the nav bar', async () => {
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 390, height: FRAME_H - NAV, scale: 2, fontScale: 1 });
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<SafeAreaProvider initialMetrics={METRICS}><SystemInsetsRoot face="dark"><Probe /></SystemInsetsRoot></SafeAreaProvider>);
  });
  try {
    const keyboardTop = FRAME_H - 300; // the IME covers the bottom 300 dp of the screen
    await ReactTestRenderer.act(async () => {
      DeviceEventEmitter.emit('keyboardDidShow', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: keyboardTop, width: 390, height: 300 - NAV } });
    });
    expect(read?.keyboard).toBe(300);
  } finally {
    await ReactTestRenderer.act(async () => {
      DeviceEventEmitter.emit('keyboardDidHide', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: FRAME_H, width: 390, height: 0 } });
      r.unmount();
    });
  }
});
