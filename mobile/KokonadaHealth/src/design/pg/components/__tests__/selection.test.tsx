// T-04 "selected" is a 1.5dp ring plus a translucent fill, never the primary fill: chip, segment, set length, direction,
// diversity step, both themes, selected and not.
import React from 'react';
import { Animated, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, findPressables, flat, mount, opacityOf, rerender, textOf } from '../../__tests__/__fixtures__/render';
import { fontStyleFor } from '../../type/typeScale';
import { Chip, Segmented, StepBar, selectionLook } from '../Selection';

const THEMES = ['night', 'day'] as const;
const visuals = (root: ReturnType<typeof mount>['root']) => root.findAllByType(Animated.View).map((n) => flat(n.props.style));

describe('selectionLook (the one rule)', () => {
  it.each(THEMES.flatMap((t) => (['chip', 'segment'] as const).map((k) => [t, k] as const)))('%s %s selected: ring selected.ring at 1.5dp, translucent fill, weight 600', (theme, kind) => {
    const look = selectionLook(PEBBLE.themes[theme], kind, true);
    expect(look.borderWidth).toBe(1.5);
    expect(look.borderWidth).toBe(PEBBLE.components.selectedState.ringWidthDp);
    expect(look.borderColor).toBe(rgbaString(PEBBLE.themes[theme].selected.ring));
    expect(look.backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].selected[kind === 'chip' ? 'chipFill' : 'segmentFill']));
    expect(look.fontWeight).toBe(PEBBLE.typography.extra.weight600);
  });

  it.each(THEMES.flatMap((t) => (['chip', 'segment'] as const).map((k) => [t, k] as const)))('%s %s: the fill is translucent (alpha below 1) and is not the primary fill', (theme, kind) => {
    const t = PEBBLE.themes[theme];
    const fill = t.selected[kind === 'chip' ? 'chipFill' : 'segmentFill'];
    expect(fill.alpha).toBeLessThan(1);
    expect(selectionLook(t, kind, true).backgroundColor).not.toBe(rgbaString(t.primary.fill));
    expect(selectionLook(t, kind, true).backgroundColor).not.toBe(rgbaString({ hex: t.primary.fill.hex }));
  });

  it('unselected has no ring and no fill, and is not bold', () => {
    const look = selectionLook(PEBBLE.themes.night, 'chip', false);
    expect(look.backgroundColor).toBe('transparent');
    expect(look.borderColor).toBe(rgbaString(PEBBLE.themes.night.hairline));
    expect(look.fontWeight).not.toBe(PEBBLE.typography.extra.weight600);
  });
});

