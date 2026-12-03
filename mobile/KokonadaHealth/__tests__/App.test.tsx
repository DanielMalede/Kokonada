/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

// App's job is now pure COMPOSITION: it wraps the provider stack (gesture root, Redux,
// SafeArea, the system-insets root) around the AppFlow route machine. The boot/route behaviour it used to
// own (startApp + BootSplash hand-off + the auth gate) moved into AppFlow and is pinned in
// src/navigation/__tests__/AppFlow.test.tsx. Here we only assert App mounts AppFlow inside
// the providers without crashing.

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
// SafeAreaProvider gates its children on a native layout measurement that never fires in
// the headless renderer; pass children through so the composition is observable, and record the
// initial metrics it was given. initialWindowMetrics stands in for the native module's constant.
const mockProviderProps: Array<Record<string, unknown>> = [];
jest.mock('react-native-safe-area-context', () => ({
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 31, left: 0, right: 0, bottom: 17 } },
  SafeAreaProvider: ({ children, ...props }: { children: React.ReactNode }) => {
    mockProviderProps.push(props);
    return children;
  },
  useSafeAreaInsets: () => ({ top: 31, left: 0, right: 0, bottom: 17 }),
}));

import App from '../App';
const { initialWindowMetrics } = jest.requireMock('react-native-safe-area-context');

test('composes the provider stack and mounts AppFlow', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  expect(tree.root.findAll((n) => n.props?.testID === 'app-flow').length).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});

test('SafeAreaProvider starts from initialWindowMetrics, so the first frame has its insets (no blank gate, no jump)', async () => {
  mockProviderProps.length = 0;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  expect(mockProviderProps.length).toBeGreaterThan(0);
  expect(mockProviderProps[0].initialMetrics).toBe(initialWindowMetrics);
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});

test('AppFlow reads the system insets from the one SystemInsetsRoot above it', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  const flow = tree.root.find((n) => n.props?.testID === 'app-flow');
  expect(flow.props.insets).toEqual({ top: 31, bottom: 17, start: 0, end: 0, keyboard: 0 });
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});
