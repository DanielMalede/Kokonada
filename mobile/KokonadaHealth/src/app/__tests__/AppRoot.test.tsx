/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { AppRoot } from '../AppRoot';
import { applyScreens, type AppComposition, type ShellNavigation, type ShellServices } from '../composition';
import { createBootStore, type BootStore } from '../../pages/P1/boot/useBoot';
import { ROUTES as P1_ROUTES } from '../../pages/P1/route';
import { fakeShell } from '../../pages/P1/__tests__/__fixtures__/harness';
import { moduleSpecifiers, readSource } from '../../testing/guards/sourceFiles';
import { APP_ROOT } from '../../testing/guards/productionImports';
import type { PageRoute, StripPlacement } from '../../pages/P1/navigation/contract';
import type { SignInPort } from '../ports/signIn';
import { useCopy } from '../../design/v2/copy/useCopy';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot';

// The composition root (B1 P1 charter §1 src/app/__tests__): AppRoot over fake services draws the
// machine's route, the boot stand-ins work on the services, the integrator's screens replace a route's
// component, the strip invariant holds (P1-L B: every main-group route without showsNowPlaying mounts the
// injected strip), and the real route table's closure reaches no lab path.

jest.mock('react-native-reanimated', () => {
  const RNView = require('react-native').View;
  return { __esModule: true, default: { View: RNView }, View: RNView, useSharedValue: (v: number) => ({ value: v }), useAnimatedStyle: (fn: () => object) => fn(), withTiming: (v: number) => v, Easing: { bezier: () => (t: number) => t } };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } },
}));
jest.mock('../../experience/playback/AppLifecycle', () => ({ AppLifecycle: () => null }));
// The faces are Metro assets (.ttf), which jest cannot load; the test renders with typefaces off.
// src/legal/terms.ts is P11's (another lane); the services here are fakes, so its module is a stand-in.
jest.mock('../../legal/terms.ts', () => ({ exchangeSendsFor: () => ({}) }), { virtual: true });
jest.mock('../../design/v2FaceSources', () => ({ V2_FACE_SOURCES: {} }));

const UID = 'a'.repeat(24);
const Strip = ({ placement }: { placement: StripPlacement }) => <View testID={`strip.${placement}`} />;
const Pushed = () => <View testID="page.pushed" />;
const Playing = () => <View testID="page.playing" />;
const Tab = () => <View testID="page.tab" />;

function fakeServices(store: BootStore, navigation: ShellNavigation) {
  const starts: string[] = [];
  const signIn: SignInPort = { start: async ({ language }) => { starts.push(language); return { type: 'refused' }; }, busy: () => false, waitUntil: () => null, subscribe: () => () => {} };
  const shell = fakeShell();
  const services: ShellServices & { ignite(): Promise<void>; starts: string[] } = {
    store,
    shell: shell.ports,
    signIn,
    onboarding: { haptics: { fire: () => {} }, flags: { markOnboardingSeen: async () => ({ ok: true }) } },
    session: { logout: async () => {}, deleteAccount: async () => ({ ok: true }) },
    navigation,
    ignite: async () => {},
    starts,
  };
  return services;
}

async function render(compose?: (s: ShellServices) => AppComposition) {
  const store = createBootStore();
  let services!: ReturnType<typeof fakeServices>;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <AppRoot
        store={store}
        typefaces={false}
        subscribeLinks={() => () => {}}
        bind={(s, n) => (services = fakeServices(s, n))}
        {...(compose ? { compose } : {})}
      />,
    );
  });
  return { tree, store, services: () => services };
}

const has = (tree: ReactTestRenderer.ReactTestRenderer, id: string) => tree.root.findAll((n) => n.props.testID === id).length > 0;

