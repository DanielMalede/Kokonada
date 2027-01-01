// T-08 legal and entry screens are never mood-tinted; T-03 one primary per screen is a property of the screen surface;
// the ink and the pebble sit where the contract puts them for each screen.
import React from 'react';
import { View } from 'react-native';
import { act } from 'react-test-renderer';
import { GlassPanel, GlassSinkContext, useGlassScroll, type GlassSink } from '../../glass/GlassPanel';
import { BODY_WORDS, MOOD_ANCHORS, moodPalette, neutralPalette, type Palette } from '../../color/mood';
import { initialMoodState, paletteOfState } from '../../color/moodField';
import type { Ticker } from '../../ink/useInkClock';
import { PEBBLE } from '../../tokens/pebble.generated';
import { PrimaryButton } from '../../components/Buttons';
import { rgbaString } from '../../color/colour';
import { Sheet } from '../../components/Sheet';
import { ErasureDialog } from '../../components/ErasureDialog';
import { byTestId, flat, mount, rerender } from '../../__tests__/__fixtures__/render';
import { usePG } from '../../theme/PGProvider';
import { liesIn, placedAt } from '../../glass/__tests__/__fixtures__/fabric';
import { InkCanvas } from '../../ink/InkCanvas';
import { inkOpacity } from '../../ink/inkModel';
import { LEGAL_SURFACE_SCREENS, SCREENS, firstPlacement, isLegalScreen, placementFor, type ScreenId } from '../screens';
import { ScreenSurface, type SurfaceMood } from '../ScreenSurface';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
// The ink effect is a fake that compiled, so the surface draws the shader field it would on a phone; a test that wants the
// blob fallback says so.
const mockEffect = jest.fn();
jest.mock('../../ink/inkEffect', () => ({ ...jest.requireActual('../../ink/inkEffect'), inkEffect: () => mockEffect() }));
const READY = { status: 'ready', effect: { tag: 'effect' } };
beforeEach(() => mockEffect.mockReturnValue(READY));

const THEMES = ['night', 'day'] as const;
const surfaces = PEBBLE.components.legalSurface.surfaces;

function PaletteProbe({ out }: { out: { p?: Palette } }) {
  out.p = usePG().palette;
  return <View />;
}

describe('the legal surface list is mapped to screens, all of it', () => {
  it('every surface the contract names maps to at least one screen that exists', () => {
    for (const surface of surfaces) {
      const screens = LEGAL_SURFACE_SCREENS[surface];
      expect({ surface, mapped: screens?.length > 0 }).toEqual({ surface, mapped: true });
      for (const s of screens) expect(SCREENS).toContain(s);
    }
  });
  it('and nothing else is mapped', () => {
    expect(Object.keys(LEGAL_SURFACE_SCREENS).sort()).toEqual([...surfaces].sort());
  });
});

describe('T-08 a legal screen resolves its colours from the neutral palette only', () => {
  const legalScreens = [...new Set(surfaces.flatMap((s) => LEGAL_SURFACE_SCREENS[s]))] as ScreenId[];

  it.each(legalScreens)('%s: the ink and the pebble ignore every mood, body word and neutral fixture', (screen) => {
    for (const theme of THEMES) {
      const fixtures: SurfaceMood[] = [
        ...MOOD_ANCHORS.map((a) => ({ point: { valence: a.valence, arousal: a.arousal } })),
        ...BODY_WORDS.map((w) => ({ body: w })),
        { point: { valence: 0.5, arousal: 0.5 }, body: 'quiet' as const },
        {},
      ];
      for (const mood of fixtures) {
        const out: { p?: Palette } = {};
        const { root } = mount(<ScreenSurface screen={screen} mood={mood}><PaletteProbe out={out} /></ScreenSurface>, { theme });
        expect(root.findByType(InkCanvas).props.palette).toEqual(neutralPalette(theme));
        expect(out.p).toEqual(neutralPalette(theme));
      }
    }
  });

  it('isLegalScreen says so', () => {
    for (const s of legalScreens) expect(isLegalScreen(s)).toBe(true);
  });
});

describe('a mood screen wears the mood', () => {
  it.each(THEMES)('session shows the mood palette at the point it is given, %s', (theme) => {
    const mood = moodPalette(0.75, 0.25, 1, theme);
    const out: { p?: Palette } = {};
    const { root } = mount(<ScreenSurface screen="session" mood={{ point: { valence: 0.75, arousal: 0.25 }, recency: 1 }}><PaletteProbe out={out} /></ScreenSurface>, { theme });
    expect(isLegalScreen('session')).toBe(false);
    expect(root.findByType(InkCanvas).props.palette).toEqual(mood);
    expect(out.p).toEqual(mood);
  });
  it('without a mood it is neutral', () => {
    const { root } = mount(<ScreenSurface screen="session"><View /></ScreenSurface>);
    expect(root.findByType(InkCanvas).props.palette).toEqual(neutralPalette('night'));
  });
});

