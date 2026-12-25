// T-18 sheet: at most 88% of the height, draggable to close, the action bar stays visible with long text, drawn in the
// root and not in a Modal. T-16: rise 320 ms, fall 240 ms; T-15: no animation with reduced motion.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { Animated, BackHandler, PanResponder, ScrollView, Text, useWindowDimensions } from 'react-native';
import { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, flat, mount, rerender, textOf } from '../../__tests__/__fixtures__/render';
import { PrimaryButton } from '../Buttons';
import { Sheet, dragDecision } from '../Sheet';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const MAX = parseFloat(PEBBLE.components.sheet.maxHeight) / 100;
const windowHeight = () => {
  let h = 0;
  function Probe() { h = useWindowDimensions().height; return null; }
  mount(<Probe />);
  return h;
};
const long = Array.from({ length: 80 }, (_, i) => <Text key={i}>שורה {i}</Text>);
const sheet = (props: Partial<React.ComponentProps<typeof Sheet>> = {}) => (
  <Sheet visible title="הגדרות" onClose={() => undefined} actionBar={<PrimaryButton label="שמירה" onPress={() => undefined} />} {...props}>{long}</Sheet>
);

describe('T-18 size', () => {
  it('is at most 88% of the screen height', () => {
    expect(MAX).toBe(0.88);
    const { root } = mount(sheet());
    expect(flat(byTestId(root, 'sheet.panel').props.style).maxHeight).toBeCloseTo(windowHeight() * MAX, 5);
  });
  it('the top corners are 30dp', () => {
    const { root } = mount(sheet());
    const s = flat(byTestId(root, 'sheet.panel').props.style);
    expect(s.borderTopLeftRadius).toBe(PEBBLE.radius.sheetTop);
    expect(s.borderTopRightRadius).toBe(PEBBLE.radius.sheetTop);
  });
  it('a consent sheet is full screen on a small screen and at 200% text, and 88% on a normal one', () => {
    const small = mount(sheet({ fullScreenOnSmall: true }), { widthDp: 360 });
    expect(flat(byTestId(small.root, 'sheet.panel').props.style).height).toBe(windowHeight());
    const big = mount(sheet({ fullScreenOnSmall: true }), { widthDp: 390, fontScale: 2 });
    expect(flat(byTestId(big.root, 'sheet.panel').props.style).height).toBe(windowHeight());
    const normal = mount(sheet({ fullScreenOnSmall: true }), { widthDp: 390, fontScale: 1 });
    expect(flat(byTestId(normal.root, 'sheet.panel').props.style).height).toBeUndefined();
  });
  it('shows the handle: 40 by 5dp in the text.3 colour', () => {
    const { root } = mount(sheet());
    const h = flat(byTestId(root, 'sheet.handle').props.style);
    expect([h.width, h.height]).toEqual([PEBBLE.components.sheet.handle.widthDp, PEBBLE.components.sheet.handle.heightDp]);
    expect(h.backgroundColor).toBe(rgbaString(PEBBLE.themes.night.text[3]));
  });
});