describe('AppRoot · the composition root', () => {
  let mounted: ReactTestRenderer.ReactTestRenderer | null = null;
  afterEach(async () => { await act(async () => { mounted?.unmount(); }); mounted = null; });

  it('signed out: the age ask; after a pass the sign-in stand-in starts the real port with the rendered language', async () => {
    // P1's routes alone: with P11 merged (test build) the real table's P11.signIn wins the boot route over the stand-in,
    // and needs the P11PortsContext the phase-B composition provides; this case pins the stand-in.
    const { tree, store, services } = await render(() => ({ routes: P1_ROUTES }));
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }); });
    expect(has(tree, 'age.frame')).toBe(true);
    await act(async () => { store.dispatch({ type: 'AGE_PASSED', attestation: { over16: true, on: '2026-12-08' } }); });
    const button = tree.root.find((n) => n.props.testID === 'fallback.signIn' && typeof n.props.onPress === 'function');
    await act(async () => { button.props.onPress(); });
    expect(services().starts).toEqual(['en']);
  });

  it('the integrator\'s screens replace a route\'s component; the strip shows on tabs and pushed screens, never on showsNowPlaying', async () => {
    const routes: PageRoute[] = [
      ...P1_ROUTES,
      { name: 'P90.tab' as never, group: 'tabs', tab: 'session', component: () => null, regulatedKeys: [] },
      { name: 'P90.pushed' as never, group: 'pushed', component: Pushed, regulatedKeys: [] },
      { name: 'P90.playing' as never, group: 'pushed', component: Playing, showsNowPlaying: true, regulatedKeys: [] },
    ];
    let nav!: ShellNavigation;
    const { tree, store } = await render((s) => { nav = s.navigation; return { routes, screens: { 'P90.tab': Tab }, nowPlaying: { Strip } }; });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    expect(has(tree, 'page.tab')).toBe(true);
    expect(has(tree, 'strip.tabs')).toBe(true);
    await act(async () => { nav.push('P90.pushed'); });
    expect(has(tree, 'page.pushed')).toBe(true);
    expect(has(tree, 'strip.pushed')).toBe(true);
    await act(async () => { nav.push('P90.playing'); });
    expect(has(tree, 'page.playing')).toBe(true);
    const playing = tree.root.findAll((n) => n.props.testID === 'strip.pushed' && typeof n.type === 'string');
    expect(playing.length).toBe(1); // the earlier pushed screen's own strip only
  });

  it('the gate\'s approved check is the integrator\'s (a test-build draft policy admits held keys)', async () => {
    const routes: PageRoute[] = [...P1_ROUTES, { name: 'P90.held' as never, group: 'pushed', component: Pushed, regulatedKeys: ['age.title'] }];
    let nav!: ShellNavigation;
    const { tree, store } = await render((s) => { nav = s.navigation; return { routes, gateMode: 'enforce', keyStatus: () => 'approved' }; });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    await act(async () => { nav.push('P90.held'); });
    expect(has(tree, 'page.pushed')).toBe(true);
  });

  it('a navigate to a tab route (a page leaving for the Session tab) closes the pushed screens and selects that tab', async () => {
    const Body = () => <View testID="page.body" />;
    const routes: PageRoute[] = [
      ...P1_ROUTES,
      { name: 'P90.session' as never, group: 'tabs', tab: 'session', component: Tab, regulatedKeys: [] },
      { name: 'P90.body' as never, group: 'tabs', tab: 'body', component: Body, regulatedKeys: [] },
      { name: 'P90.pushed' as never, group: 'pushed', component: Pushed, regulatedKeys: [] },
    ];
    let nav!: ShellNavigation;
    const { tree, store } = await render((s) => { nav = s.navigation; return { routes }; });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    const activeTab = () => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && n.props.testID.startsWith('tab.') && n.props.pointerEvents === 'auto').map((n) => n.props.testID);
    expect(activeTab()).toEqual(['tab.session']);
    await act(async () => { nav.push('P90.pushed'); });
    expect(has(tree, 'page.pushed')).toBe(true);
    await act(async () => { nav.push('P90.body'); });
    expect(activeTab()).toEqual(['tab.body']);
    expect(has(tree, 'page.pushed')).toBe(false);
    await act(async () => { nav.push('P90.session'); });
    expect(activeTab()).toEqual(['tab.session']);
    await act(async () => { nav.push('P90.body'); });
    expect(activeTab()).toEqual(['tab.body']); // a repeated request selects again
  });

  it('the composition wraps the copy port and the routes: a page reads the wrapped copy and the provided context', async () => {
    const Ctx = React.createContext<string | null>(null);
    const Reader = () => {
      const copy = useCopy();
      const ctx = React.useContext(Ctx);
      const r = copy.resolve('age.title' as never);
      return <View testID={`reader.${ctx}.${r.kind === 'text' ? r.text : 'held'}`} />;
    };
    const routes: PageRoute[] = [...P1_ROUTES, { name: 'P90.reader' as never, group: 'pushed', component: Reader, regulatedKeys: [] }];
    let nav!: ShellNavigation;
    const Providers = ({ children }: { children?: React.ReactNode }) => <Ctx.Provider value="ports">{children}</Ctx.Provider>;
    const { tree, store } = await render((s) => {
      nav = s.navigation;
      return { routes, Providers, wrapCopy: (base) => ({ ...base, resolve: (k: never, a?: never) => (k === 'age.title' ? { kind: 'text', text: 'Draft' } : base.resolve(k, a)) }) };
    });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    await act(async () => { nav.push('P90.reader'); });
    expect(has(tree, 'reader.ports.Draft')).toBe(true);
  });

  it('without wrapCopy the app port holds the key (the switch-off path)', async () => {
    const Reader = () => {
      const r = useCopy().resolve('age.title' as never);
      return <View testID={`reader.${r.kind}`} />;
    };
    const routes: PageRoute[] = [...P1_ROUTES, { name: 'P90.reader' as never, group: 'pushed', component: Reader, regulatedKeys: [] }];
    let nav!: ShellNavigation;
    const { tree, store } = await render((s) => { nav = s.navigation; return { routes }; });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    await act(async () => { nav.push('P90.reader'); });
    expect(has(tree, 'reader.reserved')).toBe(true);
  });

  it('heldText reaches the held slots', async () => {
    const Slot = () => <ReservedSlot kind="heldCopy" id="age.title" role="body" script="latin" lines={1} lines2x={2} />;
    const routes: PageRoute[] = [...P1_ROUTES, { name: 'P90.slot' as never, group: 'pushed', component: Slot, regulatedKeys: [] }];
    let nav!: ShellNavigation;
    const { tree, store } = await render((s) => { nav = s.navigation; return { routes, heldText: (k) => (k === 'age.title' ? 'Drafted words' : null) }; });
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 }); });
    await act(async () => { nav.push('P90.slot'); });
    expect(tree.root.findAll((n) => typeof n.type === 'string' && n.props.children === 'Drafted words').length).toBe(1);
  });

  it('applyScreens keeps every other route as it is', () => {
    const out = applyScreens(P1_ROUTES, { 'P1.age': Tab });
    expect(out[0].component).toBe(Tab);
    expect(out[1]).toBe(P1_ROUTES[1]);
  });
});