describe('T-03 one primary button per screen is held by the surface', () => {
  it('one is fine', () => {
    expect(() => mount(<ScreenSurface screen="session"><PrimaryButton label="א" onPress={() => undefined} /></ScreenSurface>)).not.toThrow();
  });
  it('two are refused', () => {
    expect(() => mount(<ScreenSurface screen="session"><PrimaryButton label="א" onPress={() => undefined} /><PrimaryButton label="ב" onPress={() => undefined} /></ScreenSurface>)).toThrow(/one primary button/i);
  });
});

describe('pebble placement', () => {
  it('every screen has a placement from the contract, scaled to the screen', () => {
    for (const screen of SCREENS) {
      const [x, y, r, opacity] = PEBBLE.layout.pebblePlacement.screens[screen];
      const base = placementFor(screen, PEBBLE.layout.baseScreen.widthDp, PEBBLE.layout.baseScreen.heightDp);
      expect(base).toEqual({ cx: x, cy: y, r, opacity });
      const wide = placementFor(screen, PEBBLE.layout.baseScreen.widthDp * 2, PEBBLE.layout.baseScreen.heightDp * 2);
      expect(wide.cx).toBeCloseTo(x * 2, 6);
      expect(wide.cy).toBeCloseTo(y * 2, 6);
    }
  });
  it('MG-243 the first frame: the pebble starts at 195, 360, r 98 (prototype sc :389), scaled like a placement', () => {
    expect(firstPlacement(390, 844)).toEqual({ cx: 195, cy: 360, r: 98, opacity: 1 });
    expect(firstPlacement(780, 1688)).toEqual({ cx: 390, cy: 720, r: 196, opacity: 1 });
  });
  it('MG-243 after its first frame the surface hands the canvas the screen\'s own place, so the canvas glides there', () => {
    const { root } = mount(<ScreenSurface screen="splash"><View /></ScreenSurface>);
    expect(root.findByType(InkCanvas).props.pebble.r).toBe(PEBBLE.layout.pebblePlacement.screens.splash[2]);
  });
  it('MG-214 sign-in at large text (LAYL :1427): 236 and r 56 above 100%, 200 and r 0 at 200%', () => {
    expect(placementFor('signIn', 390, 844)).toEqual({ cx: 195, cy: 282, r: 82, opacity: 1 });
    expect(placementFor('signIn', 390, 844, 1.3)).toEqual({ cx: 195, cy: 236, r: 56, opacity: 1 });
    expect(placementFor('signIn', 390, 844, 2)).toEqual({ cx: 195, cy: 200, r: 0, opacity: 1 });
    expect(placementFor('age', 390, 844, 1.3)).toEqual(placementFor('age', 390, 844));
  });
  it('MG-214 the surface reads the font scale for sign-in', () => {
    const { root } = mount(<ScreenSurface screen="signIn"><View /></ScreenSurface>, { widthDp: 390, fontScale: 1.3 });
    expect(root.findByType(InkCanvas).props.pebble.r).toBe(56);
  });
  it('T-14 the plain decoration is 64dp on small screens and absent at 200% text', () => {
    const small = mount(<ScreenSurface screen="age"><View /></ScreenSurface>, { widthDp: 360, fontScale: 1 });
    expect(small.root.findByType(InkCanvas).props.pebble.r).toBeLessThanOrEqual(PEBBLE.typography.rules.reflow.decorationShrinkSmallScreenPebbleDp);
    expect(small.root.findByType(InkCanvas).props.pebble.r).toBeGreaterThan(0);
    const big = mount(<ScreenSurface screen="age"><View /></ScreenSurface>, { widthDp: 390, fontScale: PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale });
    expect(big.root.findByType(InkCanvas).props.pebble).toBeNull();
    const normal = mount(<ScreenSurface screen="age"><View /></ScreenSurface>, { widthDp: 390, fontScale: 1 });
    expect(normal.root.findByType(InkCanvas).props.pebble.r).toBe(PEBBLE.layout.pebblePlacement.screens.age[2]);
  });
  it('a screen whose radius is 0 draws no pebble, only the ink', () => {
    const { root } = mount(<ScreenSurface screen="connect"><View /></ScreenSurface>);
    expect(root.findByType(InkCanvas).props.pebble).toBeNull();
  });
});

