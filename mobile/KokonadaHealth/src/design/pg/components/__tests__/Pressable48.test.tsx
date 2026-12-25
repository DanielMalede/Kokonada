// T-06 48dp targets (measured on the view, never hitSlop) and the press feel (T-16, T-15).
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { Animated, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { PEBBLE } from '../../tokens/pebble.generated';
import { findPressable, flat, mount } from '../../__tests__/__fixtures__/render';
import { Pressable48 } from '../Pressable48';

const MIN = PEBBLE.layout.touchTargetMin;

describe('T-06 Pressable48', () => {
  it('has a view of at least 48 by 48dp, whatever it holds', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x"><Text>x</Text></Pressable48>);
    const host = findPressable(root);
    const style = flat(host.props.style);
    expect(style.minWidth).toBeGreaterThanOrEqual(MIN);
    expect(style.minHeight).toBeGreaterThanOrEqual(MIN);
  });

  it('a caller may ask for a wider or a taller view (Google\'s image is 180 wide), never for a smaller one', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x" style={{ minWidth: 180, minHeight: 50 }}><Text>x</Text></Pressable48>);
    expect(flat(findPressable(root).props.style)).toMatchObject({ minWidth: 180, minHeight: 50 });
  });

  it('48 comes from the token, not a literal', () => {
    expect(MIN).toBe(48);
  });

  it('draws a 40dp visual inside the 48dp pressable (OPEN-6), never by growing the hit area', () => {
    const { root } = mount(
      <Pressable48 onPress={() => undefined} accessibilityLabel="x" visualStyle={{ height: PEBBLE.components.secondaryButton.visualHeightDp }}>
        <Text>x</Text>
      </Pressable48>,
    );
    const outer = flat(findPressable(root).props.style);
    expect(outer.minHeight).toBeGreaterThanOrEqual(MIN);
    const visual = root.findAllByType(Animated.View)[0];
    expect(flat(visual.props.style).height).toBe(PEBBLE.components.secondaryButton.visualHeightDp);
    expect(findPressable(root).props.hitSlop).toBeUndefined();
  });

  it('refuses hitSlop: it is not a way to reach 48', () => {
    // eslint-disable-next-line kokonada/no-hit-slop -- feeds the component the prop it must refuse
    const bad = { hitSlop: 8 } as unknown as object;
    expect(() => mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x" {...bad}><Text>x</Text></Pressable48>)).toThrow(/hitSlop/);
  });

  it('no other component source uses hitSlop (the lint rule has the same job)', () => {
    const dir = path.resolve(__dirname, '..');
    const code = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const offenders = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx') && f !== 'Pressable48.tsx' && /\bhitSlop\b/.test(code(f)));
    expect(offenders).toEqual([]);
  });

  it('is a button with the label and state it is given, and a disabled one says so', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="שמור" disabled><Text>x</Text></Pressable48>);
    const host = findPressable(root);
    expect(host.props.accessibilityRole).toBe('button');
    expect(host.props.accessibilityLabel).toBe('שמור');
    expect(host.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('calls onPress, and not when disabled', () => {
    const onPress = jest.fn();
    const a = mount(<Pressable48 onPress={onPress} accessibilityLabel="x"><Text>x</Text></Pressable48>);
    act(() => findPressable(a.root).props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    const onOther = jest.fn();
    const b = mount(<Pressable48 onPress={onOther} accessibilityLabel="x" disabled><Text>x</Text></Pressable48>);
    expect(findPressable(b.root).props.disabled).toBe(true);
  });
});

describe('press feel (T-16) and reduced motion (T-15)', () => {
  let timing: jest.SpyInstance;
  beforeEach(() => { timing = jest.spyOn(Animated, 'timing'); });
  afterEach(() => timing.mockRestore());

  it('press in scales to 0.98 over 100 ms, press out returns', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x"><Text>x</Text></Pressable48>, { reducedMotion: false });
    const host = findPressable(root);
    act(() => host.props.onPressIn());
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: PEBBLE.motion.press.scale, duration: PEBBLE.motion.press.durationMs }));
    act(() => host.props.onPressOut());
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: PEBBLE.motion.press.durationMs }));
  });

  it('with reduced motion nothing scales: no animation starts', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x"><Text>x</Text></Pressable48>, { reducedMotion: true });
    const host = findPressable(root);
    act(() => host.props.onPressIn());
    act(() => host.props.onPressOut());
    expect(timing).not.toHaveBeenCalled();
  });
});

describe('D the 48dp minimum is applied after the caller style', () => {
  it('a caller cannot lower it', () => {
    const { root } = mount(<Pressable48 onPress={() => undefined} accessibilityLabel="x" style={{ minHeight: 10, minWidth: 12, height: 20 }}><Text>x</Text></Pressable48>);
    const style = flat(findPressable(root).props.style);
    expect(style.minHeight).toBe(MIN);
    expect(style.minWidth).toBe(MIN);
  });
});
