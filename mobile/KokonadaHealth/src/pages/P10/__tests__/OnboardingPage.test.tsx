/// <reference types="node" />
import React from 'react';
import { BackHandler, PixelRatio } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

// P10 on the real composition: the real FieldView (its ledger, its fallback), Plate, PlateEntry, RimLabels, BeadLayer,
// PlateTouch, Well, CommitCTA, EmotionListSheet, AiDisclosure and PagerDots, under the real copy port built from the real
// catalogs. Only the UI thread, the canvas and the field effect are faked: a frame-callback registry whose callbacks run
// only while active (as HeroScene.test.tsx's), Skia's headless stub, and the effect's ready/fallback status.
const mockUi = { timestamp: 0, effect: 'ready' as 'ready' | 'fallback' };
jest.mock('react-native-reanimated', () => {
  const { useEffect, useRef } = require('react');
  const registry = new Map<number, { fn: (info: unknown) => void; active: boolean }>();
  let nextId = 1;
  return {
    View: require('react-native').View,
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (to: unknown) => to,
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as null | { value: unknown });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ get value() { return fn(); } }),
    runOnJS: (fn: (...args: unknown[]) => void) => (...args: unknown[]) => fn(...args),
    useFrameCallback: (fn: (info: unknown) => void, autostart = true) => {
      const ref = useRef(null as null | { isActive: boolean; callbackId: number; setActive: (a: boolean) => void });
      if (ref.current === null) {
        const handle = {
          isActive: autostart,
          callbackId: -1,
          setActive(a: boolean) {
            const entry = registry.get(handle.callbackId);
            if (entry) entry.active = a;
            handle.isActive = a;
          },
        };
        ref.current = handle;
      }
      useEffect(() => {
        const handle = ref.current!;
        const id = nextId;
        nextId += 1;
        registry.set(id, { fn, active: false });
        handle.callbackId = id;
        handle.setActive(handle.isActive);
        return () => { registry.delete(id); handle.callbackId = -1; };
      }, [fn, autostart]);
      return ref.current;
    },
    __frame: (dt: number) => {
      mockUi.timestamp += dt;
      for (const entry of [...registry.values()]) if (entry.active) entry.fn({ timestamp: mockUi.timestamp, timeSincePreviousFrame: dt, timeSinceFirstFrame: 0 });
    },
    __active: () => [...registry.values()].filter((e) => e.active).length,
  };
});
const reanimated = require('react-native-reanimated') as { __frame(dt: number): void; __active(): number };
// Skia's headless stub, widened for FieldFallback's drawing (a path builder, a paint): every member it lacks is an
// inert callable that answers itself, so the fallback's JS ledger runs and draws nothing.
jest.mock('@shopify/react-native-skia', () => {
  const base = require('../../../design/lab/__tests__/__fixtures__/skiaHeadless').skiaHeadless();
  const inert: unknown = new Proxy(function inertFn() {}, {
    get: (_t, key) => (key === 'then' || typeof key === 'symbol' ? undefined : inert),
    apply: () => inert,
  });
  const widen = (o: Record<string | symbol, unknown>): unknown => new Proxy(o, {
    get: (t, key) => {
      if (!(key in t)) return inert;
      const v = t[key];
      return v !== null && typeof v === 'object' ? widen(v as Record<string | symbol, unknown>) : v;
    },
  });
  return widen(base);
});
jest.mock('../../../design/v2/field/effect.ts', () => ({
  fieldEffect: () => (mockUi.effect === 'ready'
    ? { status: 'ready', effect: { name: 'effect' }, blueNoise: {}, blueNoiseShader: { name: 'noise' } }
    : { status: 'fallback', reason: 'planted' }),
}));

import { AiDisclosure } from '../../../design/v2/components/AiDisclosure/AiDisclosure';
import { BeadLayer } from '../../../design/v2/components/Bead/BeadLayer';
import { CommitCTA } from '../../../design/v2/components/CommitCTA/CommitCTA';
import { EmotionListSheet } from '../../../design/v2/components/EmotionListSheet/EmotionListSheet';
import { PagerDots } from '../../../design/v2/components/PagerDots/PagerDots';
import { Plate } from '../../../design/v2/components/Plate/Plate';
import { PlateEntry } from '../../../design/v2/components/PlateTouch/PlateEntry';
import { PlateTouch } from '../../../design/v2/components/PlateTouch/PlateTouch';
import { RimLabels } from '../../../design/v2/components/RimLabels/RimLabels';
import { Well } from '../../../design/v2/components/Well/Well';
import { createCopyPort } from '../../../design/v2/copy/CopyPort';
import { CopyProvider } from '../../../design/v2/copy/useCopy';
import { FieldFallback } from '../../../design/v2/field/FieldFallback';
import { FieldView } from '../../../design/v2/field/FieldView';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider';
import { CATALOG_EN } from '../../../i18n/catalog.en';
import { ScreenFocusContext } from '../../P1/navigation/useScreenFocus';
import { P10_COPY_SPEC } from '../copy/keys';
import { OnboardingPage, OnboardingPortsContext } from '../OnboardingPage';
import { fakeOnboardingPorts, type FakeOnboardingPorts } from './__fixtures__/fakes';

