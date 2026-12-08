/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as fs from 'fs';
import * as path from 'path';

// The design-v2 test build (own:v2-test-build): App is the composition root's host and nothing else. AppRoot
// owns the provider stack, the ignition and P1's shell (pinned in src/app/__tests__/AppRoot.test.tsx); here
// App must mount exactly one AppRoot, and v1's AppFlow must no longer be reached from the release entry.

const mounts: unknown[] = [];
jest.mock('../src/app/AppRoot', () => {
  const { createElement } = jest.requireActual('react');
  const { View: MockView } = jest.requireActual('react-native');
  return {
    AppRoot: (props: unknown) => {
      mounts.push(props);
      return createElement(MockView, { testID: 'app-root' });
    },
  };
});

import App from '../App';

test('App mounts exactly one AppRoot', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<App />); });
  expect(tree.root.findAll((n) => n.props?.testID === 'app-root' && typeof n.type === 'string')).toHaveLength(1);
  expect(mounts.length).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => { tree.unmount(); });
});

test('App.tsx imports the composition root, never v1 AppFlow', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  expect(src).toMatch(/from '\.\/src\/app\/AppRoot'/);
  expect(src).not.toMatch(/AppFlow'/);
});