describe('T-18 drag to close', () => {
  it('a pull of 100dp or a quick flick closes; a small pull snaps back', () => {
    expect(dragDecision(120, 0)).toBe('close');
    expect(dragDecision(10, 1.2)).toBe('close');
    expect(dragDecision(20, 0.1)).toBe('stay');
    expect(dragDecision(-50, 0)).toBe('stay');
  });
  it('the real responder closes the sheet on a long pull, and not on a short one', () => {
    const create = jest.spyOn(PanResponder, 'create');
    const onClose = jest.fn();
    mount(sheet({ onClose }));
    const config = create.mock.calls[create.mock.calls.length - 1][0] as { onPanResponderRelease: (e: unknown, g: { dy: number; vy: number }) => void };
    act(() => config.onPanResponderRelease({}, { dy: 30, vy: 0 }));
    expect(onClose).not.toHaveBeenCalled();
    act(() => config.onPanResponderRelease({}, { dy: 260, vy: 0 }));
    expect(onClose).toHaveBeenCalledTimes(1);
    create.mockRestore();
  });
  it('closing after a drag falls from where the finger left it: the pull is carried into the fall, no snap back first', () => {
    const create = jest.spyOn(PanResponder, 'create');
    const m = mount(sheet());
    const config = create.mock.calls[create.mock.calls.length - 1][0] as { onPanResponderMove: (e: unknown, g: { dy: number }) => void };
    const shown = () => {
      const dock = m.root.findAll((n) => typeof n.type === 'string' && (flat(n.props.style).transform as Array<{ translateY?: number }> | undefined)?.[0]?.translateY !== undefined)[0];
      return (flat(dock.props.style).transform as Array<{ translateY: number }>)[0].translateY;
    };
    const resting = shown();
    act(() => config.onPanResponderMove({}, { dy: 150 }));
    rerender(m, sheet({ visible: false }));
    // the host's style is read when the fall starts: where the sheet rested plus the 150dp the finger pulled it
    expect(shown()).toBeCloseTo(resting + 150, 5);
    create.mockRestore();
  });
  it('the scrim closes it too', () => {
    const onClose = jest.fn();
    const { root } = mount(sheet({ onClose }));
    act(() => root.findAll((n) => n.props?.testID === 'sheet.scrim' && typeof n.props.onPress === 'function')[0].props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('T-18 the action bar stays visible with long text', () => {
  it('sits outside the scrolling body and renders with 80 lines in it', () => {
    const { root } = mount(sheet());
    const scroll = root.findByType(ScrollView);
    expect(scroll.findAll((n) => n.props?.testID === 'sheet.actionBar')).toHaveLength(0);
    expect(byTestId(root, 'sheet.actionBar')).toBeDefined();
    expect(textOf(root)).toContain('שמירה');
    expect(textOf(root)).toContain('שורה 79');
  });
  it('the primary button sits in the bar, whose own ground comes up under it (.sbar, prototype :155: clear, then the gradient end)', () => {
    const { root } = mount(sheet());
    const bar = flat(byTestId(root, 'sheet.actionBar').props.style);
    const g = PEBBLE.themes.night.dialogActionBar.gradient;
    expect(bar.experimental_backgroundImage).toEqual([{ type: 'linear-gradient', direction: 'to bottom', colorStops: [{ color: rgbaString(g.from) }, { color: rgbaString(g.to), positions: ['26%'] }] }]);
  });
  it('with no action bar there is none', () => {
    const { root } = mount(<Sheet visible title="x" onClose={() => undefined}>{long}</Sheet>);
    expect(root.findAll((n) => n.props?.testID === 'sheet.actionBar')).toHaveLength(0);
  });
});

describe('T-18 drawn in the root, never in a Modal', () => {
  it('renders no Modal and imports none', () => {
    const { root } = mount(sheet());
    expect(root.findAll((n) => (n.type as { displayName?: string }).displayName === 'Modal')).toHaveLength(0);
    const src = fs.readFileSync(path.resolve(__dirname, '../Sheet.tsx'), 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/\bModal\b/);
  });
  it('renders nothing when it is not visible', () => {
    const { tree } = mount(sheet({ visible: false }));
    expect(tree.toJSON()).toBeNull();
  });
});

describe('T-16 motion and T-15 reduced motion', () => {
  let timing: jest.SpyInstance;
  beforeEach(() => { timing = jest.spyOn(Animated, 'timing'); });
  afterEach(() => timing.mockRestore());

  const layOut = (m: ReturnType<typeof mount>, height: number) => act(() => byTestId(m.root, 'sheet-body').props.onLayout({ nativeEvent: { layout: { height } } }));
  const moves = () => timing.mock.calls.map((c) => c[1] as { toValue: number; duration: number });
  const rise = (m: ReturnType<typeof mount>) => {
    const dock = m.root.findAll((n) => typeof n.type === 'string' && (flat(n.props.style).transform as Array<{ translateY?: number }> | undefined)?.[0]?.translateY !== undefined)[0];
    return (flat(dock.props.style).transform as Array<{ translateY: number }>)[0].translateY;
  };

  it('rises in 380 ms from its own height (translateY(100%), prototype :82, :94), once, and waits under the window until it is laid out', () => {
    const m = mount(sheet());
    expect(moves().filter((c) => c.duration === 380)).toHaveLength(0);
    expect(rise(m)).toBeGreaterThanOrEqual(windowHeight());
    const setValue = jest.spyOn(Animated.Value.prototype, 'setValue');
    layOut(m, 240);
    expect(setValue).toHaveBeenCalledWith(240);
    setValue.mockRestore();
    expect(moves().filter((c) => c.duration === 380)).toEqual([expect.objectContaining({ toValue: 0 })]);
    layOut(m, 300);
    expect(moves().filter((c) => c.duration === 380)).toHaveLength(1);
  });
  it('falls by the height it has now', () => {
    const m = mount(sheet());
    layOut(m, 240);
    layOut(m, 300);
    timing.mockClear();
    rerender(m, sheet({ visible: false }));
    expect(moves()).toContainEqual(expect.objectContaining({ toValue: 300, duration: PEBBLE.motion.sheet.fallMs }));
  });
  it('falls in 240 ms when it is hidden', () => {
    const m = mount(sheet());
    timing.mockClear();
    rerender(m, sheet({ visible: false }));
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: PEBBLE.motion.sheet.fallMs }));
  });
  it('reduced motion: no animation at all, and it goes away at once', () => {
    const m = mount(sheet(), { reducedMotion: true });
    rerender(m, sheet({ visible: false }), { reducedMotion: true });
    expect(timing).not.toHaveBeenCalled();
    expect(m.tree.toJSON()).toBeNull();
  });
});

describe('A2 the sheet paints its own sheet fill, never the canvas glass', () => {
  it.each([['night', 0.94], ['day', 0.97]] as const)('%s: the panel background alpha is %s with blur on and off', (theme, alpha) => {
    for (const blur of [true, false]) {
      const { root } = mount(sheet(), { theme, blur });
      const s = flat(byTestId(root, 'sheet.panel').props.style);
      expect(s.backgroundColor).toBe(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill));
      expect(PEBBLE.themes[theme].glass.fallbackSheetFill.alpha).toBe(alpha);
    }
  });
});

describe('B8 safe-area insets', () => {
  const insets = { top: 36, bottom: 48, start: 0, end: 0 };
  it('the action bar keeps its bottom padding above the navigation bar', () => {
    const plain = mount(sheet(), {});
    const withInset = mount(sheet(), { insets });
    const bar = (m: typeof plain) => flat(byTestId(m.root, 'sheet.actionBar').props.style);
    expect(Number(bar(withInset).paddingBottom)).toBe(Number(bar(plain).paddingBottom) + 40);
  });
  it('a sheet with no action bar pads its body by the inset', () => {
    const plain = mount(sheet({ actionBar: undefined }), {});
    const withInset = mount(sheet({ actionBar: undefined }), { insets });
    const content = (m: typeof plain) => flat(m.root.findAllByType(ScrollView)[0].props.contentContainerStyle);
    expect(Number(content(withInset).paddingBottom)).toBe(Number(content(plain).paddingBottom) + 40);
  });
  it('a full-screen sheet clears the status bar', () => {
    const plain = mount(sheet({ fullScreenOnSmall: true }), { fontScale: 2 });
    const withInset = mount(sheet({ fullScreenOnSmall: true }), { fontScale: 2, insets });
    const drag = (m: typeof plain) => flat(byTestId(m.root, 'sheet.dragArea').props.style);
    expect(Number(drag(withInset).paddingTop)).toBe(Number(drag(plain).paddingTop) + insets.top);
  });
});

describe('B6 the back button, and the content behind', () => {
  // The hardware back button: capture the handler the sheet registers, the way the app's BackHandler would call it.
  const handlers = () => {
    const added: Array<() => boolean> = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, fn) => { added.push(fn as () => boolean); return { remove: () => { added.splice(added.indexOf(fn as () => boolean), 1); } }; });
    return { added, spy };
  };
  it('back closes an open sheet and says it handled it', () => {
    const { added, spy } = handlers();
    const onClose = jest.fn();
    mount(sheet({ onClose }));
    expect(added).toHaveLength(1);
    expect(added[0]()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
  it('back does nothing while the sheet is busy, and still says it handled it', () => {
    const { added, spy } = handlers();
    const onClose = jest.fn();
    mount(sheet({ onClose, busy: true }));
    expect(added[0]()).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    spy.mockRestore();
  });
  it('the scrim does not close it while busy', () => {
    const onClose = jest.fn();
    const { root } = mount(sheet({ onClose, busy: true }));
    expect(root.findAll((n) => n.props?.testID === 'sheet.scrim' && typeof n.props.onPress === 'function')).toHaveLength(0);
    expect(onClose).not.toHaveBeenCalled();
  });
  it('a closed sheet registers no back handler', () => {
    const { added, spy } = handlers();
    mount(sheet({ visible: false }));
    expect(added).toHaveLength(0);
    spy.mockRestore();
  });
  it('a back handler is removed when the sheet is hidden or unmounted', () => {
    const { added, spy } = handlers();
    const m = mount(sheet());
    expect(added).toHaveLength(1);
    rerender(m, sheet({ visible: false }));
    expect(added).toHaveLength(0);
    spy.mockRestore();
  });
});
