/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

// App's job is now pure COMPOSITION: it wraps the provider stack (gesture root, Redux,
// SafeArea, the system-insets root) around the AppFlow route machine. The boot/route behaviour it used to
// own (startApp + BootSplash hand-off + the auth gate) moved into AppFlow and is pinned in
// src/navigation/__tests__/AppFlow.test.tsx. Here we assert App mounts AppFlow inside the providers.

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
// The REAL safe-area-context (RA-7, PR349_resilience_ship_90a2acb): only the native module's constant
// initialWindowMetrics is replaced, with values nothing else in this render could produce. The real
// SafeAreaProvider gates its children until a native layout event, which never fires headless, so AppFlow
// renders on the first act only if App hands it these initial metrics.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 31, left: 3, right: 5, bottom: 17 } },
}));

import App from '../App';

test('AppFlow renders on the first act with the initial window metrics, through the one SystemInsetsRoot', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  const flows = tree.root.findAll((n) => n.props?.testID === 'app-flow');
  expect(flows.length).toBeGreaterThan(0);
  expect(flows[0].props.insets).toEqual({ top: 31, bottom: 17, start: 3, end: 5, keyboard: 0 });
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});
