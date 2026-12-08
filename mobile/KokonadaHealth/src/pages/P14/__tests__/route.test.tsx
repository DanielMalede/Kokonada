import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { PageRoute } from '../../P1/navigation/contract';

// B3 P14 charter §1 (P14-D), §8 (QA-103), RA-123: P14's two pushed routes, their regulated keys derived from
// copy/keys.ts, the notices loaded only when P14.licences opens, and the licences route pushed and popped 50 times
// over the real native stack.

// 50 pushes and pops over the real stack, with a cold transform of the notices module on the first push
const PUSH_POP_TIMEOUT_MS = 60000;
const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

let noticesLoaded = 0;
jest.doMock('../licences/notices.generated', () => {
  noticesLoaded += 1;
  return jest.requireActual('../licences/notices.generated');
});

// required after the mock, so the counter sees the route's own load
const { ROUTES } = require('../route') as { ROUTES: readonly PageRoute[] };
const { P14_ABOUT_REGULATED_KEYS } = require('../copy/keys') as typeof import('../copy/keys');
const { mountP14 } = require('./__fixtures__/harness') as typeof import('./__fixtures__/harness');

describe('P14 routes', () => {
  it('declares P14.about and P14.licences in the pushed group, with their regulated keys from copy/keys.ts', () => {
    expect(ROUTES.map((r) => [r.name as string, r.group])).toEqual([
      ['P14.about', 'pushed'],
      ['P14.licences', 'pushed'],
    ]);
    expect(ROUTES[0].regulatedKeys).toBe(P14_ABOUT_REGULATED_KEYS);
    expect(ROUTES[1].regulatedKeys).toEqual([]);
  });

  it('the notices load only when P14.licences opens; P14.licences pushes and pops 50 times over the native stack', async () => {
    const Stack = createNativeStackNavigator();
    const nav = createNavigationContainerRef<Record<string, undefined>>();
    const view = mountP14(
      <SafeAreaProvider initialMetrics={metrics}>
        <NavigationContainer ref={nav}>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {ROUTES.map((r) => (
              <Stack.Screen key={r.name} name={r.name} component={r.component} />
            ))}
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>,
    );
    await act(async () => {});
    expect(nav.getCurrentRoute()?.name).toBe('P14.about');
    expect(noticesLoaded).toBe(0);

    for (let i = 0; i < 50; i += 1) {
      await act(async () => view.press('about.licences'));
      expect(nav.getCurrentRoute()?.name).toBe('P14.licences');
      await act(async () => view.press('licences.topBar.back'));
      expect(nav.getCurrentRoute()?.name).toBe('P14.about');
    }
    expect(noticesLoaded).toBe(1);
    view.unmount();
  }, PUSH_POP_TIMEOUT_MS);
});
