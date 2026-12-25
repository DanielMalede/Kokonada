/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

// App's job is pure COMPOSITION: it wraps the provider stack (gesture root, Redux, SafeArea, the system-insets root)
// around one app: the v2 route machine (AppFlow, pinned in src/navigation/__tests__/AppFlow.test.tsx) while
// PEBBLE_APP_ENABLED is off, which is the shipped main build, or the v3 mount site (PebbleEntry) while it is on (MB-441).
// Here we assert each one mounts inside the providers with the initial window metrics, and that the v3 tree, which is the
// real one, leaves no timer behind when it goes.
const mockFlags = { PEBBLE_APP_ENABLED: false, EMAIL_ACCOUNTS_ENABLED: false };
jest.mock('../src/app/flags', () => mockFlags);

// AppFlow's stand-in reads the v2 inset port, so it proves SystemInsetsRoot sits above it.
jest.mock('../src/navigation/AppFlow', () => {
  const { useSystemInsets: read } = jest.requireActual('../src/design/v2/insets/systemInsets');
  const { createElement } = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  return {
    AppFlow: () => {
      const insets = read();
      return createElement(MockView, { testID: 'app-flow', insets });
    },
  };
});
// The real PebbleEntry, with a probe of the same inset port beside it.
jest.mock('../src/app/PebbleEntry', () => {
  const real = jest.requireActual('../src/app/PebbleEntry');
  const { useSystemInsets: read } = jest.requireActual('../src/design/v2/insets/systemInsets');
  const { createElement, Fragment } = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  return { ...real, PebbleEntry: () => createElement(Fragment, null, createElement(MockView, { testID: 'pebble-entry', insets: read() }), createElement(real.PebbleEntry)) };
});
// The REAL safe-area-context (RA-7, PR349_resilience_ship_90a2acb): only the native module's constant
// initialWindowMetrics is replaced, with values nothing else in this render could produce. The real
// SafeAreaProvider gates its children until a native layout event, which never fires headless, so the app
// renders on the first act only if App hands it these initial metrics.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 31, left: 3, right: 5, bottom: 17 } },
}));

// Required after mockFlags exists (an import is hoisted above it).
const App = require('../App').default as React.ComponentType;

const INSETS = { top: 31, bottom: 17, start: 3, end: 5, keyboard: 0 };
const create = async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  return { tree, ids: (id: string) => tree.root.findAll((n) => n.props?.testID === id) };
};

// Whatever a failed expectation leaves mounted goes here, so its clocks never outlive the test.
let mounted: ReactTestRenderer.ReactTestRenderer | null = null;
afterEach(async () => {
  const tree = mounted;
  mounted = null;
  if (tree) await ReactTestRenderer.act(async () => { tree.unmount(); });
  mockFlags.PEBBLE_APP_ENABLED = false;
  jest.useRealTimers();
});

test('flag off: AppFlow renders on the first act with the initial window metrics, through the one SystemInsetsRoot', async () => {
  const { tree, ids } = await create();
  mounted = tree;
  const flows = ids('app-flow');
  expect(flows.length).toBeGreaterThan(0);
  expect(flows[0].props.insets).toEqual(INSETS);
  expect(ids('pebble-entry')).toHaveLength(0);
});

test('flag on: the v3 entry with the same metrics and no v2 screen; every timer it started stops when it goes', async () => {
  jest.useFakeTimers();
  mockFlags.PEBBLE_APP_ENABLED = true;
  const { tree, ids } = await create();
  mounted = tree;
  expect(ids('pebble-entry')[0].props.insets).toEqual(INSETS);
  await ReactTestRenderer.act(async () => { await jest.advanceTimersByTimeAsync(400); });
  // The stored session was read (there is none): the v3 splash is up, with its clocks running.
  expect(JSON.stringify(tree.toJSON())).toContain('נושמים פעם אחת, ואז ממשיכים');
  expect(ids('app-flow')).toHaveLength(0);
  expect(jest.getTimerCount()).toBeGreaterThan(0);
  mounted = null;
  await ReactTestRenderer.act(async () => { tree.unmount(); });
  await jest.advanceTimersByTimeAsync(50); // React's own scheduler
  expect(jest.getTimerCount()).toBe(0);
});
