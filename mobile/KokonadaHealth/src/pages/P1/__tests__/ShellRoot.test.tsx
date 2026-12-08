import React from 'react';
import { Text, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShellRoot } from '../ShellRoot';
import { createBootStore } from '../boot/useBoot';
import { ROUTES } from '../route';
import { fakeShell } from './__fixtures__/harness';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { createAppCopyPort } from '../copy/appCopy';
import { useScreenFocus } from '../navigation/useScreenFocus';
import type { PageRoute, StripPlacement } from '../navigation/contract';

// ShellRoot over a real NavigationContainer and native stack: the machine's route decides the screen,
// P1's own routes draw the age step, main draws the tabs and their chrome, and the strip slot holds the
// injected strip on main only.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return { __esModule: true, default: { View: RNView }, View: RNView, useSharedValue: (v: number) => ({ value: v }), useAnimatedStyle: (fn: () => object) => fn(), withTiming: (v: number) => v, Easing: { bezier: () => (t: number) => t } };
});

const UID = 'c'.repeat(24);
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const COPY = createAppCopyPort({ mode: 'strict' });

function SessionTab() {
  const focused = useScreenFocus();
  return <View testID="tab.session.page"><Text testID="tab.session.focus">{focused ? 'focused' : 'blurred'}</Text></View>;
}
const SignInStandIn = () => <View testID="signIn.standIn" />;
const Strip = ({ placement }: { placement: StripPlacement }) => <View testID={`strip.${placement}`} />;

const TABLE: PageRoute[] = [
  ...ROUTES,
  { name: 'P2.session' as never, group: 'tabs', tab: 'session', component: SessionTab, regulatedKeys: [] },
];

async function mount() {
  const store = createBootStore();
  const shell = fakeShell({ nowPlaying: { Strip }, splash: { hide: () => { hides.push(1); } } });
  const hides: number[] = [];
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={COPY}>
            <SystemInsetsContext.Provider value={{ top: 24, bottom: 16, start: 0, end: 0, keyboard: 0 }}>
              <ShellRoot
                ports={shell.ports}
                routes={TABLE}
                store={store}
                fallbacks={{ signIn: SignInStandIn }}
                language="en"
                script="latin"
                privacy={{ url: 'https://example.org/privacy/', label: 'Privacy policy' }}
                privacyContact={null}
                openURL={async () => {}}
                subscribeLinks={() => () => {}}
                bootDeadlineMs={60_000}
              />
            </SystemInsetsContext.Provider>
          </CopyProvider>
        </DirectionProvider>
      </SafeAreaProvider>,
    );
  });
  return { tree, store, shell, hides };
}

const has = (tree: ReactTestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props.testID === id).length > 0;

describe('P1 · ShellRoot', () => {
  let mounted: ReactTestRenderer.ReactTestRenderer | null = null;
  afterEach(async () => { await act(async () => { mounted?.unmount(); }); mounted = null; });

  it('reading shows the ground; a signed-out read shows the age ask; the splash hides once', async () => {
    const { tree, store, hides } = await mount();
    mounted = tree;
    expect(has(tree, 'boot.frame')).toBe(true);
    expect(hides).toEqual([]);
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }); });
    expect(has(tree, 'age.frame')).toBe(true);
    expect(hides).toEqual([1]);
    expect(has(tree, 'strip.tabs')).toBe(false);
  });

  it('a pass shows sign-in (a stand-in until P11 lands); a block shows the blocked page', async () => {
    const { tree, store } = await mount();
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }); });
    await act(async () => { store.dispatch({ type: 'AGE_PASSED', attestation: { over16: true, on: '2026-12-08' } }); });
    expect(has(tree, 'signIn.standIn')).toBe(true);
    await act(async () => { store.dispatch({ type: 'PRE_SIGNIN_EXIT', cause: 'back' }); });
    await act(async () => { store.dispatch({ type: 'AGE_BLOCKED' }); });
    expect(has(tree, 'ageBlocked.frame')).toBe(true);
  });

  it('main draws the tabs with their chrome and the injected strip; the session tab is focused', async () => {
    const { tree, store } = await mount();
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    expect(has(tree, 'chrome.nav')).toBe(true);
    expect(has(tree, 'chrome.avatar')).toBe(true);
    expect(has(tree, 'strip.tabs')).toBe(true);
    expect(tree.root.find((n) => n.props.testID === 'tab.session.focus' && typeof n.type === 'string').props.children).toBe('focused');
  });

  it('an end holds the ground, then the age ask with the notice', async () => {
    const { tree, store } = await mount();
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    await act(async () => { store.dispatch({ type: 'ENDED', reason: 'sessionEnded', epoch: 1 }); });
    expect(has(tree, 'boot.frame')).toBe(true);
    await act(async () => { store.dispatch({ type: 'TEARDOWN_DONE', epoch: 1 }); });
    expect(has(tree, 'age.notice')).toBe(true);
  });
});