const N_KEYS = Object.entries(P10_COPY_SPEC).filter(([, s]) => s.class === 'N').map(([k]) => k);
const PORT = createCopyPort({ spec: P10_COPY_SPEC, catalogs: { en: Object.fromEntries(N_KEYS.map((k) => [k, CATALOG_EN[k]])) } });
const INSETS = { top: 24, bottom: 16, start: 0, end: 0, keyboard: 0 };

function focusSource(initial: boolean) {
  let focused = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => focused,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    set(v: boolean) { focused = v; listeners.forEach((l) => l()); },
  };
}

let back: Array<() => boolean | null | undefined>;
let mounted: ReactTestRenderer.ReactTestRenderer[] = [];
beforeEach(() => {
  mockUi.timestamp = 0;
  mockUi.effect = 'ready';
  back = [];
  jest.spyOn(PixelRatio, 'get').mockReturnValue(2.625);
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    back.push(handler as () => boolean | null | undefined);
    return { remove: () => { back = back.filter((h) => h !== handler); } };
  });
});
afterEach(() => {
  for (const r of mounted) act(() => r.unmount());
  mounted = [];
  jest.restoreAllMocks();
});

/** Presses back as Android does: the latest handler first; true stops it. Answers whether the page took it. */
const pressBack = () => act(() => { for (const h of [...back].reverse()) if (h()) return; });
const backTaken = () => { let taken = false; act(() => { for (const h of [...back].reverse()) if (h()) { taken = true; return; } }); return taken; };

async function mount(opts: { ports?: FakeOnboardingPorts; focused?: boolean } = {}) {
  const ports = opts.ports ?? fakeOnboardingPorts();
  const focus = focusSource(opts.focused ?? true);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <SystemInsetsContext.Provider value={INSETS}>
        <DirectionProvider direction="abyss" face="dark">
          <CopyProvider port={PORT}>
            <ScreenFocusContext.Provider value={focus}>
              <OnboardingPortsContext.Provider value={ports}>
                <OnboardingPage />
              </OnboardingPortsContext.Provider>
            </ScreenFocusContext.Provider>
          </CopyProvider>
        </DirectionProvider>
      </SystemInsetsContext.Provider>,
    );
  });
  mounted.push(r);
  const byId = (id: string) => r.root.find((n) => n.props.testID === id && typeof n.type !== 'string');
  // The page's measured boxes, in the coordinates of their parents, as Android would report them.
  const at = (id: string, x: number, y: number, width: number, height: number) =>
    byId(id).props.onLayout({ nativeEvent: { layout: { x, y, width, height } } });
  const layout = () => {
    act(() => { at('P10.root', 0, 0, 411, 914); });
    layoutInner();
  };
  const layoutInner = () => act(() => {
    at('P10.column', 0, 0, 411, 914);
    at('P10.topRow', 0, 24, 411, 56);
    at('P10.aiLine', 24, 80, 363, 80);
    at('P10.middle', 0, 160, 411, 690);
    at('P10.stepLine', 24, 40, 363, 64);
    at('P10.plateBox', 40, 128, 331, 331);
    at('P10.well', 24, 491, 363, 56);
    at('P10.pager', 0, 850, 411, 48);
  });
  const props = <P,>(type: React.ComponentType<P>) => r.root.findByType(type as never).props as P;
  const frames = (n: number) => { for (let i = 0; i < n; i++) act(() => reanimated.__frame(16)); };
  return { r, ports, focus, byId, layout, props, frames };
}