describe('T-15 the canvas is told when to freeze', () => {
  it('reduced motion freezes the ink; blur stays as the device allows', () => {
    const still = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { reducedMotion: true });
    expect(still.root.findByType(InkCanvas).props.frozen).toBe(true);
    const live = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { reducedMotion: false });
    expect(live.root.findByType(InkCanvas).props.frozen).toBe(false);
  });
  // Motion ruling 4 (BRIEF, 2026-12-23): battery saver runs the field at the prototype's .45 (:398) and changes nothing else; only
  // reduced motion stills it.
  it('battery saver slows the field, never stops it, and keeps the glass blur', () => {
    const { root } = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { lowPower: true });
    const canvas = root.findByType(InkCanvas).props;
    expect(canvas.frozen).toBe(false);
    expect(canvas.blur).toBe(true);
    expect(canvas.field.speed).toBeCloseTo(1.05 * 0.45, 10);
  });
  it('the field holds still under reduced motion: speed 0, no breath', () => {
    const { root } = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { reducedMotion: true });
    expect(root.findByType(InkCanvas).props.field.speed).toBe(0);
    expect(root.findByType(InkCanvas).props.breathing).toBe(false);
    expect(mount(<ScreenSurface screen="session"><View /></ScreenSurface>).root.findByType(InkCanvas).props.breathing).toBe(true);
  });
});

describe('the ink field is the shader, driven by the user\'s own tap', () => {
  const tap = (arousal: number): SurfaceMood => ({ point: { valence: 0.2, arousal }, recency: 0.85 });
  const speedOf = (mood?: SurfaceMood, env = {}) => mount(<ScreenSurface screen="session" mood={mood}><View /></ScreenSurface>, env).root.findByType(InkCanvas).props.field.speed;

  it('turns at 0.8 plus half the energy of the tap: a calm tap slower than an energetic one, a rest at the middle', () => {
    expect(speedOf(undefined)).toBeCloseTo(1.05, 10);
    expect(speedOf(tap(1))).toBeCloseTo(1.3, 10);
    expect(speedOf(tap(-1))).toBeCloseTo(0.8, 10);
  });

  it('is slowed to .45 in battery saver, whatever the tap (motion ruling 4)', () => {
    expect(speedOf(tap(1), { lowPower: true })).toBeCloseTo(1.3 * 0.45, 10);
  });

  it('is the layer opacity of the screen: its own scale, the colour it wears, the day boost', () => {
    const night = mount(<ScreenSurface screen="receipt"><View /></ScreenSurface>).root.findByType(InkCanvas).props.field;
    expect(night.opacity).toBeCloseTo(0.8 * 0.55, 10); // the receipt's ink scale 0.8, no colour yet
    const day = mount(<ScreenSurface screen="receipt"><View /></ScreenSurface>, { theme: 'day' }).root.findByType(InkCanvas).props.field;
    expect(day.opacity).toBeCloseTo(0.8 * 0.55 * 1.1, 10);
  });

  it('falls back to the blobs when the shader did not compile, and then the JS clock is the blobs\' own', () => {
    mockEffect.mockReturnValue({ status: 'fallback', reason: 'x' });
    expect(mount(<ScreenSurface screen="session"><View /></ScreenSurface>).root.findByType(InkCanvas).props.field).toBeNull();
  });

  it('tells the canvas whether this is an entry screen, and how much colour the pebble wears', () => {
    expect(mount(<ScreenSurface screen="splash"><View /></ScreenSurface>).root.findByType(InkCanvas).props.entry).toBe(true);
    expect(mount(<ScreenSurface screen="vault"><View /></ScreenSurface>).root.findByType(InkCanvas).props.entry).toBe(false);
    expect(mount(<ScreenSurface screen="session"><View /></ScreenSurface>).root.findByType(InkCanvas).props.mk).toBe(0);
    expect(mount(<ScreenSurface screen="session" mood={tap(0.4)}><View /></ScreenSurface>, { reducedMotion: true }).root.findByType(InkCanvas).props.mk).toBe(1);
  });

  it('a screen with no pebble gives the canvas none, and keeps its ink scale', () => {
    const { root } = mount(<ScreenSurface screen="vault"><View /></ScreenSurface>);
    expect(root.findByType(InkCanvas).props.pebble).toBeNull();
    expect(root.findByType(InkCanvas).props.field.opacity).toBeCloseTo(0.7 * 0.55, 10);
  });
});