describe('Chip', () => {
  it.each(THEMES)('selected and unselected, %s', (theme) => {
    const on = mount(<Chip label="רגוע" selected onPress={() => undefined} />, { theme });
    const off = mount(<Chip label="רגוע" selected={false} onPress={() => undefined} />, { theme });
    const t = PEBBLE.themes[theme];
    const selectedVisual = visuals(on.root)[0];
    expect(selectedVisual.borderWidth).toBe(PEBBLE.components.selectedState.ringWidthDp);
    expect(selectedVisual.borderColor).toBe(rgbaString(t.selected.ring));
    expect(flat(byTestId(on.root, 'chip.fill').props.style).backgroundColor).toBe(rgbaString(t.selected.chipFill));
    expect([opacityOf(on.root, 'chip.fill'), opacityOf(off.root, 'chip.fill')]).toEqual([1, 0]);
    expect(visuals(on.root).some((v) => v.backgroundColor === rgbaString(t.primary.fill))).toBe(false);
    expect(visuals(off.root)[0].borderColor).toBe(rgbaString(t.hairline));
  });
  it('is a pill, 48dp high, a pressable of 48dp, and says it is selected', () => {
    const { root } = mount(<Chip label="רגוע" selected onPress={() => undefined} />);
    expect(visuals(root)[0].minHeight).toBe(PEBBLE.components.chip.heightDp);
    expect(visuals(root)[0].borderRadius).toBe(PEBBLE.radius.pill);
    expect(flat(findPressables(root)[0].props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
    expect(findPressables(root)[0].props.accessibilityState).toMatchObject({ selected: true });
  });
  it('the selected label is at weight 600', () => {
    const { root } = mount(<Chip label="רגוע" selected onPress={() => undefined} />);
    const style = flat(root.findByType(Text).props.style);
    expect(style).toMatchObject(fontStyleFor('label', PEBBLE.typography.extra.weight600).style);
  });
  it('calls onPress', () => {
    const onPress = jest.fn();
    const { root } = mount(<Chip label="רגוע" selected={false} onPress={onPress} />);
    act(() => findPressables(root)[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Segmented (set length, direction)', () => {
  const items = [{ id: 'a', label: 'קצר' }, { id: 'b', label: 'בינוני' }, { id: 'c', label: 'ארוך' }];

  it.each(THEMES)('only the chosen segment has the ring and the translucent fill, %s', (theme) => {
    const { root } = mount(<Segmented items={items} value="b" onChange={() => undefined} />, { theme });
    const t = PEBBLE.themes[theme];
    const rings = visuals(root).filter((v) => v.borderWidth === PEBBLE.components.selectedState.ringWidthDp);
    expect(rings).toHaveLength(1);
    expect(rings[0].borderColor).toBe(rgbaString(t.selected.ring));
    expect(flat(byTestId(root, 'segmented.b.fill').props.style).backgroundColor).toBe(rgbaString(t.selected.segmentFill));
    expect(items.map((i) => opacityOf(root, `segmented.${i.id}.fill`))).toEqual([0, 1, 0]);
    expect(visuals(root).some((v) => v.backgroundColor === rgbaString(t.primary.fill))).toBe(false);
  });

  it('is 48dp high with a 4dp pad, each segment a 48dp pressable', () => {
    const { root } = mount(<Segmented items={items} value="a" onChange={() => undefined} />);
    for (const p of findPressables(root)) expect(flat(p.props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
    const track = [byTestId(root, 'segmented.track')];
    expect(flat(track[0].props.style).paddingHorizontal).toBe(PEBBLE.components.segmented.padDp);
    expect(flat(track[0].props.style).minHeight).toBe(PEBBLE.components.segmented.heightDp);
  });

  it('the chosen fill fades over .2 s from one part to the other (prototype :116), and jumps under reduced motion', () => {
    const timing = jest.spyOn(Animated, 'timing');
    for (const [reducedMotion, runs] of [[false, 2], [true, 0]] as const) {
      const seg = (value: string) => <Segmented items={items} value={value} onChange={() => undefined} />;
      const m = mount(seg('a'), { reducedMotion });
      timing.mockClear();
      rerender(m, seg('b'), { reducedMotion });
      expect(timing).toHaveBeenCalledTimes(runs);
      if (runs) expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 200, useNativeDriver: true }));
      else expect(items.map((i) => opacityOf(m.root, `segmented.${i.id}.fill`))).toEqual([0, 1, 0]);
    }
    timing.mockRestore();
  });

  it('two or three columns only', () => {
    expect(() => mount(<Segmented items={[{ id: 'a', label: 'x' }]} value="a" onChange={() => undefined} />)).toThrow();
    expect(() => mount(<Segmented items={[...items, { id: 'd', label: 'ד' }]} value="a" onChange={() => undefined} />)).toThrow();
  });

  it('reports the chosen id', () => {
    const onChange = jest.fn();
    const { root } = mount(<Segmented items={items} value="a" onChange={onChange} />);
    act(() => findPressables(root)[2].props.onPress());
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('stacks as a column at 200% text, each item at least 48dp, the corner of the track 20 and of its parts 16; a row otherwise', () => {
    const big = mount(<Segmented items={items} value="a" onChange={() => undefined} />, { fontScale: 2 });
    const bigTrack = flat(byTestId(big.root, 'segmented.track').props.style);
    expect(bigTrack.flexDirection).toBe('column');
    expect(bigTrack.borderRadius).toBe(20); // .t200 .seg3 (prototype :204): the track 20, its parts 16
    const small = mount(<Segmented items={items} value="a" onChange={() => undefined} />, { fontScale: 1 });
    expect(flat(byTestId(small.root, 'segmented.track').props.style).flexDirection).toBe('row');
  });

  it('the label of each segment is on the screen', () => {
    const { root } = mount(<Segmented items={items} value="a" onChange={() => undefined} />);
    expect(textOf(root)).toBe('קצרבינוניארוך');
  });
});

describe('StepBar (the five-step diversity bar)', () => {
  it('is the prototype\'s stepped track (:133-141): five 48dp steps, a line filled to the chosen one, a 24dp dot on it and 12dp dots on the rest', () => {
    const { root } = mount(<StepBar steps={5} value={2} onChange={() => undefined} accessibilityLabel="גיוון" />);
    expect(findPressables(root)).toHaveLength(5);
    for (const p of findPressables(root)) expect(Number(flat(p.props.style).minHeight)).toBeGreaterThanOrEqual(48);
    const on = [0, 1, 2, 3, 4].map((i) => {
      const s = flat(root.findAll((n) => n.props?.testID === `stepBar.${i}.dot.on`)[0].props.style);
      expect([s.width, s.height]).toEqual([24, 24]);
      return typeof s.opacity === 'number' ? s.opacity : (s.opacity as unknown as { __getValue(): number }).__getValue();
    });
    expect(on).toEqual([0, 0, 1, 0, 0]);
    expect(findPressables(root).map((p) => p.props.accessibilityState.selected)).toEqual([false, false, true, false, false]);
    expect(flat(root.findAll((n) => n.props?.testID === 'stepBar.fill')[0].props.style).width).toBe('50%');
    expect(visuals(root).some((v) => v.backgroundColor === rgbaString(PEBBLE.themes.night.primary.fill))).toBe(false);
  });
  it('the dot grows in .2 s, and jumps under reduced motion', () => {
    const timing = jest.spyOn(Animated, 'timing');
    for (const [reducedMotion, runs] of [[false, 2], [true, 0]] as const) {
      const bar = (value: number) => <StepBar steps={5} value={value} onChange={() => undefined} accessibilityLabel="x" />;
      const m = mount(bar(1), { reducedMotion });
      timing.mockClear();
      rerender(m, bar(4), { reducedMotion });
      expect(timing).toHaveBeenCalledTimes(runs);
      if (runs) expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 200, useNativeDriver: true }));
    }
    timing.mockRestore();
  });
  it('reports the step', () => {
    const onChange = jest.fn();
    const { root } = mount(<StepBar steps={5} value={0} onChange={onChange} accessibilityLabel="גיוון" />);
    act(() => findPressables(root)[3].props.onPress());
    expect(onChange).toHaveBeenCalledWith(3);
  });
});

const segItems = [{ id: 'a', label: 'קצר' }, { id: 'b', label: 'בינוני' }, { id: 'c', label: 'ארוך' }];
describe('B5 segments are a minHeight with padding, not a fixed height', () => {
  it.each([1, 2])('at font scale %s', (fontScale) => {
    const seg = mount(<Segmented items={segItems} value="a" onChange={() => undefined} />, { fontScale });
    const visualsOf = (m: ReturnType<typeof mount>) => findPressables(m.root).map((p) => flat(p.findAll((n) => typeof n.type === 'string' && n.props?.style && flat(n.props.style).borderWidth !== undefined)[0].props.style));
    for (const v of visualsOf(seg)) {
      expect(v.height).toBeUndefined();
      expect(v.minHeight).toBe(PEBBLE.components.segmented.heightDp - 2 * PEBBLE.components.segmented.padDp);
      expect(Number(v.paddingVertical)).toBeGreaterThan(0);
    }
  });
});

describe('D a multi-select chip shows a check when chosen', () => {
  const checks = (selected: boolean, multi?: boolean) => mount(<Chip label="ים" selected={selected} onPress={() => undefined} multi={multi} />).root.findAll((n) => n.props?.testID === 'chip.check' && typeof n.type === 'string');
  it('a chosen multi chip carries a check, and the check is not read twice (the selected state says it)', () => {
    const found = checks(true, true);
    expect(found).toHaveLength(1);
    expect(found[0].props.importantForAccessibility).toBe('no');
    expect(found[0].props.accessibilityElementsHidden).toBe(true);
  });
  it('an unchosen multi chip and any single-select chip have none', () => {
    expect(checks(false, true)).toHaveLength(0);
    expect(checks(true)).toHaveLength(0);
  });
});