describe('P10 OnboardingPage: the frame (spec §1)', () => {
  it('step 1: Skip, the held AI line, the held step line, the plate group in ruling-9 order, the hint, the pager', async () => {
    const h = await mount();
    h.layout();
    expect(h.byId('onboarding.skip').props.label).toBe('Skip');
    expect(h.props(AiDisclosure).copy('legal.aiDisclosure.short')).toBeNull();
    expect(h.r.root.findAll((n) => n.props.testID === 'hero.voiceLine.held' && typeof n.type === 'string').length).toBeGreaterThan(0);
    const layers = React.Children.toArray(h.props(Plate).children) as React.ReactElement[];
    expect(layers.map((l) => l.type)).toEqual([PlateEntry, RimLabels, BeadLayer, PlateTouch]);
    expect(h.props(Well)).toMatchObject({ actionShown: false, hint: 'Tap the plate to place a point.', hintAccessibilityLabel: 'Open the plate\'s list to place a point.', host: 'commit', hintAlign: 'center' });
    expect(h.props(PagerDots)).toMatchObject({ count: 3, index: 0, label: PORT.text('onboarding.pager.a11y', { n: 1, m: 3 }) });
  });

  it('the field: abyss, the face, stress 0, confidence null, genesis false, the page taps, on the plate\'s measured centre', async () => {
    const h = await mount();
    expect(h.r.root.findAllByType(FieldView)).toEqual([]);
    h.layout();
    const field = h.props(FieldView);
    expect(field).toMatchObject({ direction: 'abyss', face: 'dark', stress: 0, confidence: null, genesis: false, active: true, tier: 'full', taps: [] });
    // The plate box at (40, 160 + 128) in the column: its centre is the field's.
    expect(field.layout.centre).toEqual([40 + 331 / 2, 160 + 128 + 331 / 2]);
    expect(field.layout.radius).toBe(331 / 2);
    expect(h.props(Plate).diameter).toBe(331);
    // The quiet rects in QUIET_ZONE's slot order: top row, AI line, pager, step line, Well.
    expect(field.layout.quietRects).toEqual([
      { x: 0, y: 24, width: 411, height: 56 },
      { x: 24, y: 80, width: 363, height: 80 },
      { x: 0, y: 850, width: 411, height: 48 },
      { x: 24, y: 200, width: 363, height: 64 },
      { x: 24, y: 651, width: 363, height: 56 },
    ]);
  });

  it('pins the focus order (D345-8): Skip, the AI line, the step line, the plate node, the Well, the pager', async () => {
    const h = await mount();
    h.layout();
    const order = ['onboarding.skip', 'hero.aiLine', 'hero.voiceLine', 'hero.listEntry', 'hero.well', 'onboarding.pager'];
    const seen: string[] = [];
    const walk = (n: ReactTestRenderer.ReactTestInstance) => {
      if (typeof n.type === 'string' && order.includes(n.props.testID) && !seen.includes(n.props.testID)) seen.push(n.props.testID);
      for (const c of n.children) if (typeof c !== 'string') walk(c);
    };
    walk(h.r.root);
    expect(seen).toEqual(order);
  });
});