describe('a list in the surface tells the glass tiles in it that it scrolled (A2)', () => {
  it('a scroll re-measures the tile, so its blur follows it', () => {
    function List() {
      const scroll = useGlassScroll();
      return <View testID="list" {...scroll}><GlassPanel usage="tiles" radius={20} testID="tile"><View /></GlassPanel></View>;
    }
    const { root } = mount(<ScreenSurface screen="session"><List /></ScreenSurface>, { blur: true });
    // The surface names its backdrop (glass -> surface), so a tile measures itself against that view, not the window.
    const view = root.findAll((n) => n.props?.testID === 'tile' && n.instance && typeof n.instance.measureLayout === 'function')[0];
    const measured = jest.fn();
    placedAt(view.instance, [0, 10, 200, 60], measured);
    const tile = root.findAll((n) => n.props?.testID === 'tile' && typeof n.type === 'string')[0];
    act(() => tile.props.onLayout({ nativeEvent: { layout: { width: 200, height: 60 } } }));
    expect(measured).toHaveBeenCalledTimes(1);
    act(() => root.findAll((n) => n.props?.testID === 'list' && typeof n.type === 'string')[0].props.onScroll());
    expect(measured).toHaveBeenCalledTimes(2);
  });
});

describe('B6 / B7 a layer over the screen', () => {
  const content = (root: ReturnType<typeof mount>['root']) => root.findAll((n) => n.props?.testID === 'screenSurface.content' && typeof n.type === 'string')[0];
  const sheetEl = (props: Partial<React.ComponentProps<typeof Sheet>> = {}) => (
    <Sheet visible title="t" onClose={() => undefined} actionBar={<PrimaryButton label="שמירה" onPress={() => undefined} testID="sheetPrimary" />} {...props}><View /></Sheet>
  );

  it('an open sheet hides the content behind it from TalkBack, a closed one does not', () => {
    const open = mount(<ScreenSurface screen="session" overlays={sheetEl()}><View /></ScreenSurface>);
    expect(content(open.root).props.importantForAccessibility).toBe('no-hide-descendants');
    expect(content(open.root).props.accessibilityElementsHidden).toBe(true);
    const closed = mount(<ScreenSurface screen="session" overlays={sheetEl({ visible: false })}><View /></ScreenSurface>);
    expect(content(closed.root).props.importantForAccessibility).not.toBe('no-hide-descendants');
    expect(content(closed.root).props.accessibilityElementsHidden).toBeFalsy();
  });

  it('the sheet itself is never in the hidden part', () => {
    const { root } = mount(<ScreenSurface screen="session" overlays={sheetEl()}><View /></ScreenSurface>);
    expect(content(root).findAll((n) => n.props?.testID === 'sheet')).toHaveLength(0);
    expect(root.findAll((n) => n.props?.testID === 'sheet' && typeof n.type === 'string')).toHaveLength(1);
  });

  it('an erasure dialog hides the content too, for as long as it is on screen', () => {
    const dlg = <ErasureDialog kind="delete moment" title="למחוק?" lines={[]} cancelLabel="ביטול" confirmLabel="למחוק" onCancel={() => undefined} onConfirm={() => undefined} />;
    const m = mount(<ScreenSurface screen="session" overlays={dlg}><View /></ScreenSurface>);
    expect(content(m.root).props.importantForAccessibility).toBe('no-hide-descendants');
    rerender(m, <ScreenSurface screen="session" overlays={null}><View /></ScreenSurface>);
    expect(content(m.root).props.importantForAccessibility).not.toBe('no-hide-descendants');
  });

  it('B7 the sheet opens its own primary scope: the screen keeps its primary and the sheet has one too', () => {
    const primaryFill = rgbaString(PEBBLE.themes.night.primary.fill);
    const fillOf = (root: ReturnType<typeof mount>['root'], id: string) => byTestId(root, id).findAll((n) => typeof n.type === 'string' && flat(n.props.style).backgroundColor !== undefined).map((n) => flat(n.props.style).backgroundColor)[0];
    const { root } = mount(
      <ScreenSurface screen="session" overlays={sheetEl()}><PrimaryButton label="המשך" onPress={() => undefined} testID="screenPrimary" /></ScreenSurface>,
    );
    expect(fillOf(root, 'screenPrimary')).toBe(primaryFill);
    expect(fillOf(root, 'sheetPrimary')).toBe(primaryFill);
  });

  it('a sheet that is open in the content part (not the overlays) is a mistake the build says so', () => {
    expect(() => mount(<ScreenSurface screen="session">{sheetEl()}</ScreenSurface>)).toThrow(/overlays/);
  });
});

