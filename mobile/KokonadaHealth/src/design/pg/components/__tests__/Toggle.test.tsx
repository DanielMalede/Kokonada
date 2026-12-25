// T-17 toggle: 46 by 28dp, thumb 22dp, neutral colours, thumb on the left means on in Hebrew, state announced.
import React from 'react';
import { Animated } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { PaletteScope } from '../../theme/PGProvider';
import { findPressable, flat, mount, rerender } from '../../__tests__/__fixtures__/render';
import { Toggle, thumbLeft } from '../Toggle';

const T = PEBBLE.components.toggle;
const THEMES = ['night', 'day'] as const;
const track = (root: ReturnType<typeof mount>['root']) => flat(root.findAll((n) => n.props?.testID === 'toggle.track')[0].props.style);
const trackOn = (root: ReturnType<typeof mount>['root']) => flat(root.findAll((n) => n.props?.testID === 'toggle.track.on')[0].props.style);
const shownOpacity = (root: ReturnType<typeof mount>['root']) => { const o = trackOn(root).opacity as number | { __getValue(): number }; return typeof o === 'number' ? o : o.__getValue(); };
const thumbNode = (root: ReturnType<typeof mount>['root']) => root.findAll((n) => n.props?.testID === 'toggle.thumb' && n.type === Animated.View)[0] ?? root.findAll((n) => n.props?.testID === 'toggle.thumb')[0];
const thumbStyle = (root: ReturnType<typeof mount>['root']) => flat(thumbNode(root).props.style);
/** The thumb's final physical left edge: its base left plus the translateX it rests at. */
const restingLeft = (root: ReturnType<typeof mount>['root'], direction: 'rtl' | 'ltr') => {
  const s = thumbStyle(root);
  const tx = (s.transform as Array<{ translateX: Animated.Value | number }>)[0].translateX;
  const x = typeof tx === 'number' ? tx : (tx as unknown as { __getValue(): number }).__getValue();
  const ring = PEBBLE.components.selectedState.ringWidthDp;
  // The thumb is placed from the logical start of the track's inner edge (`start`), so on a right-to-left device the start is
  // the right edge (React Native resolves it; the jest renderer has no layout, so this resolves it by the declared direction).
  const start = s.start as number;
  const base = direction === 'rtl' ? T.widthDp - ring - start - T.thumbDp : start + ring;
  return base + x;
};

describe('T-17 size', () => {
  it('46 by 28dp, thumb 22dp, 3dp inset, 18dp travel (from the contract)', () => {
    expect([T.widthDp, T.heightDp, T.thumbDp, T.insetDp, T.travelDp]).toEqual([46, 28, 22, 3, 18]);
    const { root } = mount(<Toggle value={false} onChange={() => undefined} label="x" />);
    expect(track(root).width).toBe(T.widthDp);
    expect(track(root).height).toBe(T.heightDp);
    expect(thumbStyle(root).width).toBe(T.thumbDp);
    expect(thumbStyle(root).height).toBe(T.thumbDp);
  });
  it('the row is a 48dp pressable', () => {
    const { root } = mount(<Toggle value={false} onChange={() => undefined} label="x" />);
    expect(flat(findPressable(root).props.style).minHeight).toBeGreaterThanOrEqual(T.rowPressableMinDp);
  });
});

describe('T-17 colours are neutral, never the mood', () => {
  it.each(THEMES)('on and off use the toggle tokens of %s', (theme) => {
    const t = PEBBLE.themes[theme].toggle;
    const on = mount(<Toggle value label="x" onChange={() => undefined} />, { theme });
    // the on colour lies over the off track and fades in with the slide (prototype :66, background .3s)
    expect(trackOn(on.root).backgroundColor).toBe(rgbaString(t.trackOn));
    expect(shownOpacity(on.root)).toBe(1);
    expect(thumbStyle(on.root).backgroundColor).toBe(rgbaString(t.thumbOn));
    const off = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { theme });
    expect(shownOpacity(off.root)).toBe(0);
    expect(track(off.root).backgroundColor).toBe(rgbaString(t.trackOff));
    expect(track(off.root).borderColor).toBe(rgbaString(t.trackOffRing));
    expect(thumbStyle(off.root).backgroundColor).toBe(rgbaString(t.thumbOff));
  });
  it('no mood, body or neutral palette changes it', () => {
    const baseline = trackOn(mount(<Toggle value label="x" onChange={() => undefined} />).root).backgroundColor;
    const palettes = [...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, 'night')), ...BODY_WORDS.map((w) => bodyPalette(w, 'night'))];
    for (const palette of palettes) {
      const { root } = mount(<PaletteScope palette={palette}><Toggle value label="x" onChange={() => undefined} /></PaletteScope>);
      expect(trackOn(root).backgroundColor).toBe(baseline);
    }
  });
});

