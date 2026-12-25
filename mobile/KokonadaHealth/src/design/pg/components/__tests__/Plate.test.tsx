// T-19 plate: at least 220dp, at most three dots, a fourth tap evicts the first, the label "n מתוך 3 נקודות", the list
// alternative always present.
import React from 'react';
import { Pressable, Text } from 'react-native';
import { act } from 'react-test-renderer';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, findPressables, flat, mount, textOf } from '../../__tests__/__fixtures__/render';
import { Plate, addDot, plateDiameter, plateLabel, plateToMood, type PlateDot } from '../Plate';

const P = PEBBLE.layout.plate;

describe('the plate model', () => {
  it('holds at most three dots', () => {
    expect(P.maxDots).toBe(3);
    let dots: PlateDot[] = [];
    for (let i = 0; i < 6; i++) dots = addDot(dots, { valence: i / 10, arousal: 0 });
    expect(dots).toHaveLength(3);
  });
  it('a fourth tap evicts the first, keeping the order', () => {
    const tap = (n: number): PlateDot => ({ valence: n / 10, arousal: n / 10 });
    const dots = [tap(1), tap(2), tap(3)];
    const next = addDot(dots, tap(4));
    expect(next).toEqual([tap(2), tap(3), tap(4)]);
    expect(dots).toEqual([tap(1), tap(2), tap(3)]);
  });
  it('is at least 220dp wide whatever room it is given, and at most 236', () => {
    expect(plateDiameter(100)).toBe(P.minDiameterDp);
    expect(plateDiameter(300)).toBe(P.maxDiameterDp);
    expect(plateDiameter(228)).toBe(228);
    expect(P.minDiameterDp).toBe(220);
  });
  it('the label counts the dots in the contract wording', () => {
    expect(plateLabel(0)).toBe('0 מתוך 3 נקודות');
    expect(plateLabel(2)).toBe('2 מתוך 3 נקודות');
    expect(P.accessibilityLabel.replace('n', '3')).toBe(plateLabel(3));
  });
  it('a tap at the middle is the centre of the mood grid; the edges are plus and minus one', () => {
    const d = P.minDiameterDp;
    expect(plateToMood({ x: d / 2, y: d / 2 }, d)).toEqual({ valence: 0, arousal: 0 });
    expect(plateToMood({ x: d, y: d / 2 }, d).valence).toBeCloseTo(1, 9);
    expect(plateToMood({ x: d / 2, y: 0 }, d).arousal).toBeCloseTo(1, 9);
  });
  it('a tap outside the circle lands on its edge', () => {
    const d = P.minDiameterDp;
    const m = plateToMood({ x: d, y: 0 }, d);
    expect(Math.hypot(m.valence, m.arousal)).toBeLessThanOrEqual(1 + 1e-9);
  });
});

