/// <reference types="node" />
import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import { I18nManager, PixelRatio, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';

// UI-242: every lab scene that places a View by `left`, `right` or row order must land it where it would land on a
// left-to-right phone, since the harness reads probes in physical px and the owner's phone is he-IL (isRTL true). Each
// scene component of the catalogue is mounted through the real LabRoot, laid out by the lab's one Yoga model
// (__fixtures__/yogaRtl.ts) under RTL and under LTR, and every probe and every View placed by its sides or its row order
// must have the same frame in both. The scenes that place Views that way are listed, and each has its own RTL test on the
// shared model. FieldView, FieldFallback and FieldSurface are the app's, not the lab's layout: they are stubbed here (they
// draw through Skia, which does not mirror), so only the lab's own Views are laid out; so is the hero's Well (below).
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const RNView = require('react-native').View;
  return {
    __esModule: true,
    default: { View: RNView },
    View: RNView,
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as null | { value: unknown });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ get value() { return fn(); } }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useAnimatedReaction: () => {},
    runOnJS: (fn: (...args: unknown[]) => void) => (...args: unknown[]) => fn(...args),
    useFrameCallback: () => {
      const ref = useRef({ isActive: false, callbackId: -1, setActive(a: boolean) { ref.current.isActive = a; } });
      return ref.current;
    },
  };
});
jest.mock('@shopify/react-native-skia', () => require('./__fixtures__/skiaHeadless').skiaHeadless());
jest.mock('../../v2/field/effect.ts', () => ({ fieldEffect: () => ({ status: 'ready', effect: { name: 'effect' }, blueNoise: {}, blueNoiseShader: { name: 'noise' } }) }));
jest.mock('../../v2/field/FieldView', () => ({ FieldView: () => null }));
jest.mock('../../v2/field/FieldFallback', () => ({ FieldFallback: () => null }));
jest.mock('../../v2/field/FieldSurface', () => ({ FieldSurface: () => null }));
// The hero's Well (F10 G8) is the app's layout too, and mirrors with the page by design: its hint and its action share
// one row of full-width cells sized by their text, which this model cannot measure. It is stubbed to its children (the
// CTA); HeroSceneRtl.test.tsx pins its column to the same inset on both sides, so the swap cannot move it.
jest.mock('../../v2/components/Well/Well', () => ({ Well: ({ children }: { children?: unknown }) => children ?? null }));
// So are the F10 InlineNotice and LegalReader (LF3): rows that mirror with the page by design (the glyph, the actions, the
// TopBar's Close, a list's markers). They are stubbed to nothing; the parts scenes place them in one column with the same
// inset on both sides, and their own suites pin that they name no side and set no direction.
jest.mock('../../v2/components/InlineNotice/InlineNotice', () => ({ InlineNotice: () => null }));
jest.mock('../../v2/components/LegalReader/LegalReader', () => ({ LegalReader: () => null }));
// And the F10 component scenes' bodies (G8): each draws one component's states, which mirror with the page by design, as
// G8 captures them. They are stubbed to nothing; the stage they sit on (its probe, its column with the same inset on both
// sides, its caption) is laid out here, and f10Scenes.test.tsx pins each body to the component it draws.
jest.mock('../f10/F10Scenes', () => {
  const { F10_ITEMS } = jest.requireActual('../f10/f10Ids');
  return { F10_BODIES: Object.fromEntries(F10_ITEMS.map(({ id }: { id: string }) => [id, () => null])) };
});
// The native insets provider never reports under Jest: a pass-through provider and a fixed top inset (UI-522).
jest.mock('../f10/stageInsets', () => require('./__fixtures__/stageInsets').stageInsetsFixture());
// The F10 B2 and B3 bodies the same way (G8, UI-451 and UI-516; f10BatchScenes.test.tsx pins each to its component), and
// the window insets their stage waits for, which the native provider never reports under Jest.
jest.mock('../f10batch/B2Scenes', () => {
  const { F10B2_ITEMS } = jest.requireActual('../f10batch/batchIds');
  return { F10B2_BODIES: Object.fromEntries(F10B2_ITEMS.map(({ id }: { id: string }) => [id, () => null])) };
});
jest.mock('../f10batch/B3Scenes', () => {
  const { F10B3_ITEMS } = jest.requireActual('../f10batch/batchIds');
  return { F10B3_BODIES: Object.fromEntries(F10B3_ITEMS.map(({ id }: { id: string }) => [id, () => null])) };
});
jest.mock('../f10batch/windowInsets', () => require('./__fixtures__/windowInsets').windowInsetsFixture());
// The page scenes' bodies (test build, own:v2-test-build): each page lays itself out with its own components, which mirror
// with the page by design, and each page's own suite pins its layout. They are stubbed to nothing here, as the F10 bodies
// are; the stage each page scene sits on (its probe, its providers) is laid out by this model under both directions.
const stubPage = (file: string, ...names: string[]) => ({ ...jest.requireActual(file), ...Object.fromEntries(names.map((n) => [n, () => null])) });
jest.mock('../../../pages/P1/age/AgePage', () => stubPage('../../../pages/P1/age/AgePage', 'AgePage'));
jest.mock('../../../pages/P1/age/AgeBlockedPage', () => stubPage('../../../pages/P1/age/AgeBlockedPage', 'AgeBlockedPage'));
jest.mock('../../../pages/P2/SessionPage', () => stubPage('../../../pages/P2/SessionPage', 'SessionPage'));
jest.mock('../../../pages/P3/PlayingPage', () => stubPage('../../../pages/P3/PlayingPage', 'PlayingView'));
jest.mock('../../../pages/P4/ReceiptPage', () => stubPage('../../../pages/P4/ReceiptPage', 'ReceiptPage'));
jest.mock('../../../pages/P5/ConsentPage', () => stubPage('../../../pages/P5/ConsentPage', 'ConsentPage'));
jest.mock('../../../pages/P6/ConnectPage', () => stubPage('../../../pages/P6/ConnectPage', 'ConnectPage'));
jest.mock('../../../pages/P7/BodyPage', () => stubPage('../../../pages/P7/BodyPage', 'BodyPage'));
jest.mock('../../../pages/P8/ArchivePage', () => stubPage('../../../pages/P8/ArchivePage', 'ArchivePage'));
jest.mock('../../../pages/P9/YouPage', () => stubPage('../../../pages/P9/YouPage', 'YouPage'));
jest.mock('../../../pages/P10/OnboardingPage', () => stubPage('../../../pages/P10/OnboardingPage', 'OnboardingPage'));
jest.mock('../../../pages/P11/SignInPage', () => stubPage('../../../pages/P11/SignInPage', 'SignInPage'));
jest.mock('../../../pages/P14/AboutPage', () => stubPage('../../../pages/P14/AboutPage', 'AboutPage'));
jest.mock('../../../pages/P14/licences/LicencesView', () => stubPage('../../../pages/P14/licences/LicencesView', 'LicencesView'));
// P12's BrandMark is the app's too, and never mirrors by design (its root is ltr and its bead is placed by `left`):
// BrandMark.test.tsx pins it under isRTL, so it is stubbed like the Well and only P12's stage is laid out here.
jest.mock('../../v2/components/BrandMark/BrandMark', () => ({ ...jest.requireActual('../../v2/components/BrandMark/BrandMark'), BrandMark: () => null }));

