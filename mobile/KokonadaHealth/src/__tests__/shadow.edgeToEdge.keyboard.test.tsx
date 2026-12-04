// RA-2 (PR349_resilience_ship_90a2acb) and RA-15 (PR349_resilience_delta_9f45382): on API 26–34 the window
// metrics RN reports leave out the nav bar (DisplayMetricsHolder.kt:76), while the edge-to-edge root reaches the
// bottom of the screen. The overlap must be measured against the root frame (frame.y + frame.height), never the
// window. The window is set to frame − nav bar through Dimensions (what useWindowDimensions reads), and a probe
// proves the override took, so a window-based overlap would read 252 here, not 300.
import React from 'react';
import { DeviceEventEmitter, Dimensions, useWindowDimensions } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SystemInsetsRoot } from '../app/SystemInsetsRoot';
import { useSystemInsets, type SystemInsets } from '../design/v2/insets/systemInsets';

const SCREEN_H = 844; const NAV = 48; const IME = 300;
let read: SystemInsets | undefined;
let windowHeight: number | undefined;
function Probe() {
  read = useSystemInsets();
  windowHeight = useWindowDimensions().height;
  return null;
}

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
afterEach(() => {
  ReactTestRenderer.act(() => { Dimensions.set(original); });
  read = undefined;
  windowHeight = undefined;
});

async function showKeyboardOver(frame: { y: number; height: number }) {
  // The window RN reports: the screen minus the nav bar (what displayMetrics gives on API 26–34).
  ReactTestRenderer.act(() => {
    Dimensions.set({ window: { ...original.window, height: SCREEN_H - NAV }, screen: { ...original.screen, height: SCREEN_H } });
  });
  const metrics = { frame: { x: 0, y: frame.y, width: 390, height: frame.height }, insets: { top: 24, left: 0, right: 0, bottom: NAV } };
  let r!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    r = ReactTestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><SystemInsetsRoot face="dark"><Probe /></SystemInsetsRoot></SafeAreaProvider>);
  });
  const rootBottom = frame.y + frame.height;
  await ReactTestRenderer.act(async () => {
    DeviceEventEmitter.emit('keyboardDidShow', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: rootBottom - IME, width: 390, height: IME - NAV } });
  });
  return { r, rootBottom };
}

async function close(r: ReactTestRenderer.ReactTestRenderer, rootBottom: number) {
  await ReactTestRenderer.act(async () => {
    DeviceEventEmitter.emit('keyboardDidHide', { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY: rootBottom, width: 390, height: 0 } });
    r.unmount();
  });
}

it('RA-2/RA-15: keyboard is the part of the edge-to-edge root the IME covers, when window metrics exclude the nav bar', async () => {
  const { r, rootBottom } = await showKeyboardOver({ y: 0, height: SCREEN_H });
  try {
    expect(windowHeight).toBe(SCREEN_H - NAV); // the override reached useWindowDimensions
    expect(read?.keyboard).toBe(IME);
  } finally {
    await close(r, rootBottom);
  }
});

it('RA-15: the root bottom includes frame.y (a root that starts 24 dp down still ends where the IME measures from)', async () => {
  const { r, rootBottom } = await showKeyboardOver({ y: 24, height: SCREEN_H - 24 });
  try {
    expect(rootBottom).toBe(SCREEN_H);
    expect(read?.keyboard).toBe(IME); // dropping frame.y would read 276
  } finally {
    await close(r, rootBottom);
  }
});