describe('T-17 right to left: the thumb on the left means on', () => {
  it('thumbLeft puts the resting thumb on the logical start side, moving toward the end when on', () => {
    expect(thumbLeft(false, 'ltr')).toBe(T.insetDp);
    expect(thumbLeft(true, 'ltr')).toBe(T.insetDp + T.travelDp);
    expect(thumbLeft(false, 'rtl')).toBe(T.widthDp - T.insetDp - T.thumbDp);
    expect(thumbLeft(true, 'rtl')).toBe(T.insetDp);
  });
  it('Hebrew: on is the thumb at the left edge, off is at the right edge', () => {
    const DIR = 'rtl' as const;
    const on = mount(<Toggle value label="x" onChange={() => undefined} />, { direction: 'rtl' });
    const off = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { direction: 'rtl' });
    expect(restingLeft(on.root, DIR)).toBe(T.insetDp);
    expect(restingLeft(off.root, DIR)).toBe(T.widthDp - T.insetDp - T.thumbDp);
    expect(restingLeft(on.root, DIR)).toBeLessThan(restingLeft(off.root, DIR));
  });
  it('English: on is the thumb at the right edge', () => {
    const DIR = 'ltr' as const;
    const on = mount(<Toggle value label="x" onChange={() => undefined} />, { direction: 'ltr' });
    const off = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { direction: 'ltr' });
    expect(restingLeft(on.root, DIR)).toBeGreaterThan(restingLeft(off.root, DIR));
    expect(restingLeft(on.root, DIR)).toBe(T.widthDp - T.insetDp - T.thumbDp);
  });
});

describe('A3 the thumb is placed from the logical start, never from a physical left', () => {
  it.each(['rtl', 'ltr'] as const)('%s: start is the 3dp inset (less the ring), there is no left, and the travel is 18 toward the logical end', (direction) => {
    const off = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { direction });
    const on = mount(<Toggle value label="x" onChange={() => undefined} />, { direction });
    for (const m of [off, on]) {
      const s = thumbStyle(m.root);
      expect(s.start).toBe(T.insetDp - PEBBLE.components.selectedState.ringWidthDp);
      expect(s.left).toBeUndefined();
      expect(s.right).toBeUndefined();
    }
    const tx = (m: typeof on) => {
      const v = (thumbStyle(m.root).transform as Array<{ translateX: Animated.Value | number }>)[0].translateX;
      return typeof v === 'number' ? v : (v as unknown as { __getValue(): number }).__getValue();
    };
    expect(tx(off)).toBe(0);
    expect(tx(on)).toBe(direction === 'rtl' ? -T.travelDp : T.travelDp);
  });
});

describe('T-17 the state is announced', () => {
  it('"פועל" when on, "כבוי" when off, as a switch', () => {
    const on = findPressable(mount(<Toggle value label="התראות" onChange={() => undefined} />).root);
    const off = findPressable(mount(<Toggle value={false} label="התראות" onChange={() => undefined} />).root);
    expect(on.props.accessibilityRole).toBe('switch');
    expect(on.props.accessibilityState).toMatchObject({ checked: true });
    expect(on.props.accessibilityValue).toEqual({ text: PEBBLE.components.toggle.stateAnnounced[0] });
    expect(off.props.accessibilityState).toMatchObject({ checked: false });
    expect(off.props.accessibilityValue).toEqual({ text: PEBBLE.components.toggle.stateAnnounced[1] });
    expect(on.props.accessibilityLabel).toBe('התראות');
  });
  it('asks the page for the other state on a press', () => {
    const onChange = jest.fn();
    const { root } = mount(<Toggle value={false} label="x" onChange={onChange} />);
    act(() => findPressable(root).props.onPress());
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('T-15 / T-16 the slide', () => {
  let timing: jest.SpyInstance;
  beforeEach(() => { timing = jest.spyOn(Animated, 'timing'); });
  afterEach(() => timing.mockRestore());

  it('slides over the contract duration (300 ms) when the value changes', () => {
    const m = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { reducedMotion: false });
    rerender(m, <Toggle value label="x" onChange={() => undefined} />, { reducedMotion: false });
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: PEBBLE.motion.toggleSlide }));
  });

  it('with reduced motion it jumps: no animation starts, the thumb is at its new place', () => {
    const m = mount(<Toggle value={false} label="x" onChange={() => undefined} />, { reducedMotion: true, direction: 'ltr' });
    rerender(m, <Toggle value label="x" onChange={() => undefined} />, { reducedMotion: true, direction: 'ltr' });
    expect(timing).not.toHaveBeenCalled();
    expect(restingLeft(m.root, 'ltr')).toBe(T.widthDp - T.insetDp - T.thumbDp);
  });
});