// A stepped clock the surface's palette transitions run on.
function fakeTicker() {
  let now = 0;
  const timers = new Map<number, { fn: () => void; ms: number; next: number }>();
  let id = 0;
  const ticker: Ticker = {
    setInterval(fn, ms) { id += 1; timers.set(id, { fn, ms, next: now + ms }); return id; },
    clearInterval(h) { timers.delete(h as number); },
    now: () => now,
  };
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers.values()].filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      now = due.next;
      due.next += due.ms;
      act(() => due.fn());
    }
    now = end;
  };
  return { ticker, advance, count: () => timers.size };
}
const pal = (root: ReturnType<typeof mount>['root']) => root.findByType(InkCanvas).props.palette as Palette;
const MOODY: SurfaceMood = { point: { valence: 0.75, arousal: 0.25 }, recency: 1 };

describe('B11 the palette moves with the contract\'s time constants, inside the surface', () => {
  const surface = (f: ReturnType<typeof fakeTicker>, screen: React.ComponentProps<typeof ScreenSurface>['screen'], mood: SurfaceMood, extra: Partial<React.ComponentProps<typeof ScreenSurface>> = {}) => (
    <ScreenSurface screen={screen} mood={mood} ticker={f.ticker} {...extra}><View /></ScreenSurface>
  );

  it('to a legal screen the colour leaves in 0.3 s (63% of the way in 300 ms) and the palette is exactly neutral once it is done', () => {
    const f = fakeTicker();
    const m = mount(surface(f, 'session', MOODY));
    const colour = pal(m.root);
    expect(colour).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
    rerender(m, surface(f, 'vault', MOODY));
    expect(pal(m.root)).toEqual(colour); // not yet: nothing has been stepped
    f.advance(300);
    const mid = pal(m.root);
    const want = paletteOfState({ ...initialMoodState({ v: 0.75, a: 0.25, rec: 1, body: null, bodySource: false, colour: true }), mk: Math.exp(-1) }, null, 'night');
    for (const k of ['p', 's', 'a'] as const) {
      const [c, w] = [mid[k], want[k]].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
      c.forEach((v, i) => expect(Math.abs(v - w[i])).toBeLessThanOrEqual(6));
    }
    f.advance(3000);
    expect(pal(m.root)).toEqual(neutralPalette('night'));
    expect(f.count()).toBe(0); // at rest nothing wakes the JS thread
  });

  it('from neutral to colour it takes 1.1 s, slower than the way out', () => {
    const f = fakeTicker();
    const m = mount(surface(f, 'vault', MOODY));
    expect(pal(m.root)).toEqual(neutralPalette('night'));
    rerender(m, surface(f, 'session', MOODY));
    f.advance(300);
    const early = pal(m.root);
    const near = (a: Palette, b: Palette) => (['p', 's', 'a'] as const).every((k) => a[k] === b[k]);
    expect(near(early, neutralPalette('night'))).toBe(false);
    expect(near(early, moodPalette(0.75, 0.25, 1, 'night'))).toBe(false);
    f.advance(12000);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
  });

  it('a new mood point is approached at 0.8 per second: the palette is the one at the eased point, never a mix of two palettes', () => {
    const f = fakeTicker();
    const m = mount(surface(f, 'session', { point: { valence: -0.5, arousal: -0.5 }, recency: 1 }));
    rerender(m, surface(f, 'session', { point: { valence: 0.5, arousal: 0.5 }, recency: 1 }));
    f.advance(1200); // React hears of the colour on ticks of 100 ms (UI-955): a moment on a tick, held to the same limit
    const k = 1 - Math.exp(-1.2 * 0.8);
    const v = -0.5 + k;
    const got = pal(m.root);
    const want = moodPalette(v, v, 1, 'night');
    for (const slot of ['p', 's', 'a'] as const) {
      const [c, w] = [got[slot], want[slot]].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
      c.forEach((x, i) => expect(Math.abs(x - w[i])).toBeLessThanOrEqual(8));
    }
  });

  it('reduced motion: every change is at once, and nothing ticks', () => {
    const f = fakeTicker();
    const m = mount(surface(f, 'session', MOODY), { reducedMotion: true });
    rerender(m, surface(f, 'vault', MOODY), { reducedMotion: true });
    expect(pal(m.root)).toEqual(neutralPalette('night'));
    expect(f.count()).toBe(0);
  });

  it('the body palette is the source before a tap, and a tap moves off it at 0.8 s', () => {
    const f = fakeTicker();
    const m = mount(surface(f, 'session', { body: 'quiet' }));
    expect(pal(m.root)).toEqual(paletteOfState(initialMoodState({ v: 0, a: 0, rec: 0.85, body: 'quiet', bodySource: true, colour: true }), 'quiet', 'night'));
    rerender(m, surface(f, 'session', { body: 'quiet', point: { valence: 0.75, arousal: 0.25 }, recency: 1 }));
    f.advance(5000);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
  });
});

