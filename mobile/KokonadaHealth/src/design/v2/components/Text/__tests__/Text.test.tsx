import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { fontFace } from '../../../typeface/faces.ts';
import { Text, textStyle, type TextProps, type TypeRole } from '../Text.tsx';

// Text (F10 group C): every UI word on a v2 page, in a ui.* role, in the script the caller names (LEDGER §5.4), in a text
// token ink. Heebo only, each weight in its own file (typeface/faces.ts). Never capped, scaled down, ellipsised or
// transformed (R6, QA-013; P1 A.5: the hashed text is drawn exactly as its catalog string), at the start of the page's
// direction or centred. Its words are the caller's.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const ROLES: readonly TypeRole[] = ['body', 'legal', 'label', 'cta', 'nav', 'caption', 'title', 'display'];
const WORDS = 'I agree that Kokonada uses my answer for this check · and keeps the result.';

function mount(props: TextProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <Text {...props} />
      </DirectionProvider>,
    );
  });
  const text = r.root.find((n) => isHost(n) && n.props.testID === (props.testID ?? 'text'));
  return { r, text, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('Text: the type', () => {
  it.each(ROLES.flatMap((role) => (['latin', 'hebrew'] as const).map((script) => [role, script] as const)))('ui.%s in %s: its size, line height, tracking and its weight’s own file', (role, script) => {
    const view = mount({ role, script, children: WORDS });
    const t = BASE.type.ui[role][script];
    const weight = role === 'title' || role === 'display' ? T.type.ui[role].weight : (t as { weight: number }).weight;
    expect(flat(view.text)).toMatchObject({ ...fontFace(BASE.type.face.ui, weight), fontSize: t.size, lineHeight: t.lineHeight, letterSpacing: t.tracking * t.size });
    view.unmount();
  });

  it('the nav role takes its active weight when asked (NavItem, P1 §2)', () => {
    const tokens = { base: BASE, direction: T, color: T.color.dark };
    expect(textStyle(tokens, 'nav', 'latin', 'primary', 'active')).toMatchObject(fontFace(BASE.type.face.ui, BASE.type.ui.nav.latin.weightActive));
    expect(textStyle(tokens, 'body', 'latin', 'primary', 'active')).toMatchObject(fontFace(BASE.type.face.ui, BASE.type.ui.body.latin.weight));
  });

  it.each(['dark', 'light'] as const)('%s: the tone is a text token, text.primary by default', (face) => {
    for (const tone of [undefined, 'primary', 'secondary', 'tertiary', 'onInk'] as const) {
      const view = mount({ role: 'body', script: 'latin', tone, children: WORDS }, face);
      expect([tone, flat(view.text).color]).toEqual([tone, T.color[face].text[tone ?? 'primary'].hex]);
      view.unmount();
    }
  });
});

describe('Text: the words', () => {
  it('draws the caller’s string exactly: never capped, scaled, ellipsised or transformed (P1 A.5)', () => {
    const view = mount({ role: 'legal', script: 'hebrew', children: WORDS });
    expect(view.text.props.children).toBe(WORDS);
    for (const prop of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier', 'ellipsizeMode', 'allowFontScaling']) {
      expect([prop, view.text.props[prop]]).toEqual([prop, undefined]);
    }
    expect(flat(view.text).textTransform).toBeUndefined();
    view.unmount();
  });

  it('the props cannot cap it: numberOfLines does not compile', () => {
    // @ts-expect-error Text takes no numberOfLines
    const capped: TextProps = { role: 'body', script: 'latin', children: WORDS, numberOfLines: 1 };
    expect(capped).toBeDefined();
  });

  it('at the start of the page’s direction by default (left is the start under RTL), or centred; no side is named', () => {
    for (const rtl of [false, true]) {
      jest.replaceProperty(I18nManager, 'isRTL', rtl);
      const start = mount({ role: 'body', script: 'hebrew', children: WORDS });
      const centre = mount({ role: 'title', script: 'hebrew', align: 'center', children: WORDS });
      expect([rtl, flat(start.text).textAlign, flat(centre.text).textAlign]).toEqual([rtl, 'left', 'center']);
      for (const s of [flat(start.text), flat(centre.text)]) expect([s.direction, s.writingDirection, s.marginLeft, s.marginRight]).toEqual([undefined, undefined, undefined, undefined]);
      start.unmount();
      centre.unmount();
    }
  });

  it.each(['dark', 'light'] as const)('%s: selectable only when asked, its highlight the selection token (UI-336)', (face) => {
    const plain = mount({ role: 'legal', script: 'latin', children: WORDS }, face);
    expect([plain.text.props.selectable, plain.text.props.selectionColor]).toEqual([undefined, undefined]);
    plain.unmount();
    const sel = mount({ role: 'legal', script: 'latin', selectable: true, children: WORDS }, face);
    expect([sel.text.props.selectable, sel.text.props.selectionColor]).toEqual([true, T.color[face].selection.hex]);
    sel.unmount();
  });

  it('is plain text: no role, no live region, nothing pressable', () => {
    const view = mount({ role: 'body', script: 'latin', children: WORDS });
    expect([view.text.props.accessibilityRole, view.text.props.accessibilityLiveRegion, view.text.props.onPress]).toEqual([undefined, undefined, undefined]);
    view.unmount();
  });
});
