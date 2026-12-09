import React from 'react';
import { Animated, I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Button, type ButtonProps } from '../Button.tsx';

// Button (F10 group D), the three untinted variants (R3: only CommitCTA is tinted):
//   · ink: text.primary fill, the label in text.onInk (P1 A.1 item 10, Continue);
//   · secondary: no fill, a button.keyline keyline (P1 A.4 item 6, Close);
//   · text: no fill and no keyline (P10 §1 item 1, Skip).
// ink and secondary are as wide as their column, at least cta.height tall at cta.radius (one CTA radius, UI-337), ui.cta;
// text is its label's width, at least target.min each way (cta.height under height 'cta'), ui.label (ruling 6.1). Heights are minimums (R6), labels never capped. No
// disabled state (R9) and no spinner (R5): busy ignores presses and tells TalkBack, with no visual change. A press scales
// it to cta.pressScale over motion.press, and not at all at the still tier. Focus by keyboard or D-pad draws the ring.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

const base = (p: Partial<ButtonProps> = {}): ButtonProps => ({ label: 'Continue', variant: 'ink', script: 'latin', tier: 'full', onPress: jest.fn(), ...p });

function mount(props: ButtonProps, face: Face = 'dark') {
  const tree = (p: ButtonProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <Button {...p} />
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'button';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = () => r.root.find((n) => !isHost(n) && n.props.testID === id && typeof n.props.onPress === 'function');
  const call = (name: string) => act(() => pressable().props[name]());
  return { r, byId, all, call, update: (p: ButtonProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('Button: the variants', () => {
  it.each(['dark', 'light'] as const)('%s ink: text.primary fill, ui.cta in text.onInk, as wide as the column, cta.height at cta.radius', (face) => {
    const view = mount(base(), face);
    expect(flat(view.byId(''))).toMatchObject({ alignSelf: 'stretch', minHeight: BASE.cta.height, borderRadius: BASE.cta.radius, backgroundColor: T.color[face].text.primary.hex, alignItems: 'center', justifyContent: 'center' });
    expect(flat(view.byId('')).borderWidth).toBeUndefined();
    const t = BASE.type.ui.cta.latin;
    expect(flat(view.byId('.label'))).toMatchObject({ ...fontFace(BASE.type.face.ui, t.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color[face].text.onInk.hex, textAlign: 'center' });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s secondary: no fill, the button.keyline width in its colour token, ui.cta in text.primary', (face) => {
    const view = mount(base({ variant: 'secondary', label: 'Close' }), face);
    const s = flat(view.byId(''));
    expect(s).toMatchObject({ alignSelf: 'stretch', minHeight: BASE.cta.height, borderRadius: BASE.cta.radius, borderWidth: T.button.keyline, borderColor: T.color[face].button.keyline.hex });
    expect(s.backgroundColor).toBeUndefined();
    expect(flat(view.byId('.label')).color).toBe(T.color[face].text.primary.hex);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s text: no fill and no keyline, its label’s own width, at least target.min each way, ui.label (weight 500) in text.primary (ruling 6.1)', (face) => {
    const view = mount(base({ variant: 'text', label: 'Skip', script: 'hebrew' }), face);
    const s = flat(view.byId(''));
    expect(s).toMatchObject({ alignSelf: 'flex-start', minHeight: BASE.target.min, minWidth: BASE.target.min });
    expect([s.backgroundColor, s.borderWidth]).toEqual([undefined, undefined]);
    const t = BASE.type.ui.label.hebrew;
    expect(t.weight).toBe(500);
    expect(flat(view.byId('.label'))).toMatchObject({ ...fontFace(BASE.type.face.ui, t.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color[face].text.primary.hex });
    view.unmount();
  });

  it('text at height cta: at least base.cta.height (56) tall, still its label’s own width (ruling 4); target is the default', () => {
    for (const [height, want] of [[undefined, BASE.target.min], ['target', BASE.target.min], ['cta', BASE.cta.height]] as const) {
      const view = mount(base({ variant: 'text', label: 'Close', height }));
      expect([height, flat(view.byId(''))]).toEqual([height, expect.objectContaining({ alignSelf: 'flex-start', minHeight: want, minWidth: BASE.target.min })]);
      view.unmount();
    }
    expect(BASE.cta.height).toBe(56);
  });

  it.each(['ink', 'secondary'] as const)('%s ignores height: it is always at least cta.height', (variant) => {
    const view = mount(base({ variant, height: 'target' }));
    expect(flat(view.byId('')).minHeight).toBe(BASE.cta.height);
    view.unmount();
  });

  it.each(['ink', 'secondary', 'text'] as const)('%s: heights are minimums and the label is never capped (font 2.0 grows it, R6)', (variant) => {
    const view = mount(base({ variant }));
    expect(flat(view.byId('')).height).toBeUndefined();
    const label = view.byId('.label');
    for (const prop of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier', 'ellipsizeMode']) expect([prop, label.props[prop]]).toEqual([prop, undefined]);
    expect(label.props.children).toBe('Continue');
    view.unmount();
  });
});

describe('Button: behaviour', () => {
  it('the button role and the label as its name; a press calls onPress once', () => {
    const onPress = jest.fn();
    const view = mount(base({ onPress, accessibilityHint: 'Leaves the app.' }));
    const root = view.byId('');
    expect([root.props.accessibilityRole, root.props.accessibilityLabel, root.props.accessibilityHint]).toEqual(['button', 'Continue', 'Leaves the app.']);
    view.call('onPress');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('busy: presses are ignored and TalkBack hears busy; nothing looks different and nothing is disabled (R9)', () => {
    const onPress = jest.fn();
    const idle = mount(base({ onPress }));
    const idleStyle = flat(idle.byId(''));
    idle.unmount();
    const view = mount(base({ onPress, busy: true }));
    view.call('onPress');
    expect(onPress).not.toHaveBeenCalled();
    expect(view.byId('').props.accessibilityState).toEqual({ busy: true });
    expect(flat(view.byId(''))).toEqual(idleStyle);
    for (const n of view.r.root.findAll(isHost)) expect([n.props.testID, n.props.disabled, n.props.accessibilityState?.disabled]).toEqual([n.props.testID, undefined, undefined]);
    view.unmount();
  });

  it('a press scales it to cta.pressScale over motion.press and back', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const full = mount(base());
    full.call('onPressIn');
    full.call('onPressOut');
    expect(timing.mock.calls.map(([, c]) => [c.toValue, c.duration])).toEqual([[T.cta.pressScale, BASE.motion.press.duration], [1, BASE.motion.press.duration]]);
    full.unmount();
  });

  it('UI-430: at the still tier a press does not shrink it, and release returns the scale to 1 at once (duration 0)', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const still = mount(base({ tier: 'still' }));
    still.call('onPressIn');
    expect(timing).not.toHaveBeenCalled();
    still.call('onPressOut');
    expect(timing.mock.calls.map(([, c]) => [c.toValue, c.duration])).toEqual([[1, 0]]);
    still.unmount();
  });

  it('UI-430: while busy a press does not shrink it, and release still returns the scale to 1', () => {
    const timing = jest.spyOn(Animated, 'timing');
    const busy = mount(base({ busy: true }));
    busy.call('onPressIn');
    expect(timing).not.toHaveBeenCalled();
    busy.call('onPressOut');
    expect(timing.mock.calls.map(([, c]) => [c.toValue, c.duration])).toEqual([[1, BASE.motion.press.duration]]);
    busy.unmount();
  });

  it('UI-430: a press that began before the tier went still, or before the latch, is still released back to 1', () => {
    for (const [after, duration] of [[{ tier: 'still' as const }, 0], [{ busy: true }, BASE.motion.press.duration]] as const) {
      const timing = jest.spyOn(Animated, 'timing');
      const view = mount(base());
      view.call('onPressIn');
      view.update(base(after));
      view.call('onPressOut');
      expect([after, timing.mock.calls.map(([, c]) => [c.toValue, c.duration])]).toEqual([after, [[T.cta.pressScale, BASE.motion.press.duration], [1, duration]]]);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  it.each(['ink', 'secondary', 'text'] as const)('%s: keyboard or D-pad focus draws the ring around its shape, blur removes it', (variant) => {
    const view = mount(base({ variant }), 'light');
    expect(view.all('.focusRing')).toEqual([]);
    view.call('onFocus');
    const out = BASE.focus.offset + BASE.focus.width;
    const radius = variant === 'text' ? T.radius.xs : BASE.cta.radius;
    expect(flat(view.byId('.focusRing'))).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color.light.focus.hex, top: -out, left: -out, right: -out, bottom: -out, borderRadius: radius + out });
    view.call('onBlur');
    expect(view.all('.focusRing')).toEqual([]);
    view.unmount();
  });

  it('mirrors with the page: no side is named, no direction set', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      for (const variant of ['ink', 'secondary', 'text'] as const) {
        const view = mount(base({ variant, script: 'hebrew', label: 'המשך' }));
        view.call('onFocus');
        for (const n of view.r.root.findAll(isHost)) {
          const s = flat(n);
          expect([variant, n.props.testID, s.direction, s.marginLeft, s.marginRight, s.paddingLeft, s.paddingRight, s.left === s.right]).toEqual([variant, n.props.testID, undefined, undefined, undefined, undefined, undefined, true]);
        }
        view.unmount();
      }
      jest.restoreAllMocks();
    }
  });
});

// UI-new3 and UI-new4 (the designer's G8 round 1 of #345, C02 (a) and (b), H07): the text variant takes `align`. At its
// default, start, the button sits at the column's start edge and so does its label (a short label no longer floats about
// 6 dp in from the edge inside its 48 dp minimum); at center the button and its label are centred (ErrorState's Close).
// ink and secondary are as wide as their column and ignore it.
describe('Button: the text variant\'s align (UI-new3, UI-new4)', () => {
  const box = (view: ReturnType<typeof mount>) => flat(view.byId('.box'));
  it('start (the default): the box at the start, its content and its label at the start', () => {
    const view = mount(base({ variant: 'text', label: 'Skip' }));
    expect(box(view).alignSelf).toBe('flex-start');
    expect(flat(view.byId('')).alignItems).toBe('flex-start');
    expect(flat(view.byId('.label')).textAlign).toBe('left'); // React Native lays 'left' at the start, the right under RTL
    view.unmount();
  });
  it('center: the box centred in its column, its content and its label centred', () => {
    const view = mount(base({ variant: 'text', label: 'Close', align: 'center' }));
    expect(box(view).alignSelf).toBe('center');
    expect(flat(view.byId('')).alignItems).toBe('center');
    expect(flat(view.byId('.label')).textAlign).toBe('center');
    view.unmount();
  });
  it.each(['ink', 'secondary'] as const)('%s ignores align: as wide as its column, its label centred', (variant) => {
    const view = mount(base({ variant, align: 'start' }));
    expect(box(view).alignSelf).toBe('stretch');
    expect(flat(view.byId('')).alignItems).toBe('center');
    expect(flat(view.byId('.label')).textAlign).toBe('center');
    view.unmount();
  });
});
