import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { installPlatformFakes, type PlatformFakes } from '../../../../testing/platform';
import { fakeShell, focusSource, ShellHarness } from '../../__tests__/__fixtures__/harness';
import { createChromeRectsSource } from '../ChromeHost';
import { MainTabs } from '../MainTabs';
import type { PageRoute, TabName } from '../contract';

// E2E #92-95 (test build 3941e95): Android back on the Body or Archive tab left the app instead of returning
// to Session. Back on a non-home tab goes to Session first; only back on Session exits. A pushed screen over
// main (main unfocused) and the screens' own handlers (registered later, so asked first) keep their say.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return { __esModule: true, default: { View: RNView }, View: RNView, useSharedValue: (v: number) => ({ value: v }), useAnimatedStyle: (fn: () => object) => fn(), withTiming: (v: number) => v, Easing: { bezier: () => (t: number) => t } };
});

const route = (tab: TabName): PageRoute => ({ name: `P.${tab}` as never, group: 'tabs', tab, component: () => null, regulatedKeys: [] });
const Page = () => null;
const tabs = { session: { route: route('session'), component: Page }, body: { route: route('body'), component: Page }, archive: { route: route('archive'), component: Page } };

describe('P1 · MainTabs hardware back', () => {
  let platform: PlatformFakes;
  let tree: ReactTestRenderer.ReactTestRenderer | null = null;
  beforeEach(() => { platform = installPlatformFakes(); });
  afterEach(async () => {
    await act(async () => { tree?.unmount(); });
    tree = null;
    platform.restore();
  });

  const mount = async (initialTab: TabName, focus = focusSource(true)) => {
    await act(async () => {
      tree = ReactTestRenderer.create(
        <ShellHarness shell={fakeShell()} focused={focus}>
          <MainTabs tabs={tabs} focus={focus} onAvatar={() => {}} linkNotice={false} onLinkDismiss={() => {}} rects={createChromeRectsSource()} initialTab={initialTab} />
        </ShellHarness>,
      );
    });
    return focus;
  };
  const shown = () => (['session', 'body', 'archive'] as const).filter((t) => tree!.root.findAll((n) => n.props.testID === `tab.${t}` && n.props.pointerEvents === 'auto').length > 0);

  it('back on Archive returns to Session and does not exit; back on Session exits', async () => {
    await mount('archive');
    expect(shown()).toEqual(['archive']);
    let pressed = false;
    await act(async () => { pressed = platform.backHandler.press(); });
    expect(pressed).toBe(true);
    expect(shown()).toEqual(['session']);
    expect(platform.backHandler.exits()).toBe(0);
    await act(async () => { pressed = platform.backHandler.press(); });
    expect(pressed).toBe(false);
    expect(platform.backHandler.exits()).toBe(1);
  });

  it('back on Body returns to Session', async () => {
    await mount('body');
    await act(async () => { platform.backHandler.press(); });
    expect(shown()).toEqual(['session']);
  });

  it('while a pushed screen covers main, back is not taken (the navigator pops it)', async () => {
    const focus = await mount('body');
    await act(async () => { focus.set(false); });
    let pressed = true;
    await act(async () => { pressed = platform.backHandler.press(); });
    expect(pressed).toBe(false);
    expect(shown()).toEqual(['body']);
  });

  it('the listener is gone after unmount', async () => {
    await mount('body');
    await act(async () => { tree!.unmount(); });
    tree = null;
    expect(platform.backHandler.press()).toBe(false);
  });
});