import { FONT_PROBES_TEST_ID } from '../FontProbes';
import { LabRoot } from '../LabRoot';
import { SCENES } from '../scenes';
import { flat, frameOf, hostChildren, layoutRules, type Box, type Node } from './__fixtures__/yogaRtl';

// A scene that draws Skia text gets the typeface provider (LabRoot): here its faces are read by a reader that never
// answers, since this test lays Views out and never waits for READY (labTypefaceGate.test.tsx tests the gate).
const TYPEFACES = {
  sources: { 'Heebo-Light': 'l', 'Heebo-Regular': 'r', 'Heebo-Medium': 'm', 'Heebo-SemiBold': 's', 'Bellefair-Regular': 'b' },
  read: () => new Promise<never>(() => {}),
};

const K = 2.625;
const W = 1080 / K;
const H = 2340 / K;
const STAGE: Box = { x: 0, y: 0, width: W, height: H };

/** One scene id per scene component, in catalogue order. */
const BY_COMPONENT = new Map<string, string>();
for (const [id, scene] of Object.entries(SCENES)) {
  const name = scene.Component.name;
  if (!BY_COMPONENT.has(name)) BY_COMPONENT.set(name, id);
}

const isHost = (n: Node) => typeof n.type === 'string';
const parentHost = (n: Node): Node | null => {
  for (let p = n.parent; p !== null; p = p.parent) if (isHost(p)) return p;
  return null;
};
const inFlow = (n: Node) => flat(n.props.style).position !== 'absolute';
/**
 * LabRoot's own font probes (FontProbes.tsx, UI-072): hidden calibration lines beside a scene that declares fonts, never
 * drawn (opacity 0), never a lab probe, and read for their width alone. They are not the scene's layout, so they are left
 * out here; a scene's own Views and probes are all held to the rule.
 */
