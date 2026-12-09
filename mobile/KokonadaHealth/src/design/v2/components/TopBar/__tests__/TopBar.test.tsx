import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { TopBar, type TopBarProps } from '../TopBar.tsx';

// TopBar (F10 group A; P1 §2 Top row and TopBar variants, §B.1, §3 font 2.0): the top row, three variants.
//
//   · root: transparent, with no fill, title or hairline; the caller's end slot (the Avatar), whose 36 disc sits on the
//     end gutter, so its 48 target overhangs it by 6.
//   · pushed: a back IconButton at the start (its chevron mirrors in RTL), then the title in ui.title, start-aligned.
//   · modal: the title at the start, a close IconButton at the end.
//   · Every variant is at least topBar.height (56) plus the top inset, which it pads above the row; the title wraps at font
//     2.0 and the bar grows. A pushed or modal bar can draw a topBar.hairline line.control line under it (the reader once
//     scrolled, P1 §B.1). The row sits in the content.maxWidth column.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const INSET = BASE.spacing['7'];

function mount(props: TopBarProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <TopBar {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'topBar';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const press = (sub: string) => act(() => r.root.find((n) => !isHost(n) && n.props.testID === `${id}${sub}` && typeof n.props.onPress === 'function').props.onPress());
  return { r, byId, all, press, unmount: () => act(() => r.unmount()) };
}

const iconInset = T.layout.gutter - (BASE.target.min - BASE.icon.m) / 2;

describe('TopBar', () => {
  it('root: transparent, no title, no hairline; the end slot with the avatar’s disc on the end gutter (its target overhangs by 6)', () => {
    const view = mount({ variant: 'root', end: <View testID="endSlot" />, topInset: INSET });
    const bar = flat(view.byId(''));
    expect([bar.backgroundColor, bar.borderBottomWidth]).toEqual([undefined, undefined]);
    expect(view.all('.title')).toEqual([]);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.testID === 'endSlot')).toHaveLength(1);
    expect((BASE.avatar.target - BASE.avatar.size) / 2).toBe(6);
    expect(flat(view.byId('.row'))).toMatchObject({ justifyContent: 'flex-end', paddingEnd: T.layout.gutter - (BASE.avatar.target - BASE.avatar.size) / 2 });
    view.unmount();
  });

  it('every variant: at least topBar.height plus the top inset, padded above the row; the row in the content.maxWidth column', () => {
    for (const props of [
      { variant: 'root', topInset: INSET },
      { variant: 'pushed', title: 'TITLE', back: { label: 'BACK', onPress: () => undefined }, script: 'latin', topInset: INSET },
      { variant: 'modal', title: 'TITLE', close: { label: 'CLOSE', onPress: () => undefined }, script: 'latin', topInset: INSET },
    ] as const) {
      const view = mount(props);
      expect([props.variant, flat(view.byId('')).paddingTop]).toEqual([props.variant, INSET]);
      expect(flat(view.byId('.row'))).toMatchObject({ minHeight: BASE.topBar.height, flexDirection: 'row', alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: BASE.content.maxWidth });
      view.unmount();
    }
  });

  it.each(['dark', 'light'] as const)('%s, pushed: the back IconButton at the start, then the title in ui.title, start-aligned, a header', (face) => {
    const onPress = jest.fn();
    const view = mount({ variant: 'pushed', title: 'TITLE', back: { label: 'BACK', onPress }, script: 'latin' }, face);
    const children = view.byId('.row').children as Node[];
    expect((children[0] as Node).props.testID).toBe('topBar.back');
    expect(view.byId('.back').props.accessibilityLabel).toBe('BACK');
    expect(flat(view.byId('.row')).paddingStart).toBe(iconInset);
    const title = view.byId('.title');
    expect([title.props.children, title.props.accessibilityRole, flat(title).textAlign, flat(title).color]).toEqual(['TITLE', 'header', 'left', T.color[face].text.primary.hex]);
    view.press('.back');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('modal: the title at the start on the gutter, the close IconButton at the end', () => {
    const onPress = jest.fn();
    const view = mount({ variant: 'modal', title: 'TITLE', close: { label: 'CLOSE', onPress }, script: 'hebrew' });
    const children = view.byId('.row').children as Node[];
    expect((children[children.length - 1] as Node).props.testID).toBe('topBar.close');
    expect(flat(view.byId('.row'))).toMatchObject({ paddingStart: T.layout.gutter, paddingEnd: iconInset });
    expect(view.byId('.close').props.accessibilityLabel).toBe('CLOSE');
    view.press('.close');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: the hairline under a scrolled modal is topBar.hairline in line.control; none until asked', (face) => {
    const plain = mount({ variant: 'modal', title: 'T', close: { label: 'C', onPress: () => undefined }, script: 'latin' }, face);
    expect(flat(plain.byId('')).borderBottomWidth).toBeUndefined();
    plain.unmount();
    const lined = mount({ variant: 'modal', title: 'T', close: { label: 'C', onPress: () => undefined }, script: 'latin', hairline: true }, face);
    expect(flat(lined.byId(''))).toMatchObject({ borderBottomWidth: BASE.topBar.hairline, borderBottomColor: T.color[face].line.control.hex });
    lined.unmount();
  });

  it('the title is never capped: at font 2.0 it wraps and the bar grows', () => {
    const view = mount({ variant: 'pushed', title: 'TITLE', back: { label: 'B', onPress: () => undefined }, script: 'latin' });
    expect(flat(view.byId('.titleBox')).flex).toBe(1);
    for (const p of ['numberOfLines', 'adjustsFontSizeToFit', 'maxFontSizeMultiplier']) expect([p, view.byId('.title').props[p]]).toEqual([p, undefined]);
    view.unmount();
  });

  it.each([['no title', undefined], ['an empty title', ''], ['a blank title', '  ']] as const)('modal with %s: no header node at all (nothing empty announced), the close still at the end, the bar its full height', (_n, title) => {
    const onPress = jest.fn();
    const view = mount({ variant: 'modal', title, close: { label: 'CLOSE', onPress }, script: 'latin', topInset: INSET });
    expect(view.all('.title').map((n) => n.props.testID)).toEqual([]);
    expect(view.r.root.findAll((n) => isHost(n) && n.props.accessibilityRole === 'header').map((n) => n.props.testID)).toEqual([]);
    const spacers = view.all('.spacer');
    expect(spacers).toHaveLength(1);
    const spacer = spacers[0];
    expect(flat(spacer).flex).toBe(1);
    expect([spacer.props.importantForAccessibility, spacer.props.accessibilityElementsHidden]).toEqual(['no-hide-descendants', true]);
    const children = view.byId('.row').children as Node[];
    expect(children.map((c) => c.props.testID)).toEqual(['topBar.spacer', 'topBar.close']);
    expect(flat(view.byId('.row'))).toMatchObject({ minHeight: BASE.topBar.height, paddingStart: T.layout.gutter, paddingEnd: iconInset });
    expect(flat(view.byId('')).paddingTop).toBe(INSET);
    view.press('.close');
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('modal with a title keeps its header (the titled modal is unchanged)', () => {
    const view = mount({ variant: 'modal', title: 'TITLE', close: { label: 'C', onPress: () => undefined }, script: 'latin' });
    expect(view.byId('.title').props.accessibilityRole).toBe('header');
    expect(view.all('.spacer').map((n) => n.props.testID)).toEqual([]);
    view.unmount();
  });
});
