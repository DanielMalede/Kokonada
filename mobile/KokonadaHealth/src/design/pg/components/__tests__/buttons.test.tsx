// T-03 one primary button per screen, ivory fill, never mood-tinted; the secondary glass pill and the quiet text button.
import React from 'react';
import { Animated, Text, View } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { fontStyleFor } from '../../type/typeScale';
import { byTestId, findPressable, flat, mount, rerender, textOf } from '../../__tests__/__fixtures__/render';
import { PaletteScope } from '../../theme/PGProvider';
import { PrimaryButton, PrimaryScope, QuietButton, SecondaryButton } from '../Buttons';

const THEMES = ['night', 'day'] as const;
const visualOf = (root: ReturnType<typeof mount>['root']) => flat(root.findAllByType(Animated.View)[0].props.style);
/** The glass pill's face: the panel inside the view that scales. */
const glassOf = (root: ReturnType<typeof mount>['root']) => flat(byTestId(root, 'secondaryButton.visual').props.style);

describe('T-03 the primary button', () => {
  it.each(THEMES)('the fill is themes.%s.primary.fill and the text is primary.text', (theme) => {
    const { root } = mount(<PrimaryButton label="המשך" onPress={() => undefined} />, { theme });
    const v = visualOf(root);
    expect(v.backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].primary.fill));
    expect(flat(root.findByType(Text).props.style).color).toBe(rgbaString(PEBBLE.themes[theme].primary.text));
  });

  it('is a pill, at least 50dp high, at weight 600, drawn at the body step', () => {
    const { root } = mount(<PrimaryButton label="המשך" onPress={() => undefined} />);
    const v = visualOf(root);
    expect(v.minHeight).toBeGreaterThanOrEqual(PEBBLE.components.primaryButton.heightMinDp);
    expect(v.borderRadius).toBe(PEBBLE.radius.pill);
    const text = flat(root.findByType(Text).props.style);
    expect(text.fontFamily).toMatch(/SemiBold|Heebo/);
    expect(text.fontSize).toBe(PEBBLE.typography.scale.body.sizeSp['100%']);
  });

  it('its view is at least 48dp on both sides', () => {
    const { root } = mount(<PrimaryButton label="המשך" onPress={() => undefined} />);
    const outer = flat(findPressable(root).props.style);
    expect(outer.minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
  });

  it('the fill never changes with the mood: 16 anchors, 5 body words, the neutral palette, both themes', () => {
    for (const theme of THEMES) {
      const palettes = [
        ...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)),
        ...BODY_WORDS.map((w) => bodyPalette(w, theme)),
        neutralPalette(theme),
      ];
      expect(palettes).toHaveLength(MOOD_ANCHORS.length + BODY_WORDS.length + 1);
      for (const palette of palettes) {
        const { root } = mount(<PaletteScope palette={palette}><PrimaryButton label="המשך" onPress={() => undefined} /></PaletteScope>, { theme });
        expect(visualOf(root).backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].primary.fill));
      }
    }
  });

  it.each(THEMES)('busy it is the plain glass cta, 50 high at 16/500 in the second ink, and does not press (:484, :651), %s', (theme) => {
    const busy = mount(<PrimaryButton label="שמירה" busyLabel="שומרים…" busy onPress={() => undefined} />, { theme });
    const glass = flat(byTestId(busy.root, 'primaryButton.visual').props.style);
    const twin = flat(byTestId(mount(<SecondaryButton size="cta" label="x" onPress={() => undefined} />, { theme }).root, 'secondaryButton.visual').props.style);
    expect(glass.backgroundColor).toEqual(twin.backgroundColor);
    expect([glass.minHeight, glass.borderRadius, glass.borderColor]).toEqual([PEBBLE.components.primaryButton.heightMinDp, twin.borderRadius, twin.borderColor]);
    const text = flat(busy.root.findByType(Text).props.style);
    expect([text.fontSize, text.fontFamily, text.color]).toEqual([16, fontStyleFor('body', 500).style.fontFamily, rgbaString(PEBBLE.themes[theme].text[2])]);
    const timing = jest.spyOn(Animated, 'timing');
    act(() => findPressable(busy.root).props.onPressIn());
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
  });

  it('a button that turns busy under the finger comes back to its size when the finger goes', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const m = mount(<PrimaryButton label="שמירה" onPress={() => undefined} />);
    act(() => findPressable(m.root).props.onPressIn());
    rerender(m, <PrimaryButton label="שמירה" busy onPress={() => undefined} />);
    act(() => findPressable(m.root).props.onPressOut());
    expect(timing.mock.calls.map((c) => (c[1] as { toValue: number }).toValue)).toEqual([0.98, 1]);
    timing.mockRestore();
  });

  it('the fill is the same pressed and enabled', () => {
    const pressed = mount(<PrimaryButton label="שמירה" onPress={() => undefined} />);
    act(() => findPressable(pressed.root).props.onPressIn());
    expect(visualOf(pressed.root).backgroundColor).toBe(rgbaString(PEBBLE.themes.night.primary.fill));
  });

  it('busy shows the busy text with no spinner, and ignores presses', () => {
    const onPress = jest.fn();
    const { root } = mount(<PrimaryButton label="שמירה" busyLabel="שומרים…" busy onPress={onPress} />);
    expect(textOf(root)).toBe('שומרים…');
    expect(root.findAll((n) => String((n.type as { displayName?: string }).displayName ?? '') === 'ActivityIndicator')).toHaveLength(0);
    act(() => findPressable(root).props.onPress?.());
    expect(onPress).not.toHaveBeenCalled();
    expect(findPressable(root).props.accessibilityState).toMatchObject({ busy: true });
  });

  it('disabled is the dashed outline, not the ivory fill (OPEN-24)', () => {
    const { root } = mount(<PrimaryButton label="המשך" onPress={() => undefined} disabled />);
    const v = visualOf(root);
    expect(v.borderStyle).toBe('dashed');
    expect(v.borderColor).toBe(rgbaString(PEBBLE.themes.night.primary.disabled.border));
    expect(v.backgroundColor).toBe(rgbaString(PEBBLE.themes.night.primary.disabled.fill));
    expect(v.backgroundColor).not.toBe(rgbaString(PEBBLE.themes.night.primary.fill));
  });

  it('the no-Spotify label is the caller\'s: the button shows the label it is given', () => {
    const { root } = mount(<PrimaryButton label="לשמור את הרגע" onPress={() => undefined} />);
    expect(textOf(root)).toBe('לשמור את הרגע');
  });
});