describe('B12 always neutral, and neutral on request', () => {
  it.each(['lockScreen', 'appLock'] as const)('%s is neutral whatever the mood, in both faces, and is not a legal surface of the contract', (screen) => {
    for (const theme of THEMES) {
      const { root } = mount(<ScreenSurface screen={screen} mood={MOODY}><View /></ScreenSurface>, { theme });
      expect(pal(root)).toEqual(neutralPalette(theme));
    }
    expect(isLegalScreen(screen)).toBe(false);
  });
  it('the neutral prop turns a mood screen neutral, and takes it off again', () => {
    const f = fakeTicker();
    const m = mount(<ScreenSurface screen="session" mood={MOODY} ticker={f.ticker}><View /></ScreenSurface>);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
    rerender(m, <ScreenSurface screen="session" mood={MOODY} ticker={f.ticker} neutral><View /></ScreenSurface>);
    f.advance(4000);
    expect(pal(m.root)).toEqual(neutralPalette('night'));
    rerender(m, <ScreenSurface screen="session" mood={MOODY} ticker={f.ticker}><View /></ScreenSurface>);
    f.advance(9000);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
  });
  it('a legal sheet over a mood screen turns the field neutral for as long as it is open', () => {
    const f = fakeTicker();
    const sheet = (visible: boolean) => <Sheet visible={visible} legal title="הסכמה" onClose={() => undefined}><View /></Sheet>;
    const m = mount(<ScreenSurface screen="session" mood={MOODY} ticker={f.ticker} overlays={sheet(false)}><View /></ScreenSurface>);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
    rerender(m, <ScreenSurface screen="session" mood={MOODY} ticker={f.ticker} overlays={sheet(true)}><View /></ScreenSurface>);
    f.advance(4000);
    expect(pal(m.root)).toEqual(neutralPalette('night'));
    rerender(m, <ScreenSurface screen="session" mood={MOODY} ticker={f.ticker} overlays={sheet(false)}><View /></ScreenSurface>);
    f.advance(9000);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
  });
  it('a sheet that is not legal leaves the colour alone', () => {
    const f = fakeTicker();
    const m = mount(<ScreenSurface screen="session" mood={MOODY} ticker={f.ticker} overlays={<Sheet visible title="t" onClose={() => undefined}><View /></Sheet>}><View /></ScreenSurface>);
    f.advance(4000);
    expect(pal(m.root)).toEqual(moodPalette(0.75, 0.25, 1, 'night'));
  });
});

describe('the tiles write the surface once a frame (5a)', () => {
  const rectOf = (y: number) => ({ x: 20, y, width: 200, height: 60, radius: 20, usage: 'tiles' as const });
  function Grab({ out }: { out: { sink?: GlassSink } }) {
    out.sink = React.useContext(GlassSinkContext) ?? undefined;
    return <View />;
  }
  const setup = () => {
    const queued: Array<() => void> = [];
    const frame = { request: (cb: () => void) => { queued.push(cb); return queued.length; }, cancel: jest.fn() };
    const out: { sink?: GlassSink } = {};
    const { root } = mount(<ScreenSurface screen="session" frame={frame}><Grab out={out} /></ScreenSurface>, { blur: true });
    return { queued, out, root, glass: () => root.findByType(InkCanvas).props.glass as unknown[] };
  };

  it('five tiles reporting in five native callbacks cost one write, on the next frame', () => {
    const { queued, out, glass } = setup();
    for (let i = 0; i < 5; i++) act(() => { out.sink!.set(`t${i}`, rectOf(100 + i * 70)); });
    expect(glass()).toHaveLength(0);
    expect(queued).toHaveLength(1);
    act(() => queued.shift()!());
    expect(glass()).toHaveLength(5);
    expect(queued).toHaveLength(0);
  });

  it('a removal rides the same frame as the sets around it', () => {
    const { queued, out, glass } = setup();
    act(() => { out.sink!.set('a', rectOf(100)); out.sink!.set('b', rectOf(200)); });
    act(() => queued.shift()!());
    act(() => { out.sink!.remove('a'); out.sink!.set('b', rectOf(150)); });
    expect(queued).toHaveLength(1);
    act(() => queued.shift()!());
    expect(glass()).toEqual([expect.objectContaining({ id: 'b', y: 150 })]);
  });

  it('a frame in which nothing moved writes nothing', () => {
    const { queued, out, root } = setup();
    act(() => { out.sink!.set('a', rectOf(100)); });
    act(() => queued.shift()!());
    const before = root.findByType(InkCanvas).props.glass;
    act(() => { out.sink!.set('a', rectOf(100)); });
    act(() => queued.shift()!());
    expect(root.findByType(InkCanvas).props.glass).toBe(before);
  });

  it('tells the tile whether the surface took it: a background-sized panel and an overlay are refused', () => {
    const { out } = setup();
    expect(out.sink!.set('a', rectOf(100))).toBe(true);
    expect(out.sink!.set('b', { ...rectOf(0), x: 0, width: 5000, height: 5000 })).toBe(false);
    expect(out.sink!.set('c', { ...rectOf(100), usage: 'sheets' })).toBe(false);
  });

  it('cancels a write still waiting for its frame when the surface unmounts', () => {
    const queued: Array<() => void> = [];
    const frame = { request: (cb: () => void) => { queued.push(cb); return 7; }, cancel: jest.fn() };
    const out: { sink?: GlassSink } = {};
    const m = mount(<ScreenSurface screen="session" frame={frame}><Grab out={out} /></ScreenSurface>, { blur: true });
    act(() => { out.sink!.set('a', rectOf(100)); });
    act(() => m.tree.unmount());
    expect(frame.cancel).toHaveBeenCalledWith(7);
  });
});

