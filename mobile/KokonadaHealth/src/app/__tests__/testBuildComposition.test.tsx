/// <reference types="node" />
// The full test build composed end to end (src/app/testBuildComposition.tsx): AppRoot over fake shell services and the
// page lanes' own stateful fakes, through every boot route and every page route. Each page finds its ports above it (a
// missing context throws, and P1's PageErrorBoundary would show), the held words come from the draft overlay with no
// lab outline, the owner's P5 preview opens from P9 with no request, and P9's logout reaches P1's machine.

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { AppRoot } from '../AppRoot';
import type { ShellNavigation, ShellServices } from '../composition';
import { createConsentAdapter } from '../adapters/consentAdapter';
import { createAboutPortFake } from '../adapters/aboutAdapter';
import { composeTestBuild, type AdapterFactory } from '../testBuildComposition';
import { previewConsentApi } from '../testBuildWiring';
import { createBootStore, type BootStore } from '../../pages/P1/boot/useBoot';
import { resolveRoute } from '../../pages/P1/boot/bootMachine';
import { fakeShell } from '../../pages/P1/__tests__/__fixtures__/harness';
import { createFakeSignInPort } from '../../pages/P11/fakeSignInPort';
import { createFakeHealthState, createFakeSessionPort } from '../../design/lab/pages/P2/fakeAdapters';
import { createFakePlaybackPort } from '../../design/lab/pages/P3/fakePlaybackPort';
import { createFakeConnect } from '../../design/lab/pages/P6/fakes';
import { createFakeBodyPort, fullBodyView } from '../../design/lab/pages/P7/fakeBodyPort';
import { createFakeArchivePort, fakeRow } from '../../design/lab/pages/P8/fakeArchivePort';
import { fakeAccountPort, fakePreferences, p9World } from '../../design/lab/pages/P9/fakes';
import { createFakeReceiptSource } from '../../pages/P4/model/receiptSource';

jest.mock('react-native-reanimated', () => {
  const { useEffect, useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (to: unknown) => to,
    withRepeat: (to: unknown) => to,
    withSequence: (...to: unknown[]) => to[to.length - 1],
    cancelAnimation: () => undefined,
    Easing: { bezier: () => (t: number) => t, linear: (t: number) => t, inOut: () => (t: number) => t },
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as null | { value: unknown });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ get value() { return fn(); } }),
    runOnJS: (fn: (...args: unknown[]) => void) => (...args: unknown[]) => fn(...args),
    useFrameCallback: () => {
      const ref = useRef({ isActive: false, callbackId: -1, setActive(a: boolean) { ref.current.isActive = a; } });
      useEffect(() => undefined, []);
      return ref.current;
    },
  };
});
jest.mock('@shopify/react-native-skia', () => require('../../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../../design/v2/field/effect.ts', () => ({
  fieldEffect: () => ({ status: 'ready', effect: { name: 'effect' }, blueNoise: {}, blueNoiseShader: { name: 'noise' } }),
}));
// Jest's asset stub carries no size; the button refuses a source without the pre-approved asset's own (180 x 40).
jest.mock('../../../assets/brand/google/google_signin_pill_light.png', () => ({ uri: 'google_signin_pill_light.png', width: 180, height: 40 }));
jest.mock('../../../assets/brand/google/google_signin_pill_dark.png', () => ({ uri: 'google_signin_pill_dark.png', width: 180, height: 40 }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  initialWindowMetrics: { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } },
}));
jest.mock('../../experience/playback/AppLifecycle', () => ({ AppLifecycle: () => null }));
jest.mock('../../design/v2FaceSources', () => ({ V2_FACE_SOURCES: {} }));
jest.mock('../../pages/P3/spotifyLogos.ts', () => require('../../design/lab/__tests__/__fixtures__/spotifyLogos').spotifyLogosFixture());

const UID = 'a'.repeat(24);