describe('no lab path in the real route table\'s closure', () => {
  const resolve = (from: string, spec: string): string | null => {
    if (!spec.startsWith('.')) return null;
    const base = path.resolve(path.dirname(from), spec);
    for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    }
    return null;
  };
  const closure = (entry: string): string[] => {
    const seen = new Set<string>();
    const stack = [entry];
    while (stack.length) {
      const file = stack.pop() as string;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const spec of moduleSpecifiers(readSource(file), file)) {
        const next = resolve(file, spec);
        if (next) stack.push(next);
      }
    }
    return [...seen].map((f) => path.relative(APP_ROOT, f).split(path.sep).join('/'));
  };

  it('routeTable.ts and AppRoot.tsx reach nothing under src/design/lab', () => {
    for (const entry of ['src/app/routeTable.ts', 'src/app/AppRoot.tsx']) {
      const files = closure(path.join(APP_ROOT, entry));
      expect(files.length).toBeGreaterThan(5);
      expect(files.filter((f) => f.startsWith('src/design/lab/'))).toEqual([]);
    }
  });

  it('P1\'s closure reaches no ports/playback.ts and no media component (the strip is injected; §1)', () => {
    const files = closure(path.join(APP_ROOT, 'src/pages/P1/ShellRoot.tsx'));
    expect(files.filter((f) => /ports\/playback|NowPlayingStrip|experience\/player|spotify/i.test(f))).toEqual([]);
  });
});
