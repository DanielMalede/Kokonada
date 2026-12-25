// The floating tab bar (components.tabBar) and the numbers (T-23: tabular figures, English ranges isolated, the progress bar
// runs left to right in Hebrew).
import React from 'react';
import { Text } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { bidiIsolate } from '../../type/typeScale';
import { byTestId, opacityOf, findPressables, flat, mount, textOf } from '../../__tests__/__fixtures__/render';
import { ProgressBar, RangeText } from '../Numbers';
import { TabBar } from '../TabBar';
import { TAB_ON } from '../paint';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const items = [{ id: 'a', label: 'עכשיו', icon: 'tabNow' as const }, { id: 'b', label: 'ארכיון', icon: 'tabArchive' as const }, { id: 'c', label: 'את/ה', icon: 'tabBody' as const }];
const TB = PEBBLE.layout.tabBar;

describe('TabBar', () => {
  it('floats: 278 wide, 62 high, 20 above the bottom, a pill, three items with their labels always visible', () => {
    const { root } = mount(<TabBar items={items} value="a" onChange={() => undefined} />);
    const s = flat(byTestId(root, 'tabBar').props.style);
    expect(s.width).toBe(TB.widthDp);
    expect(s.height).toBe(TB.heightDp);
    expect(s.bottom).toBe(TB.bottomDp);
    expect(s.position).toBe('absolute');
    expect(s.borderRadius).toBe(PEBBLE.radius.pill);
    expect(textOf(root)).toBe('עכשיוארכיוןאת/ה');
  });
  it('is 84dp high at 200% text', () => {
    const { root } = mount(<TabBar items={items} value="a" onChange={() => undefined} />, { fontScale: 2 });
    expect(flat(byTestId(root, 'tabBar').props.style).height).toBe(TB.heightAtFontScale200Dp);
  });
  it('exactly three items', () => {
    expect(() => mount(<TabBar items={items.slice(0, 2)} value="a" onChange={() => undefined} />)).toThrow();
  });
  it('every item is a 48dp pressable; the chosen one is selected, on a translucent pill, in the stronger ink', () => {
    const { root } = mount(<TabBar items={items} value="b" onChange={() => undefined} />);
    const ps = findPressables(root);
    expect(ps).toHaveLength(3);
    for (const p of ps) expect(flat(p.props.style).minHeight).toBeGreaterThanOrEqual(PEBBLE.layout.touchTargetMin);
    expect(ps.map((p) => p.props.accessibilityState.selected)).toEqual([false, true, false]);
    const pill = flat(byTestId(root, 'tabBar.b.fill').props.style);
    expect(['a', 'b', 'c'].map((id) => opacityOf(root, `tabBar.${id}.fill`))).toEqual([0, 1, 0]);
    expect(pill.backgroundColor).toBe(TAB_ON.night); // white at 12% (:59)
    expect(pill.backgroundColor).not.toBe(rgbaString(PEBBLE.themes.night.primary.fill));
  });
  it('reports the chosen item', () => {
    const onChange = jest.fn();
    const { root } = mount(<TabBar items={items} value="a" onChange={onChange} />);
    act(() => findPressables(root)[2].props.onPress());
    expect(onChange).toHaveBeenCalledWith('c');
  });
});

describe('T-23 numbers', () => {
  it('RangeText is tabular and isolated left to right', () => {
    const { root } = mount(<RangeText range="60-80" />);
    const t = root.findByType(Text);
    expect(flat(t.props.style).fontVariant).toEqual(['tabular-nums']);
    expect(t.props.children).toBe(bidiIsolate('60-80'));
  });
  it('the progress bar runs left to right in Hebrew, filling from the left', () => {
    const { root } = mount(<ProgressBar fraction={0.4} label="40%" />, { direction: 'rtl' });
    expect(flat(byTestId(root, 'progress').props.style).direction).toBe('ltr');
    expect(flat(byTestId(root, 'progress.fill').props.style).width).toBe('40%');
  });
  it('clamps the fraction and reads as a progress value', () => {
    const { root } = mount(<ProgressBar fraction={1.7} label="x" />);
    expect(flat(byTestId(root, 'progress.fill').props.style).width).toBe('100%');
    expect(byTestId(root, 'progress').props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 100, text: 'x' });
  });
  it('the percentage text beside it is tabular', () => {
    const { root } = mount(<ProgressBar fraction={0.4} label="40%" />);
    const t = root.findByType(Text);
    expect(flat(t.props.style).fontVariant).toEqual(['tabular-nums']);
  });
});

describe('A2 the tab bar paints its own sheet fill, never the canvas glass', () => {
  it.each([['night', 0.94], ['day', 0.97]] as const)('%s: the bar background alpha is %s with blur on and off', (theme, alpha) => {
    for (const blur of [true, false]) {
      const { root } = mount(<TabBar items={items} value="a" onChange={() => undefined} />, { theme, blur });
      expect(flat(byTestId(root, 'tabBar').props.style).backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill));
      expect(PEBBLE.themes[theme].glass.fallbackSheetFill.alpha).toBe(alpha);
    }
  });
});

describe('B8 the tab bar floats above the navigation bar', () => {
  it('20dp above the bottom edge, which holds the gesture bar as the prototype\'s frame does; 40 higher over three buttons (:190)', () => {
    const at = (bottom: number) => flat(byTestId(mount(<TabBar items={items} value="a" onChange={() => undefined} />, { insets: { top: 0, bottom, start: 0, end: 0 } }).root, 'tabBar').props.style).bottom;
    expect([at(0), at(24), at(48)]).toEqual([TB.bottomDp, TB.bottomDp, TB.bottomDp + 40]);
  });
  it('the chosen label is 600 and the others 400 (:59; UI-702)', () => {
    const { root } = mount(<TabBar items={items} value="b" onChange={() => undefined} />);
    expect(['a', 'b', 'c'].map((id) => flat(byTestId(root, `tabBar.${id}.label`).props.style).fontWeight)).toEqual(['400', '600', '400']);
  });
});