function fakeServices(store: BootStore, navigation: ShellNavigation) {
  const shell = fakeShell();
  const services: ShellServices & { ignite(): Promise<void> } = {
    store,
    shell: shell.ports,
    signIn: createFakeSignInPort({ now: () => 0 }),
    onboarding: { haptics: { fire: () => {} }, flags: { markOnboardingSeen: async () => ({ ok: true }) } },
    session: { logout: async () => {}, deleteAccount: async () => ({ ok: true }) },
    navigation,
    ignite: async () => {},
  };
  return services;
}

function fakeAdapters(log: string[]): AdapterFactory {
  return (_services, wiring) => {
    const connect = createFakeConnect({ status: { garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false } as never });
    const world = p9World();
    const playback = createFakePlaybackPort();
    let realReads = 0;
    return {
      consent: createConsentAdapter({
        api: { fetchStatus: async () => { realReads += 1; return { ok: true, data: { granted: true, currentVersion: 3, staleVersion: false } }; } },
        clientVersion: 3, categories: ['heart_rate'], present: wiring.presentConsent, dismiss: wiring.dismissConsent,
      }),
      previewConsent: createConsentAdapter({
        api: { fetchStatus: async () => { log.push('preview.read'); return previewConsentApi(3).fetchStatus(); } },
        clientVersion: 3, categories: ['heart_rate'], present: () => { log.push('preview.present'); wiring.presentConsent(); }, dismiss: wiring.dismissConsent,
      }),
      healthState: createFakeHealthState({ verdict: 'open', grant: 'current' } as never),
      integrations: { port: connect.integrations, extras: connect.extras },
      playback: { port: playback, refresh: () => { log.push(`playback.refresh ${String(wiring.providerLinked())}`); } },
      session: createFakeSessionPort(),
      receiptSource: createFakeReceiptSource({ set: null, playingTrackId: null, cover: 'none', spotifyInstalled: true } as never),
      body: createFakeBodyPort(fullBodyView(Date.now())),
      archive: createFakeArchivePort([fakeRow('s1', Date.now() - 3_600_000)]),
      account: { ...fakeAccountPort(world), logout: async () => { log.push('account.logout'); } } as never,
      preferences: fakePreferences(world),
      about: createAboutPortFake(),
      get realReads() { return realReads; },
    } as never;
  };
}

type Tree = ReactTestRenderer.ReactTestRenderer;
const errors = (tree: Tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && n.props.testID.startsWith('pageError')).length;
const textOf = (tree: Tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string').map((n) => n.props.children as string);
const tags = (tree: Tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && /^reservedSlot\..*\.tag$/.test(n.props.testID)).length;

async function boot(log: string[]) {
  const store = createBootStore();
  let nav!: ShellNavigation;
  let tree!: Tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <AppRoot
        store={store}
        typefaces={false}
        subscribeLinks={() => () => {}}
        bind={(s, n) => { nav = n; return fakeServices(s, n); }}
        compose={(s) => composeTestBuild(s, fakeAdapters(log))}
      />,
    );
  });
  return { tree, store, nav: () => nav };
}

const settle = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