describe('P10 OnboardingPage: points, CTA, steps and exits', () => {
  it('places page-locally through PlateTouch: 4 places keep 3 (the oldest evicted), remove takes the latest; nothing is sent', async () => {
    const h = await mount();
    h.layout();
    const place = (x: number, y: number) => act(() => h.props(PlateTouch).onPlace({ x, y }));
    place(0.1, 0.1); place(0.2, 0.2); place(0.3, 0.3); place(0.4, 0.4);
    expect(h.props(FieldView).taps).toEqual([{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }, { x: 0.4, y: 0.4 }]);
    act(() => h.props(PlateTouch).onRemoveLatest());
    expect(h.props(PlateTouch).taps).toEqual([{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }]);
    expect(h.ports.calls).toEqual([]);
    expect(h.props(PlateTouch).toPoint.name).toBe('screenToCircumplex');
  });

  it('the CTA is FieldView\'s onStart; Continue steps (points kept), Begin on step 3 marks seen once', async () => {
    const h = await mount();
    h.layout();
    expect(h.props(FieldView).onStart).toBeDefined();
    act(() => h.props(PlateTouch).onPlace({ x: 0.5, y: 0.5 }));
    expect(h.props(CommitCTA).label).toBe('Continue');
    act(() => h.props(CommitCTA).onCommit());
    expect(h.props(PagerDots)).toMatchObject({ index: 1, label: PORT.text('onboarding.pager.a11y', { n: 2, m: 3 }) });
    expect(h.props(FieldView).taps).toEqual([{ x: 0.5, y: 0.5 }]);
    act(() => h.props(CommitCTA).onCommit());
    expect(h.props(CommitCTA).label).toBe('Begin');
    await act(async () => { h.props(CommitCTA).onCommit(); h.props(CommitCTA).onCommit(); });
    expect(h.ports.calls).toEqual(['markOnboardingSeen']);
  });

  it('forced fallback (RA-150): one tap shows Continue; Begin completes', async () => {
    mockUi.effect = 'fallback';
    jest.useFakeTimers();
    try {
      const h = await mount();
      h.layout();
      expect(h.r.root.findAllByType(FieldFallback)).toHaveLength(1);
      expect(h.props(Well).actionShown).toBe(false);
      act(() => h.props(PlateTouch).onPlace({ x: 0.4, y: 0.6 }));
      act(() => { jest.advanceTimersByTime(2000); });
      expect(h.props(Well).actionShown).toBe(true);
      act(() => h.props(CommitCTA).onCommit());
      act(() => h.props(CommitCTA).onCommit());
      await act(async () => { h.props(CommitCTA).onCommit(); });
      expect(h.ports.calls).toEqual(['markOnboardingSeen']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('Skip marks seen once from any step; a failed write shows nothing (it completes in memory)', async () => {
    const ports = fakeOnboardingPorts({ writeOk: false });
    const h = await mount({ ports });
    h.layout();
    await act(async () => { h.byId('onboarding.skip').props.onPress(); h.byId('onboarding.skip').props.onPress(); });
    expect(ports.calls).toEqual(['markOnboardingSeen']);
    expect(h.r.root.findAll((n) => typeof n.props.testID === 'string' && /error|failed/i.test(n.props.testID))).toEqual([]);
  });

  it('back: steps 2 and 3 go back keeping the points; step 1 hands the press to the system', async () => {
    const h = await mount();
    h.layout();
    act(() => h.props(PlateTouch).onPlace({ x: 0.1, y: 0.2 }));
    act(() => h.props(CommitCTA).onCommit());
    act(() => h.props(CommitCTA).onCommit());
    expect(h.props(PagerDots).index).toBe(2);
    pressBack();
    expect(h.props(PagerDots).index).toBe(1);
    pressBack();
    expect(h.props(PagerDots).index).toBe(0);
    expect(h.props(FieldView).taps).toEqual([{ x: 0.1, y: 0.2 }]);
    expect(backTaken()).toBe(false);
  });
});

describe('P10 OnboardingPage: the list (RA-128, RA-153)', () => {
  it('3 list placements + 1 evicts the oldest; haptics place ×3 then replace; nothing sent; back closes the sheet first', async () => {
    const h = await mount();
    h.layout();
    act(() => h.props(PlateEntry).onOpenList());
    const sheet = () => h.props(EmotionListSheet);
    expect(sheet().visible).toBe(true);
    expect(sheet().title).toBe('Place a point');
    const items = sheet().items;
    for (const item of items.slice(0, 4)) act(() => sheet().onPlace(item.point));
    expect(h.props(FieldView).taps).toEqual(items.slice(1, 4).map((i) => i.point));
    expect(h.ports.haptics).toEqual(['place', 'place', 'place', 'replace']);
    expect(h.ports.calls).toEqual([]);
    expect(backTaken()).toBe(true);
    expect(sheet().visible).toBe(false);
    expect(h.props(PagerDots).index).toBe(0);
  });
});

describe('P10 OnboardingPage: the field runs only in front (RA-151)', () => {
  it('blurred: FieldView inactive and 0 frame callbacks; focused again: it runs', async () => {
    const h = await mount();
    h.layout();
    expect(reanimated.__active()).toBeGreaterThan(0);
    act(() => h.focus.set(false));
    expect(h.props(FieldView).active).toBe(false);
    h.frames(3);
    expect(reanimated.__active()).toBe(0);
    act(() => h.focus.set(true));
    expect(h.props(FieldView).active).toBe(true);
    expect(reanimated.__active()).toBeGreaterThan(0);
  });

  it('backgrounded: FieldView inactive and 0 frame callbacks', async () => {
    const h = await mount();
    h.layout();
    act(() => h.ports.setAppActive(false));
    expect(h.props(FieldView).active).toBe(false);
    h.frames(3);
    expect(reanimated.__active()).toBe(0);
  });

  it('still tier: the field clock stands at t* = 11 000 ms, and the field clock runs no frame callback', async () => {
    const ports = fakeOnboardingPorts({ reduceMotion: true });
    const h = await mount({ ports });
    h.layout();
    expect(h.props(FieldView).tier).toBe('still');
    expect(h.props(FieldView).clock.t.value).toBe(11000);
    h.frames(400);
    expect(reanimated.__active()).toBe(0);
  });
});

describe('P10 OnboardingPage: the AI line (RA-126)', () => {
  it('is identical under every fake-port combination', async () => {
    const rendered: string[] = [];
    for (const reduceMotion of [false, true]) {
      for (const focused of [true, false]) {
        const ports = fakeOnboardingPorts({ reduceMotion });
        const h = await mount({ ports, focused });
        h.layout();
        rendered.push(JSON.stringify(h.byId('hero.aiLine').props.copy('legal.aiDisclosure.short')) + JSON.stringify(h.r.root.findByType(AiDisclosure).children.map((c) => (typeof c === 'string' ? c : c.type))));
      }
    }
    expect(new Set(rendered).size).toBe(1);
  });
});