describe('the plate component', () => {
  const list = { label: 'בחירה מרשימה', onPress: () => undefined };
  const render = (dots: PlateDot[], onChange = jest.fn(), env: Parameters<typeof mount>[1] = {}) => ({ onChange, ...mount(<Plate dots={dots} onChange={onChange} listAlternative={list} />, env) });

  it('is at least 220 by 220dp', () => {
    const { root } = render([]);
    const s = flat(byTestId(root, 'plate.board').props.style);
    expect(s.width).toBeGreaterThanOrEqual(P.minDiameterDp);
    expect(s.height).toBeGreaterThanOrEqual(P.minDiameterDp);
    expect(s.borderRadius).toBeGreaterThanOrEqual(P.minDiameterDp / 2);
  });
  it('even on a narrow window the board is not smaller than 220', () => {
    const { root } = render([], jest.fn(), { widthDp: 200 });
    expect(flat(byTestId(root, 'plate.board').props.style).width).toBeGreaterThanOrEqual(P.minDiameterDp);
  });
  it('draws a dot of 8dp per tap', () => {
    const dots = [{ valence: 0, arousal: 0 }, { valence: 0.5, arousal: 0.5 }];
    const { root } = render(dots);
    const drawn = root.findAll((n) => typeof n.type === 'string' && String(n.props?.testID).startsWith('plate.dot.'));
    expect(drawn).toHaveLength(2);
    expect(flat(drawn[0].props.style).width).toBe(P.dotSizeDp);
  });
  it('announces the count', () => {
    const { root } = render([{ valence: 0, arousal: 0 }]);
    expect(byTestId(root, 'plate.board').props.accessibilityLabel).toBe('1 מתוך 3 נקודות');
  });
  it('a press adds a dot, the fourth evicts the first', () => {
    const { root, onChange } = render([{ valence: 0.1, arousal: 0 }, { valence: 0.2, arousal: 0 }, { valence: 0.3, arousal: 0 }]);
    const press = root.findAll((n) => n.props?.testID === 'plate.press' && typeof n.props.onPress === 'function')[0];
    act(() => press.props.onPress({ nativeEvent: { locationX: P.maxDiameterDp / 2, locationY: P.maxDiameterDp / 2 } }));
    const next = onChange.mock.calls[0][0] as PlateDot[];
    expect(next).toHaveLength(3);
    expect(next[0]).toEqual({ valence: 0.2, arousal: 0 });
    expect(next[2].valence).toBeCloseTo(0, 6);
  });
  it('always offers the list alternative, with no dots and with three', () => {
    for (const n of [0, 3]) {
      const dots = Array.from({ length: n }, () => ({ valence: 0, arousal: 0 }));
      const { root } = render(dots);
      expect(textOf(root)).toContain('בחירה מרשימה');
      expect(findPressables(root).some((p) => p.props.accessibilityLabel === 'בחירה מרשימה' && Number(flat(p.props.style).minHeight) >= PEBBLE.layout.touchTargetMin)).toBe(true);
    }
  });
  it('cannot be built without the list alternative', () => {
    const bad = { dots: [], onChange: () => undefined } as unknown as React.ComponentProps<typeof Plate>;
    expect(() => mount(<Plate {...bad} />)).toThrow(/list/i);
  });
  it('A3 the board is always left to right (a touch point is physical), so the dots are too', () => {
    for (const direction of ['rtl', 'ltr'] as const) {
      const { root } = render([{ valence: 0.5, arousal: 0.5 }], jest.fn(), { direction });
      expect(flat(byTestId(root, 'plate.board').props.style).direction).toBe('ltr');
    }
  });
  it('A3 Hebrew: a tap at the top right puts the dot at the top right', () => {
    const d = plateDiameter(390 - 2 * PEBBLE.layout.screenPadding.x);
    const onChange = jest.fn();
    const m = render([], onChange, { direction: 'rtl' });
    const press = m.root.findAll((n) => n.props?.testID === 'plate.press' && typeof n.props.onPress === 'function')[0];
    act(() => press.props.onPress({ nativeEvent: { locationX: d * 0.85, locationY: d * 0.15 } }));
    const dots = onChange.mock.calls[0][0] as PlateDot[];
    expect(dots[0].valence).toBeGreaterThan(0);
    expect(dots[0].arousal).toBeGreaterThan(0);
    const again = render(dots, jest.fn(), { direction: 'rtl' });
    const dot = flat(byTestId(again.root, 'plate.dot.0').props.style);
    // physical left/top inside an LTR board: right of the centre, above the centre
    expect(Number(dot.left)).toBeGreaterThan(d / 2);
    expect(Number(dot.top)).toBeLessThan(d / 2);
    expect(Number(dot.left) + P.dotSizeDp / 2).toBeCloseTo(d * 0.85, 0);
  });
  it('the board itself is a press target', () => {
    const { root } = render([]);
    expect(root.findAllByType(Pressable).length + root.findAll((n) => n.props?.testID === 'plate.press').length).toBeGreaterThan(0);
    expect(root.findAllByType(Text).length).toBeGreaterThan(0);
  });
});
