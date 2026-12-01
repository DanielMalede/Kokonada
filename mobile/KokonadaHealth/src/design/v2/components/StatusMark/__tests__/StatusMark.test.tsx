import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { StatusMark, type StatusMarkProps } from '../StatusMark.tsx';

// StatusMark (F10 group E): the notice glyph the chrome shares (P1 §3: the banner's and ErrorState's; A.1 item 8: the
// invalid line's; P10 §1 item 2: the AI line's). The info glyph of the icon set at an icon.* size in a text ink, never a
// state colour (R8), decorative, and top-aligned to the first line of the words beside it by the type token and the font
// scale.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: StatusMarkProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <StatusMark {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'statusMark';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, byId, unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('StatusMark', () => {
  it.each([
    ['xs', BASE.icon.xs],
    ['s', BASE.icon.s],
    ['m', BASE.icon.m],
  ] as const)('the info glyph at icon.%s, in text.secondary by default', (size, side) => {
    const view = mount({ size });
    expect(flat(view.byId('.icon'))).toMatchObject({ width: side, height: side });
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color.dark.text.secondary.hex);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the tone asked for, always a text ink (the invalid line is text.primary)', (face) => {
    const view = mount({ size: 'xs', tone: 'primary' }, face);
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color[face].text.primary.hex);
    view.unmount();
  });

  it('decorative: hidden from TalkBack and from touch, so the words beside it carry the state', () => {
    const view = mount({ size: 's' });
    const root = view.byId('');
    expect([root.props.accessibilityElementsHidden, root.props.importantForAccessibility, root.props.pointerEvents]).toEqual([true, 'no-hide-descendants', 'none']);
    expect(root.props.accessibilityRole).toBeUndefined();
    view.unmount();
  });

  it('top-aligned to the first line beside it: half the line height (× the font scale) less the glyph, never below 0', () => {
    const { fontScale } = Dimensions.get('window');
    const line = BASE.type.ui.body.latin.lineHeight;
    const view = mount({ size: 's', line: { role: 'body', script: 'latin' } });
    expect(flat(view.byId('')).marginTop).toBe((line * fontScale - BASE.icon.s) / 2);
    view.unmount();
    const big = mount({ size: 'm', line: { role: 'legal', script: 'latin' } });
    expect(flat(big.byId('')).marginTop).toBe(Math.max(0, (BASE.type.ui.legal.latin.lineHeight * fontScale - BASE.icon.m) / 2));
    big.unmount();
    const none = mount({ size: 's' });
    expect(flat(none.byId('')).marginTop).toBeUndefined();
    none.unmount();
  });
});
