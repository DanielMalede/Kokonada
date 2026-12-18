// T-08 legal and entry screens are never mood-tinted; T-03 one primary per screen is a property of the screen surface;
// the ink and the pebble sit where the contract puts them for each screen.
import React from 'react';
import { View } from 'react-native';
import { act } from 'react-test-renderer';
import { GlassPanel, useGlassScroll } from '../../glass/GlassPanel';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { PrimaryButton } from '../../components/Buttons';
import { rgbaString } from '../../color/colour';
import { Sheet } from '../../components/Sheet';
import { ErasureDialog } from '../../components/ErasureDialog';
import { byTestId, flat, mount, rerender } from '../../__tests__/__fixtures__/render';
import { usePG } from '../../theme/PGProvider';
import { InkCanvas } from '../../ink/InkCanvas';
import { LEGAL_SURFACE_SCREENS, SCREENS, isLegalScreen, placementFor, type ScreenId } from '../screens';
import { ScreenSurface } from '../ScreenSurface';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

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
      const fixtures: Palette[] = [
        ...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)),
        ...BODY_WORDS.map((w) => bodyPalette(w, theme)),
        neutralPalette(theme),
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
  it.each(THEMES)('session shows the mood palette it is given, %s', (theme) => {
    const mood = moodPalette(0.75, 0.25, 1, theme);
    const out: { p?: Palette } = {};
    const { root } = mount(<ScreenSurface screen="session" mood={mood}><PaletteProbe out={out} /></ScreenSurface>, { theme });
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
  it('low power freezes the ink and turns blur off', () => {
    const { root } = mount(<ScreenSurface screen="session"><View /></ScreenSurface>, { lowPower: true });
    expect(root.findByType(InkCanvas).props.frozen).toBe(true);
    expect(root.findByType(InkCanvas).props.blur).toBe(false);
  });
});

describe('a list in the surface tells the glass tiles in it that it scrolled (A2)', () => {
  it('a scroll re-measures the tile, so its blur follows it', () => {
    function List() {
      const scroll = useGlassScroll();
      return <View testID="list" {...scroll}><GlassPanel usage="tiles" radius={20} testID="tile"><View /></GlassPanel></View>;
    }
    const { root } = mount(<ScreenSurface screen="session"><List /></ScreenSurface>, { blur: true });
    const view = root.findAll((n) => n.props?.testID === 'tile' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    const measured = jest.fn((cb: (x: number, y: number) => void) => cb(0, 10));
    view.instance.measureInWindow = measured;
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
