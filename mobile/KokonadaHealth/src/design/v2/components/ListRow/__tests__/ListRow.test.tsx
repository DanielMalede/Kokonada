import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { ListRow, type ListRowProps } from '../ListRow.tsx';

// ListRow (F10; P2 spec §2 Options, E-P2-4: the rows of the activity RadioGroup): one row of a list, one target.
//   · At least row.min (56), as wide as its column. The caller's leading mark centred in a fixed spacing.9 (40) slot at the
//     start (P5 §0.3, D352-4), on the centre of the label's first line (LineStrut's FirstLineSlot, D352-1), spacing.5 (16),
//     then the label in ui.body, text.primary, at flex 1, wrapping and never capped.
//   · Pressable with the caller's role and state (a radio, a button) and the label as its name; without onPress it is
//     plain. Keyboard or D-pad focus draws the focus ring around the row. It mirrors with the page.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';

function mount(props: Partial<ListRowProps>) {
  const all: ListRowProps = { label: 'Walking', script: 'latin', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <ListRow {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `listRow${sub}`);
  const pressables = () => r.root.findAll((n) => !isHost(n) && n.props.testID === 'listRow' && typeof n.props.onPress === 'function');
  return { r, all, byId, pressables, unmount: () => act(() => r.unmount()) };
}

describe('ListRow', () => {
  it('at least row.min; the leading mark at the start, 16, the label in ui.body, text.primary, flex 1, never capped', () => {
    const view = mount({ leading: <View testID="the.mark" /> });
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.row.min, alignSelf: 'stretch' });
    const kids = (view.byId('.row').children as Node[]).map((n) => n.props.testID);
    expect(kids).toEqual(['listRow.leading', 'listRow.label']);
    const label = view.byId('.label');
    expect(flat(label)).toMatchObject({ flex: 1, marginStart: BASE.spacing['5'], fontSize: BASE.type.ui.body.latin.size, color: DIRECTIONS.abyss.color.dark.text.primary.hex });
    expect(label.props.numberOfLines).toBeUndefined();
    view.unmount();
  });

  // D352-4 (the designer's G8 round 1 on #352 at 74d42ec; P5 §0.3 row.leadingSlot): every row with a mark starts its
  // label at one edge (40 + 16 = 56 dp), whatever the mark's own width, and a wrapped label keeps its mark on line 1.
  it.each([['a narrow mark', 16], ['a wide mark', 40]] as const)('D352-4, %s: a fixed spacing.9 slot, the mark centred in it on the label’s first line', (_name, w) => {
    const view = mount({ leading: <View testID="the.mark" style={{ width: w, height: w }} />, script: 'hebrew' });
    expect(flat(view.byId('.row'))).toMatchObject({ flexDirection: 'row', alignItems: 'flex-start' });
    const slot = view.byId('.leading');
    expect(flat(slot)).toMatchObject({ width: BASE.spacing['9'], alignItems: 'center' });
    // The mark sits in a FirstLineSlot of the label's own role and script: its strut is one ui.body line.
    const first = view.byId('.leading.firstLine');
    expect(first.findAll((n) => isHost(n) && n.props.testID === 'the.mark')).toHaveLength(1);
    const strut = view.byId('.leading.firstLine.strut');
    expect(flat(strut).fontSize).toBe(BASE.type.ui.body.hebrew.size);
    expect(flat(view.byId('.label')).marginStart).toBe(BASE.spacing['5']);
    view.unmount();
  });

  it('no leading mark: the label alone, with no gap', () => {
    const view = mount({});
    expect((view.byId('.row').children as Node[]).map((n) => n.props.testID)).toEqual(['listRow.label']);
    expect(flat(view.byId('.label')).marginStart).toBe(0);
    view.unmount();
  });

  it('with onPress: the caller’s role and state, named by the label; one call per press', () => {
    const onPress = jest.fn();
    const view = mount({ onPress, accessibilityRole: 'radio', accessibilityState: { checked: true } });
    const [p] = view.pressables();
    expect([p.props.accessibilityRole, p.props.accessibilityLabel, p.props.accessibilityState]).toEqual(['radio', 'Walking', { checked: true }]);
    act(() => p.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => p.props.onFocus());
    expect(view.byId('.focusRing')).toBeTruthy();
    view.unmount();
  });

  it('without onPress: nothing pressable', () => {
    const view = mount({});
    expect(view.pressables()).toHaveLength(0);
    view.unmount();
  });

  // P5 §0.3 (B3's ListRow): the two-line row and the trailing slot, additive to the B2 row above.
  it('supporting: a second line at ui.legal metrics in text.secondary under the label, row.twoLine tall, both never capped', () => {
    const view = mount({ supporting: 'Last session 2 days ago', leading: <View testID="the.mark" /> });
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.row.twoLine });
    expect((view.byId('.row').children as Node[]).map((n) => n.props.testID)).toEqual(['listRow.leading', 'listRow.text']);
    expect(flat(view.byId('.text'))).toMatchObject({ flex: 1, marginStart: BASE.spacing['5'] });
    expect((view.byId('.text').children as Node[]).map((n) => n.props.testID)).toEqual(['listRow.label', 'listRow.supporting']);
    const sup = view.byId('.supporting');
    expect(flat(sup)).toMatchObject({ fontSize: BASE.type.ui.legal.latin.size, lineHeight: BASE.type.ui.legal.latin.lineHeight, color: DIRECTIONS.abyss.color.dark.text.secondary.hex });
    expect(sup.props.numberOfLines).toBeUndefined();
    expect(sup.props.children).toBe('Last session 2 days ago');
    view.unmount();
  });

  it('supporting on a pressable row: the name reads both lines, label first', () => {
    const view = mount({ supporting: 'Spotify', onPress: jest.fn(), accessibilityRole: 'button' });
    expect(view.pressables()[0].props.accessibilityLabel).toBe('Walking, Spotify');
    view.unmount();
  });

  it('trailing: the caller’s node at the end, spacing.5 after the text, centred on the row', () => {
    const view = mount({ trailing: <View testID="the.chevron" /> });
    expect((view.byId('.row').children as Node[]).map((n) => n.props.testID)).toEqual(['listRow.label', 'listRow.trailing']);
    const t = view.byId('.trailing');
    expect(flat(t)).toMatchObject({ marginStart: BASE.spacing['5'], alignSelf: 'center' });
    expect(t.findAll((n) => isHost(n) && n.props.testID === 'the.chevron')).toHaveLength(1);
    view.unmount();
  });

  it('trailingPlacement below (P5 §0.3: a long action, or font ≥ 1.3): the trailing node moves under the text, start-aligned', () => {
    const view = mount({ trailing: <View testID="the.action" />, trailingPlacement: 'below', supporting: 'More' });
    expect((view.byId('.row').children as Node[]).map((n) => n.props.testID)).toEqual(['listRow.text']);
    const kids = (view.byId('.text').children as Node[]).map((n) => n.props.testID);
    expect(kids).toEqual(['listRow.label', 'listRow.supporting', 'listRow.trailing']);
    expect(flat(view.byId('.trailing'))).toMatchObject({ alignSelf: 'flex-start', marginTop: BASE.spacing['3'] });
    view.unmount();
  });

  it('a one-line row keeps row.min and the B2 shape exactly (no text wrapper, no trailing box)', () => {
    const view = mount({});
    expect(flat(view.byId('')).minHeight).toBe(BASE.row.min);
    expect(view.r.root.findAll((n) => isHost(n) && (n.props.testID === 'listRow.text' || n.props.testID === 'listRow.trailing'))).toHaveLength(0);
    view.unmount();
  });
});
