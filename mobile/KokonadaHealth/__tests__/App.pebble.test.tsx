/**
 * @format
 */
// PEBBLE_APP_ENABLED decides what App mounts inside the same provider shell: on, the v3 mount site (PebbleEntry) with
// the v2 flow as its fallback; off, the v2 flow alone, exactly as before. The mount site's own behaviour is pinned in
// src/app/__tests__/PebbleEntry.test.tsx.
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

// P13: a failure anywhere under the root (the store, the fonts, the canvas) shows the crash screen, never a white one.
let mockBroken = false;
const mockFlags = { PEBBLE_APP_ENABLED: false, EMAIL_ACCOUNTS_ENABLED: false };
jest.mock('../src/app/flags', () => mockFlags);
jest.mock('../src/navigation/AppFlow', () => {
  const { useSystemInsets: read } = jest.requireActual('../src/design/v2/insets/systemInsets');
  const { createElement } = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  return { AppFlow: () => createElement(MockView, { testID: 'app-flow', insets: read() }) };
});
jest.mock('../src/app/PebbleEntry', () => {
  const { createElement } = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  return { PebbleEntry: ({ fallback }: { fallback: unknown }) => {
    if (mockBroken) throw new Error('boom');
    return createElement(MockView, { testID: 'pebble-entry' }, fallback);
  } };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 31, left: 3, right: 5, bottom: 17 } },
}));

// Required after mockFlags exists (an import is hoisted above it).
const App = require('../App').default as React.ComponentType;

async function mount() {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  const ids = (id: string) => tree.root.findAll((n) => n.props?.testID === id && typeof n.type !== 'string');
  return { tree, ids };
}

test('off: the v2 flow alone, no v3 mount', async () => {
  mockFlags.PEBBLE_APP_ENABLED = false;
  const { tree, ids } = await mount();
  expect(ids('pebble-entry')).toHaveLength(0);
  expect(ids('app-flow').length).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});

test('on: the v3 mount site, with the v2 flow as its fallback, inside the same inset shell', async () => {
  mockFlags.PEBBLE_APP_ENABLED = true;
  const { tree, ids } = await mount();
  expect(ids('pebble-entry').length).toBeGreaterThan(0);
  const flow = ids('app-flow')[0];
  expect(flow.props.insets).toEqual({ top: 31, bottom: 17, start: 3, end: 5, keyboard: 0 });
  await ReactTestRenderer.act(async () => { tree.unmount(); });
  mockFlags.PEBBLE_APP_ENABLED = false;
});

test('a failure under the root shows the crash screen, and "reopen" mounts the app again', async () => {
  mockFlags.PEBBLE_APP_ENABLED = true;
  mockBroken = true;
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { tree, ids } = await mount();
  expect(ids('pebble-entry')).toHaveLength(0);
  const crash = tree.root.findAll((n) => typeof n.type !== 'string' && typeof n.props?.onReopen === 'function')[0];
  expect(crash).toBeDefined();
  mockBroken = false;
  await ReactTestRenderer.act(async () => { crash.props.onReopen(); });
  expect(ids('pebble-entry').length).toBeGreaterThan(0);
  quiet.mockRestore();
  await ReactTestRenderer.act(async () => { tree.unmount(); });
  mockFlags.PEBBLE_APP_ENABLED = false;
});