describe('T-03 one primary button per screen', () => {
  const two = (
    <PrimaryScope>
      <PrimaryButton label="א" onPress={() => undefined} />
      <PrimaryButton label="ב" onPress={() => undefined} />
    </PrimaryScope>
  );

  it('a screen with one primary button renders', () => {
    const { root } = mount(<PrimaryScope><PrimaryButton label="א" onPress={() => undefined} /></PrimaryScope>);
    expect(root.findAllByType(PrimaryButton)).toHaveLength(1);
  });

  it('a second primary button in the same screen is refused', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => mount(two)).toThrow(/one primary button/i);
    spy.mockRestore();
  });

  it('in a release build the second is drawn as a glass secondary, so a layout bug never shows two ivory buttons', () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const dev = g.__DEV__;
    g.__DEV__ = false;
    try {
      const { root } = mount(two);
      const ivory = rgbaString(PEBBLE.themes.night.primary.fill);
      const fills = root.findAllByType(Animated.View).map((n) => flat(n.props.style).backgroundColor);
      expect(fills.filter((f) => f === ivory)).toHaveLength(1);
    } finally {
      g.__DEV__ = dev;
    }
  });

  it('two screens, one each, are fine', () => {
    expect(() => mount(<View><PrimaryScope><PrimaryButton label="א" onPress={() => undefined} /></PrimaryScope><PrimaryScope><PrimaryButton label="ב" onPress={() => undefined} /></PrimaryScope></View>)).not.toThrow();
  });

  it('a button that unmounts frees the slot', () => {
    const m = mount(<PrimaryScope><PrimaryButton label="א" onPress={() => undefined} /></PrimaryScope>);
    rerender(m, <PrimaryScope><View /></PrimaryScope>);
    expect(() => rerender(m, <PrimaryScope><PrimaryButton label="ב" onPress={() => undefined} /></PrimaryScope>)).not.toThrow();
  });
});

