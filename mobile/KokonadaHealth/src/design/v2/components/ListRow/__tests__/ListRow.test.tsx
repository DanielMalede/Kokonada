import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { ListRow, type ListRowProps } from '../ListRow.tsx';

// ListRow (F10; P2 spec §2 Options, E-P2-4: the rows of the activity RadioGroup): one row of a list, one target.
//   · At least row.min (56), as wide as its column. The caller's leading mark at the start, spacing 4 (12), then the label
//     in ui.body, text.primary, at flex 1, wrapping and never capped.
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
  it('at least row.min; the leading mark at the start, 12, the label in ui.body, text.primary, flex 1, never capped', () => {
    const view = mount({ leading: <View testID="the.mark" /> });
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.row.min, alignSelf: 'stretch' });
    const kids = (view.byId('.row').children as Node[]).map((n) => n.props.testID);
    expect(kids).toEqual(['listRow.leading', 'listRow.label']);
    const label = view.byId('.label');
    expect(flat(label)).toMatchObject({ flex: 1, marginStart: BASE.spacing['4'], fontSize: BASE.type.ui.body.latin.size, color: DIRECTIONS.abyss.color.dark.text.primary.hex });
    expect(label.props.numberOfLines).toBeUndefined();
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
});
