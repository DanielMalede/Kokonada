// T-08 legal and entry screens are never mood-tinted; T-03 one primary per screen is a property of the screen surface;
// the ink and the pebble sit where the contract puts them for each screen.
import React from 'react';
import { View } from 'react-native';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { PrimaryButton } from '../../components/Buttons';
import { mount } from '../../__tests__/__fixtures__/render';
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