// The ink lane's scene (requests.md): the canvas makes the glide and the colour change on the UI thread, so the surface gives it
// where the screen is going, at once, and never re-renders on a glide tick (MB-507: the setState path the phone logged).
describe('the canvas is given the scene, never a glide', () => {
  it.each(['session', 'playing', 'body', 'vault'] as ScreenId[])('%s: scene.place is the placement itself on the first render, r 0 included', (screen) => {
    const { root } = mount(<ScreenSurface screen={screen}><View /></ScreenSurface>);
    const canvas = root.findByType(InkCanvas).props;
    const want = placementFor(screen, PEBBLE.layout.baseScreen.widthDp, canvas.height);
    expect(canvas.scene.place).toEqual({ cx: want.cx, cy: want.cy, r: want.r, opacity: want.opacity });
  });
  it('a screen change hands the new target over in the same render, with nothing in between', () => {
    const r = mount(<ScreenSurface screen="session"><View /></ScreenSurface>);
    const seen: number[] = [];
    rerender(r, <ScreenSurface screen="playing"><View /></ScreenSurface>);
    seen.push(r.root.findByType(InkCanvas).props.scene.place.r);
    expect(seen).toEqual([placementFor('playing', PEBBLE.layout.baseScreen.widthDp, r.root.findByType(InkCanvas).props.height).r]);
  });
  it('scene.mood is the target of the colour: the tap, its recency, the body and whether the screen wears colour', () => {
    const tapped = mount(<ScreenSurface screen="session" mood={{ point: { valence: 0.4, arousal: -0.2 }, recency: 0.65 }}><View /></ScreenSurface>).root.findByType(InkCanvas).props.scene.mood;
    expect(tapped).toEqual({ v: 0.4, a: -0.2, rec: 0.65, body: null, bodySource: false, colour: true });
    const legal = mount(<ScreenSurface screen="document" mood={{ point: { valence: 0.4, arousal: -0.2 } }}><View /></ScreenSurface>).root.findByType(InkCanvas).props.scene.mood;
    expect(legal.colour).toBe(false);
  });
  it('battery saver slows the field to the prototype\'s share and does not stop it; reduced motion stops it', () => {
    const saver = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { lowPower: true }).root.findByType(InkCanvas).props;
    expect(saver.frozen).toBe(false);
    expect(saver.saver).toBe(true);
    expect(saver.field.speed).toBeGreaterThan(0);
    expect(saver.field.speed).toBeLessThan(mount(<ScreenSurface screen="session"><View /></ScreenSurface>).root.findByType(InkCanvas).props.field.speed);
    expect(mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { reducedMotion: true }).root.findByType(InkCanvas).props.frozen).toBe(true);
  });
});