describe('the secondary button (glass pill)', () => {
  it.each(THEMES)('is 40dp tall inside a 48dp view, glass fill and the control border, %s', (theme) => {
    const { root } = mount(<SecondaryButton label="ביטול" onPress={() => undefined} />, { theme });
    const v = glassOf(root);
    expect(v.minHeight).toBe(PEBBLE.components.secondaryButton.visualHeightDp);
    expect(v.height).toBeUndefined();
    expect(flat(findPressable(root).props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
    expect(v.borderColor).toBe(rgbaString(PEBBLE.themes[theme].controlBorder));
    expect(v.borderRadius).toBe(PEBBLE.radius.pill);
  });
  it('never takes the primary fill', () => {
    const { root } = mount(<SecondaryButton label="ביטול" onPress={() => undefined} />);
    expect(glassOf(root).backgroundColor).not.toBe(rgbaString(PEBBLE.themes.night.primary.fill));
  });
  it('text is the label step at the text colour', () => {
    const { root } = mount(<SecondaryButton label="ביטול" onPress={() => undefined} />);
    expect(flat(root.findByType(Text).props.style).fontSize).toBe(PEBBLE.typography.scale.label.sizeSp['100%']);
  });
});

describe('B5 nothing is a fixed height: text at 200% grows the control', () => {
  it('the secondary pill is a minHeight with padding, at font scale 2.0 and 1.0', () => {
    for (const fontScale of [1, 2]) {
      const { root } = mount(<SecondaryButton label="ביטול" onPress={() => undefined} />, { fontScale });
      const v = glassOf(root);
      expect(v.height).toBeUndefined();
      expect(v.maxHeight).toBeUndefined();
      expect(v.minHeight).toBe(PEBBLE.components.secondaryButton.visualHeightDp);
      expect(Number(v.paddingVertical)).toBeGreaterThan(0);
    }
  });
});

describe('the quiet button (text)', () => {
  it('is a 48dp text button at the text.2 colour', () => {
    const { root } = mount(<QuietButton label="אחר כך" onPress={() => undefined} />);
    expect(flat(findPressable(root).props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.components.quietButton.heightDp);
    expect(flat(root.findByType(Text).props.style).color).toBe(rgbaString(PEBBLE.themes.night.text[2]));
  });
  it('has no fill and no border', () => {
    const { root } = mount(<QuietButton label="אחר כך" onPress={() => undefined} />);
    const v = visualOf(root);
    expect(v.backgroundColor).toBeUndefined();
    expect(v.borderWidth).toBeUndefined();
  });
});

describe('D the quiet and the secondary button read as the prototype', () => {
  it('the quiet button is 14sp (the label step) at weight 400', () => {
    const style = flat(mount(<QuietButton label="אחר כך" onPress={() => undefined} />).root.findByType(Text).props.style);
    expect(style.fontSize).toBe(PEBBLE.typography.scale.label.sizeSp['100%']);
    expect(style.fontFamily).toBe(fontStyleFor('label', 400).style.fontFamily);
  });
  it('the secondary pill is drawn at weight 500', () => {
    const style = flat(mount(<SecondaryButton label="ביטול" onPress={() => undefined} />).root.findByType(Text).props.style);
    expect(style.fontFamily).toBe(fontStyleFor('label', 500).style.fontFamily);
  });
});