const inFontProbes = (n: Node): boolean => {
  for (let p: Node | null = n; p !== null; p = p.parent) if (p.props.testID === FONT_PROBES_TEST_ID) return true;
  return false;
};

/** Placed by its sides: absolute, and not the same inset on both sides (absolute fill is symmetric). */
function placedBySide(n: Node): boolean {
  const s = flat(n.props.style);
  if (s.position !== 'absolute') return false;
  const L = s.left ?? s.start;
  const R = s.right ?? s.end;
  return !(L !== undefined && R !== undefined && L === R);
}
/** Placed by row order: an in-flow child of a row with more than one in-flow child. */
function placedByRow(n: Node): boolean {
  const p = parentHost(n);
  return p !== null && flat(p.props.style).flexDirection === 'row' && inFlow(n) && hostChildren(p).filter(inFlow).length > 1;
}

function mountScene(scene: string, rtl: boolean) {
  jest.replaceProperty(I18nManager, 'isRTL', rtl);
  const rules = layoutRules(I18nManager);
  let r!: ReactTestRenderer.ReactTestRenderer;
  jest.spyOn(View.prototype as never as { measureInWindow(cb: unknown): void }, 'measureInWindow').mockImplementation(function (this: { props: { nativeID?: string } }, cb: unknown) {
    const host = r.root.find((n) => isHost(n) && n.props.nativeID === this.props.nativeID);
    const f = frameOf(host, STAGE, rules);
    (cb as (...v: number[]) => void)(f.x, f.y, f.width, f.height);
  });
  const events = { addListener: () => ({ remove: () => {} }) };
  const lines: string[] = [];
  act(() => {
    r = ReactTestRenderer.create(
      <LabRoot
        labArgs={{ run: 'r', scene, clock: 'fixed', t: '0', frames: '3' }}
        nonStringKeys={[]}
        deps={{ emit: (l) => lines.push(l), frames: { next: () => () => {} }, events, reduceMotion: { current: () => new Promise(() => {}), subscribe: () => () => {} }, typefaces: TYPEFACES }}
      />,
    );
  });
  // The scene's measured view gets the stage's size, so everything it places only once it has a size is placed.
  for (const v of r.root.findAll((n) => !isHost(n) && typeof n.props.testID === 'string' && n.props.testID.endsWith('scene.view') && typeof n.props.onLayout === 'function')) {
    act(() => v.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: W, height: H } } }));
  }
  act(() => { for (const p of r.root.findAll((n) => isHost(n) && String(n.props.nativeID ?? '').startsWith('probe-'))) p.props.onLayout({ nativeEvent: { layout: {} } }); });
  const hosts = r.root.findAll((n) => isHost(n) && !inFontProbes(n));
  const key = (n: Node) => String(n.props.nativeID ?? n.props.testID ?? `host-${hosts.indexOf(n)}`);
  const placed = hosts.filter((n) => String(n.props.nativeID ?? '').startsWith('probe-') || placedBySide(n) || placedByRow(n));
  const frames = Object.fromEntries(placed.map((n) => [key(n), frameOf(n, STAGE, rules)]));
  const bySideOrRow = hosts.some((n) => placedBySide(n) || placedByRow(n));
  const errors = lines.filter((l) => l.startsWith('KOKONADA_LAB ERROR '));
  act(() => r.unmount());
  return { frames, bySideOrRow, errors };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(PixelRatio, 'get').mockReturnValue(K);
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('has cases: every scene component of the catalogue', () => {
  expect([...BY_COMPONENT.keys()].sort()).toEqual(['CostScene', 'F10B2Scene', 'F10B3Scene', 'F10Scene', 'FallbackScene', 'FieldScene', 'FontsScene', 'GrainScene', 'HeroScene', 'NoticeScene', 'ReaderScene', 'SmokeScene', 'StormScene', 'WellHintScene', 'WitnessScene',
    // The page scenes (test build): one component per page scene file.
    'AboutScene', 'LicencesScene', 'P1Scene', 'P10Scene', 'P11Scene', 'P12BrandMarkScene', 'P2Scene', 'P3SceneComponent', 'P4Scene', 'P5Scene', 'P6Scene', 'P7Scene', 'P8Scene', 'P9Scene'].sort());
});