// glass -> surface (requests.md): a sheet, a dialog and the toast blur the screen behind them, so the sink names that picture:
// the canvas and the content, never the overlays (an overlay must not be in its own picture).
describe('the sink names the picture behind the overlays', () => {
  function SinkProbe({ out }: { out: { sink?: GlassSink } }) {
    out.sink = React.useContext(GlassSinkContext) ?? undefined;
    return <View />;
  }
  it('backdrop() is the host of a view holding the canvas and the content, and the overlays are outside it', () => {
    const out: { sink?: GlassSink } = {};
    const { root } = mount(<ScreenSurface screen="session" overlays={<View testID="an-overlay" />}><SinkProbe out={out} /></ScreenSurface>);
    const behind = root.findByProps({ testID: 'screenSurface.behind' });
    expect(behind.findAllByType(InkCanvas)).toHaveLength(1);
    expect(behind.findAllByProps({ testID: 'screenSurface.content' }).length).toBeGreaterThan(0);
    expect(behind.findAllByProps({ testID: 'an-overlay' })).toHaveLength(0);
    expect(typeof out.sink?.backdrop).toBe('function');
    expect(behind.props.collapsable).toBe(false);
  });
  it('root() is the view that holds both: what an overlay is placed against, because a view is placed only against one it lies in (F-15)', () => {
    const out: { sink?: GlassSink } = {};
    const { root } = mount(<ScreenSurface screen="session" overlays={<View testID="an-overlay" />}><SinkProbe out={out} /></ScreenSurface>);
    const inTree = (id: string) => root.findAll((n) => n.props?.testID === id && n.instance && typeof n.instance.measureLayout === 'function')[0].instance;
    const outer = out.sink?.root?.();
    expect(outer === inTree('screenSurface')).toBe(true); // compared here: a failure that prints a view breaks jest's worker
    for (const id of ['an-overlay', 'screenSurface.behind', 'screenSurface.content']) expect(liesIn(outer, inTree(id))).toBe(true);
    expect(liesIn(out.sink?.backdrop?.(), inTree('an-overlay'))).toBe(false);
    expect(root.findAll((n) => n.props?.testID === 'screenSurface' && typeof n.type === 'string')[0].props.collapsable).toBe(false);
  });
});

// The "live background" setting (s.device.prefs.liveField, prototype fieldOn): off, the field stands still and wears the
// opacity the contract gives a field that is off.
describe('the live background setting', () => {
  it('off: frozen, and the field at its off opacity; on (the default): as before', () => {
    const off = mount(<ScreenSurface screen="session" liveField={false}><View /></ScreenSurface>).root.findByType(InkCanvas).props;
    expect(off.frozen).toBe(true);
    expect(off.field.speed).toBe(0);
    expect(off.field.opacity).toBeCloseTo(inkOpacity({ theme: 'night', mk: 0, fieldOn: false, ink: 1 }), 10);
    const on = mount(<ScreenSurface screen="session"><View /></ScreenSurface>).root.findByType(InkCanvas).props;
    expect(on.frozen).toBe(false);
    expect(on.field.opacity).toBeCloseTo(inkOpacity({ theme: 'night', mk: 0, fieldOn: true, ink: 1 }), 10);
  });
});

// In English the scene stands mirrored (prototype :391, x = 390 - x): the e-mail form's small pebble moves to the other corner;
// a centred pebble stays where it is.
describe('the scene is mirrored in English', () => {
  it('the e-mail pebble at width - x, a centred one unchanged', () => {
    const he = mount(<ScreenSurface screen="emailForm"><View /></ScreenSurface>).root.findByType(InkCanvas).props.scene.place;
    const en = mount(<ScreenSurface screen="emailForm" mirrored><View /></ScreenSurface>).root.findByType(InkCanvas).props.scene.place;
    const centred = (m?: boolean) => mount(<ScreenSurface screen="session" mirrored={m}><View /></ScreenSurface>).root.findByType(InkCanvas).props.scene.place.cx;
    const width = 2 * centred(false);
    expect(he.cx).toBeLessThan(width / 2);
    expect(en.cx).toBeCloseTo(width - he.cx, 6);
    expect({ cy: en.cy, r: en.r }).toEqual({ cy: he.cy, r: he.r });
    expect(centred(true)).toBeCloseTo(centred(false), 6);
  });
});

// The glass lane's request: the palette scope carries `mk` (how far the mood colour is in, 0 neutral to 1) beside the palette,
// so plain glass outside the canvas can follow a fade to the neutral ink.
describe('the palette scope carries mk', () => {
  function MkProbe({ out }: { out: { mk?: number } }) {
    out.mk = usePG().mk;
    return <View />;
  }
  it('0 on a neutral surface, and the surface\'s own mk under it', () => {
    const out: { mk?: number } = {};
    mount(<ScreenSurface screen="session"><MkProbe out={out} /></ScreenSurface>);
    expect(out.mk).toBe(0);
    const canvas: { mk?: number } = {};
    const r = mount(<ScreenSurface screen="session" mood={{ point: { valence: 0.6, arousal: 0.4 }, recency: 1 }}><MkProbe out={canvas} /></ScreenSurface>);
    expect(typeof canvas.mk).toBe('number');
    expect(canvas.mk).toBe(r.root.findByType(InkCanvas).props.mk);
  });
});
