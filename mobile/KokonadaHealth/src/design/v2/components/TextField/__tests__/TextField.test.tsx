import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { TextField, type TextFieldProps } from '../TextField.tsx';

// TextField, numeric (F10 group D; P1 A.2, the age fields): input.fill; an input.field.keyline (1.5) keyline in
// input.keyline; radius input.field.radius (14); at least input.field.minHeight (56) tall; 16 across. Focused: a
// focus.width (2) keyline in the focus token, the padding taking up the difference so the digits never move. Invalid
// changes nothing here: words and the glyph carry the state. Digits in ui.title, tabular, at the start. No placeholder,
// example or default; the number pad; autofill and autocorrect off. Named by its visible label. Controlled: the page owns
// the value and its normalisation (ageInput.ts).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const PAD = BASE.spacing['5'];

const props = (p: Partial<TextFieldProps> = {}): TextFieldProps => ({ value: '', onChangeText: jest.fn(), label: 'Month', script: 'latin', maxLength: 2, ...p });

function mount(initial: TextFieldProps, face: Face = 'dark') {
  const tree = (p: TextFieldProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <TextField {...p} />
    </DirectionProvider>
  );
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(tree(initial));
  });
  const input = () => r.root.find((n) => isHost(n) && n.props.testID === (initial.testID ?? 'textField'));
  const call = (name: string, arg?: unknown) => act(() => input().props[name](arg ?? { nativeEvent: {} }));
  return { r, input, call, update: (p: TextFieldProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

describe('TextField: the field', () => {
  it.each(['dark', 'light'] as const)('%s: input.fill, the 1.5 keyline in input.keyline, input.field.radius, a 56 minimum, 16 across', (face) => {
    const view = mount(props(), face);
    const s = flat(view.input());
    expect(s).toMatchObject({
      backgroundColor: T.color[face].input.fill.hex,
      borderWidth: T.input.field.keyline,
      borderColor: T.color[face].input.keyline.hex,
      borderRadius: T.input.field.radius,
      minHeight: BASE.input.field.minHeight,
      paddingHorizontal: PAD,
    });
    expect(s.height).toBeUndefined();
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s focused: a focus.width keyline in the focus token; the padding takes the difference, so the digits stay put', (face) => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const view = mount(props({ onFocus, onBlur }), face);
    const before = flat(view.input());
    view.call('onFocus');
    const s = flat(view.input());
    expect(s).toMatchObject({ borderWidth: BASE.focus.width, borderColor: T.color[face].focus.hex });
    expect(s.paddingHorizontal + s.borderWidth).toBe(before.paddingHorizontal + before.borderWidth);
    expect(onFocus).toHaveBeenCalledTimes(1);
    view.call('onBlur');
    expect(flat(view.input())).toMatchObject({ borderWidth: T.input.field.keyline, borderColor: T.color[face].input.keyline.hex, paddingHorizontal: PAD });
    expect(onBlur).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it.each(['latin', 'hebrew'] as const)('%s: the digits in ui.title at the direction’s weight, tabular, text.primary, at the start', (script) => {
    const view = mount(props({ script, value: '07' }));
    const t = BASE.type.ui.title[script];
    expect(flat(view.input())).toMatchObject({ ...fontFace(BASE.type.face.ui, T.type.ui.title.weight), fontSize: t.size, lineHeight: t.lineHeight, color: T.color.dark.text.primary.hex, fontVariant: ['tabular-nums'], textAlign: 'left' });
    expect(view.input().props.value).toBe('07');
    view.unmount();
  });

  it('as wide as the page asks, at least (96 for the month, 144 for the year)', () => {
    const view = mount(props({ minWidth: BASE.spacing['10'] * 2 }));
    expect(flat(view.input()).minWidth).toBe(BASE.spacing['10'] * 2);
    view.unmount();
  });
});

describe('TextField: input', () => {
  it('the number pad, the caller’s length cap, autofill, autocorrect and spell check off, no placeholder', () => {
    const view = mount(props({ maxLength: 4 }));
    const p = view.input().props;
    expect([p.keyboardType, p.inputMode, p.maxLength, p.autoComplete, p.autoCorrect, p.spellCheck, p.importantForAutofill, p.placeholder, p.defaultValue]).toEqual([
      'number-pad', 'numeric', 4, 'off', false, false, 'no', undefined, undefined,
    ]);
    view.unmount();
  });

  it('named by its visible label; the return key and its submit are the page’s (next on the month, done on the year)', () => {
    const onSubmitEditing = jest.fn();
    const view = mount(props({ label: 'Year', returnKeyType: 'done', onSubmitEditing }));
    expect([view.input().props.accessibilityLabel, view.input().props.returnKeyType]).toEqual(['Year', 'done']);
    view.call('onSubmitEditing');
    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('controlled: every change goes to the page as typed, and the field shows only the page’s value', () => {
    const onChangeText = jest.fn();
    const view = mount(props({ onChangeText, value: '1' }));
    act(() => view.input().props.onChangeText('12'));
    expect(onChangeText.mock.calls).toEqual([['12']]);
    expect(view.input().props.value).toBe('1');
    view.update(props({ onChangeText, value: '12' }));
    expect(view.input().props.value).toBe('12');
    view.unmount();
  });

  it('its selection highlight is the selection token and its cursor text.primary', () => {
    const view = mount(props(), 'light');
    expect([view.input().props.selectionColor, view.input().props.cursorColor]).toEqual([T.color.light.selection.hex, T.color.light.text.primary.hex]);
    view.unmount();
  });
});

// UI-new2 (the designer's G8 round 1 of #345, C07; P1 spec §A.2 "start-aligned"): an Android TextInput does not flip
// textAlign 'left' under RTL as Text does, so the field names the start side itself: left in LTR, right in RTL.
describe('TextField: the digits at the start in both directions (UI-new2)', () => {
  const base = (): TextFieldProps => ({ value: '1990', onChangeText: () => undefined, label: 'Year', script: 'latin', maxLength: 4 });
  afterEach(() => jest.restoreAllMocks());
  it.each([[false, 'left'], [true, 'right']] as const)('isRTL %s: textAlign %s', (rtl, side) => {
    jest.replaceProperty(I18nManager, 'isRTL', rtl);
    const view = mount(base());
    expect(flat(view.input()).textAlign).toBe(side);
    view.unmount();
  });
});