describe('the test build composition, end to end on fakes', () => {
  let mounted: Tree | null = null;
  afterEach(async () => { await act(async () => { mounted?.unmount(); }); mounted = null; });
  jest.setTimeout(60_000);

  it('the boot routes: sign-in (P11), onboarding (P10), connect (P6) each draw with their ports', async () => {
    const { tree, store } = await boot([]);
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }); });
    await act(async () => { store.dispatch({ type: 'AGE_PASSED', attestation: { over16: true, on: '2026-12-08' } } as never); });
    expect(resolveRoute(store.getState()).name).toBe('signIn');
    expect(errors(tree)).toBe(0);
    expect(tree.root.findAll((n) => n.props.testID === 'p11').length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props.testID === 'fallback.signIn')).toHaveLength(0); // P11 itself, not the stand-in
    await act(async () => { mounted?.unmount(); });

    const b = await boot([]);
    mounted = b.tree;
    await act(async () => { b.store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: false, connectResolved: false }, epoch: 1 } as never); });
    expect(resolveRoute(b.store.getState()).name).toBe('onboarding');
    expect(errors(b.tree)).toBe(0);
    expect(b.tree.root.findAll((n) => n.props.testID === 'fallback.onboarding')).toHaveLength(0);
    expect(b.tree.root.findAll((n) => n.props.testID === 'P10.root').length).toBeGreaterThan(0);
    await act(async () => { mounted?.unmount(); });

    const c = await boot([]);
    mounted = c.tree;
    await act(async () => { c.store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: false }, epoch: 1 } as never); });
    expect(resolveRoute(c.store.getState()).name).toBe('connect');
    await settle();
    expect(errors(c.tree)).toBe(0);
    expect(c.tree.root.findAll((n) => n.props.testID === 'fallback.connect')).toHaveLength(0);
    expect(c.tree.root.findAll((n) => n.props.testID === 'p6.title').length).toBeGreaterThan(0);
  });

  it('main: every tab and every pushed and modal page draws with its ports; no lab tags; the overlay words show', async () => {
    const log: string[] = [];
    const { tree, store, nav } = await boot(log);
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 } as never); });
    await settle();
    expect(errors(tree)).toBe(0);
    // the provider link is read once signed in, and tells the playback
    expect(log).toContain('playback.refresh true');
    // each page's own root, so "no page error" is never a page that drew nothing
    const ROOTS: Record<string, string> = {
      'P7.body': 'body.', 'P8.archive': 'archive.heading', 'P2.session': 'p2.session', 'P9.you': 'you.frame',
      'P6.integrations': 'p6.integrations', 'P14.about': 'about', 'P14.licences': 'licences.', 'P3.playing': 'p3',
    };
    const drawn = (prefix: string) => tree.root.findAll((n) => typeof n.props.testID === 'string' && (prefix.endsWith('.') ? n.props.testID.startsWith(prefix) : n.props.testID === prefix)).length > 0;
    expect(drawn('p2.session')).toBe(true); // the first tab
    for (const name of Object.keys(ROOTS)) {
      await act(async () => { nav().push(name); });
      await settle();
      expect({ name, errors: errors(tree), drawn: drawn(ROOTS[name]) }).toEqual({ name, errors: 0, drawn: true });
    }
    await act(async () => { nav().push('P4.receipt', { trackId: 't1' }); });
    await settle();
    expect(errors(tree)).toBe(0);
    expect(drawn('receipt')).toBe(true);
    expect(tags(tree)).toBe(0);
  });

  it('P9\'s preview entry opens P5 with the draft, reading only the preview\'s local status', async () => {
    const log: string[] = [];
    const { tree, store, nav } = await boot(log);
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 } as never); });
    await act(async () => { nav().push('P9.you'); });
    await settle();
    const entry = tree.root.findAll((n) => n.props.testID === 'you.previewConsent' && typeof n.props.onPress === 'function');
    expect(entry.length).toBeGreaterThan(0);
    expect(textOf(tree)).toContain('Preview the health data consent screen (test build)');
    await act(async () => { entry[0].props.onPress(); });
    await settle();
    expect(log).toEqual(expect.arrayContaining(['preview.read', 'preview.present']));
    expect(errors(tree)).toBe(0);
    expect(textOf(tree)).toContain('Let Kokonada use your health data?');
    expect(tree.root.findAll((n) => n.props.testID === 'p5.title').length).toBeGreaterThan(0);
  });

  it('P9\'s logout reaches P1\'s machine as LOGGED_OUT', async () => {
    const log: string[] = [];
    const { tree, store, nav } = await boot(log);
    mounted = tree;
    await act(async () => { store.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true }, epoch: 1 } as never); });
    await act(async () => { nav().push('P9.you'); });
    await settle();
    const [logout] = tree.root.findAll((n) => n.props.testID === 'you.logout' && typeof n.props.onPress === 'function');
    await act(async () => { logout.props.onPress(); });
    await settle();
    expect(log).toContain('account.logout');
    expect(store.getState().facts.endReason === 'loggedOut' || store.getState().facts.session !== 'active').toBe(true);
  });
});
