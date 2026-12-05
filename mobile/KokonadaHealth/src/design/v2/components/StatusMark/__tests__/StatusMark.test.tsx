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
  it('kind (ruling 2): a required closed union, notice the one B1 kind; it draws the info glyph, and any other kind fails closed', () => {
    const view = mount({ kind: 'notice', size: 's' });
    expect(view.r.root.findAll((n) => !isHost(n) && n.props.name === 'info')).toHaveLength(1);
    view.unmount();
    // @ts-expect-error kind is required: B3 adds its variants without touching a call site, so none may omit it.
    const none: StatusMarkProps = { size: 's' };
    // @ts-expect-error the union is closed: B1's notice and B3's done, off and unavailable, nothing else.
    const other: StatusMarkProps = { kind: 'success', size: 's' };
    for (const props of [none, other]) {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      expect(() => mount(props)).toThrow(/StatusMark: unknown kind/);
      jest.restoreAllMocks();
    }
  });

  it.each([
    ['notice', 'info'],
    ['done', 'check-circle'],
    ['off', 'circle'],
    ['unavailable', 'circle-dash'],
  ] as const)('B3’s kinds (P5 §0.10, P6 §5, P9 §1; G8-4’s four variants): %s draws the %s glyph, its shape the only difference', (kind, glyph) => {
    const view = mount({ kind, size: 's' });
    const icons = view.r.root.findAll((n) => !isHost(n) && typeof n.props.name === 'string' && n.props.size === 's');
    expect(icons.map((i) => [i.props.name, i.props.tone])).toEqual([[glyph, 'secondary']]);
    view.unmount();
  });

  it('every kind is decorative and keeps the same box, so a status changes shape and never moves the words beside it', () => {
    for (const kind of ['notice', 'done', 'off', 'unavailable'] as const) {
      const view = mount({ kind, size: 'm', line: { role: 'body', script: 'latin' } });
      const box = view.byId('');
      expect([box.props.importantForAccessibility, box.props.pointerEvents, flat(box).marginTop, flat(view.byId('.strut')).lineHeight]).toEqual([
        'no-hide-descendants',
        'none',
        undefined,
        BASE.type.ui.body.latin.lineHeight,
      ]);
      view.unmount();
    }
  });

  it.each([
    ['xs', BASE.icon.xs],
    ['s', BASE.icon.s],
    ['m', BASE.icon.m],
  ] as const)('the info glyph at icon.%s, in text.secondary by default', (size, side) => {
    const view = mount({ kind: 'notice', size });
    expect(flat(view.byId('.icon'))).toMatchObject({ width: side, height: side });
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color.dark.text.secondary.hex);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the tone asked for, always a text ink (the invalid line is text.primary)', (face) => {
    const view = mount({ kind: 'notice', size: 'xs', tone: 'primary' }, face);
    expect(flat(view.byId('.icon.part.0')).borderColor).toBe(T.color[face].text.primary.hex);
    view.unmount();
  });

  it('decorative: hidden from TalkBack and from touch, so the words beside it carry the state', () => {
    const view = mount({ kind: 'notice', size: 's' });
    const root = view.byId('');
    expect([root.props.accessibilityElementsHidden, root.props.importantForAccessibility, root.props.pointerEvents]).toEqual([true, 'no-hide-descendants', 'none']);
    expect(root.props.accessibilityRole).toBeUndefined();
    view.unmount();
  });

  it.each([1, 2])('D352-1: centred on the first line beside it by the platform’s own line, at font %s: a row of that role’s one-line strut and the glyph, both centred, never a margin from token × font scale', (scale) => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...Dimensions.get('window'), fontScale: scale });
    for (const [role, script, size] of [['body', 'latin', 's'], ['legal', 'hebrew', 'm']] as const) {
      const view = mount({ kind: 'notice', size, line: { role, script } });
      const root = view.byId('');
      expect([flat(root).flexDirection, flat(root).alignItems, flat(root).marginTop]).toEqual(['row', 'center', undefined]);
      const strut = view.byId('.strut');
      expect([strut.props.children, flat(strut).lineHeight, flat(strut).fontSize]).toEqual(['\u200B', BASE.type.ui[role][script].lineHeight, BASE.type.ui[role][script].size]);
      view.unmount();
    }
    const none = mount({ kind: 'notice', size: 's' });
    expect(flat(none.byId('')).marginTop).toBeUndefined();
    expect(none.r.root.findAll((n) => isHost(n) && n.props.testID === 'statusMark.strut')).toHaveLength(0);
    none.unmount();
  });
});