describe.each([...BY_COMPONENT.entries()])('%s (%s)', (_name, scene) => {
  it('every probe and every View placed by its sides or its row order lands at the same frame under RTL as under LTR', () => {
    const rtl = mountScene(scene, true);
    const ltr = mountScene(scene, false);
    expect([rtl.errors, ltr.errors]).toEqual([[], []]);
    expect(Object.keys(rtl.frames).length).toBeGreaterThan(0);
    expect(rtl.frames).toEqual(ltr.frames);
  });
});

// The list UI-242 asks for, kept true by the catalogue: the scenes that place a View by its sides or its row order, each
// pinned by its own RTL test on the shared model (what lands where, and why the pin is the scene's own).
const RTL_TESTS: Readonly<Record<string, string>> = {
  GrainScene: 'GrainSceneRtl.test.tsx',
  HeroScene: 'HeroSceneRtl.test.tsx',
  StormScene: 'stormSceneRtl.test.tsx',
  WitnessScene: 'WitnessSceneRtl.test.tsx',
};

it('the scenes that place a View by its sides or its row order are exactly the grain, hero, storm and witness scenes', () => {
  const placing = [...BY_COMPONENT.entries()].filter(([, id]) => mountScene(id, true).bySideOrRow).map(([name]) => name).sort();
  expect(placing).toEqual(Object.keys(RTL_TESTS).sort());
});

it.each(Object.entries(RTL_TESTS))('%s has its own RTL test (%s), on the shared model, under isRTL', (name, file) => {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
  expect(src).toContain("from './__fixtures__/yogaRtl'");
  expect(src).toContain(`import { ${name}`);
  expect(src).toMatch(/replaceProperty\(I18nManager, 'isRTL'/);
});

it('no lab test carries its own copy of the layout model', () => {
  const copies = fs.readdirSync(__dirname).filter((f) => /\.test\.tsx?$/.test(f))
    .filter((f) => /function (frameOf|stripFrame|directionOf)\(/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  expect(copies).toEqual([]);
});
