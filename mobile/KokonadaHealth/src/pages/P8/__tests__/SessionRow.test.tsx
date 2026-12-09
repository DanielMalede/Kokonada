import React from 'react';
import { I18nManager, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../design/v2/tokens/DirectionProvider.tsx';
import { BASE } from '../../../design/v2/tokens/tokens.generated.ts';
import { SessionRow, type SessionRowProps } from '../SessionRow.tsx';
import type { ArchiveRowView } from '../archiveParse.ts';

// SessionRow (P8 spec §2 "SessionRow", §5; charter §3, P8-D B): MomentMark of the row's own points (40), 16, the time
// over the source; a chevron only when the row can begin again, and then the whole row is one button with the
// label and hint; any other row is plain text. MomentMark never mirrors: its bead coordinates are the same under RTL.

type Node = ReactTestRenderer.ReactTestInstance;
const isHost = (n: Node) => typeof n.type === 'string';

const POINTS: ArchiveRowView = { id: 'a', at: 0, source: 'points', taps: [{ x: 0.5, y: 0.5 }, { x: -0.5, y: -0.25 }] };
const HEART: ArchiveRowView = { id: 'b', at: 0, source: 'heartRate', taps: [] };

function mount(props: Partial<SessionRowProps>) {
  const all: SessionRowProps = { row: POINTS, time: '14:32', source: 'From your points', label: 'L', hint: 'H', script: 'latin', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <SessionRow {...all} />
      </DirectionProvider>,
    );
  });
  const find = (id: string) => r.root.findAll(n => isHost(n) && n.props.testID === id);
  return { r, find };
}

describe('SessionRow', () => {
  it('a row with points and onBegin is one button with its label and hint, a chevron, and a press hands the row back', () => {
    const onBegin = jest.fn();
    const { find, r } = mount({ onBegin });
    const [button] = find('sessionRow');
    expect(button.props.accessibilityRole).toBe('button');
    expect([button.props.accessibilityLabel, button.props.accessibilityHint]).toEqual(['L', 'H']);
    expect(find('sessionRow.chevron')).toHaveLength(1);
    expect(find('sessionRow.time')[0].props.children).toBe('14:32');
    expect(find('sessionRow.source')[0].props.children).toBe('From your points');
    const press = r.root.find(n => !isHost(n) && n.props.testID === 'sessionRow' && typeof n.props.onPress === 'function');
    act(() => press.props.onPress());
    expect(onBegin).toHaveBeenCalledWith(POINTS);
  });

  it('a heart row is plain text: no button, no chevron, an empty lens', () => {
    const { find } = mount({ row: HEART, source: 'From heart rate', onBegin: undefined });
    const [row] = find('sessionRow');
    expect(row.props.accessibilityRole).toBeUndefined();
    expect(row.props.onPress).toBeUndefined();
    expect(row.props.accessibilityLabel).toBe('L');
    expect(find('sessionRow.chevron')).toHaveLength(0);
    expect(find('sessionRow.mark.bead.0')).toHaveLength(0);
  });

  it('a row with no time draws no time line', () => {
    const { find } = mount({ time: null });
    expect(find('sessionRow.time')).toHaveLength(0);
  });

  it('min 72 tall with 12 vertical padding; the mark is 40 then 16', () => {
    const { find } = mount({});
    const style = StyleSheet.flatten(find('sessionRow.body')[0].props.style);
    expect(style).toMatchObject({ minHeight: BASE.row.twoLine, paddingVertical: BASE.spacing['4'] });
    expect([BASE.row.twoLine, BASE.spacing['4']]).toEqual([72, 12]);
    expect(StyleSheet.flatten(find('sessionRow.mark')[0].props.style)).toMatchObject({ width: 40, height: 40 });
  });

  it('MomentMark under RTL: the bead coordinates equal the LTR ones', () => {
    const ltr = mount({}).find('sessionRow.mark.bead.0').map(n => StyleSheet.flatten(n.props.style));
    const was = I18nManager.isRTL;
    (I18nManager as { isRTL: boolean }).isRTL = true;
    try {
      const rtl = mount({}).find('sessionRow.mark.bead.0').map(n => StyleSheet.flatten(n.props.style));
      expect(rtl).toEqual(ltr);
      expect(ltr[0]).toHaveProperty('left');
    } finally {
      (I18nManager as { isRTL: boolean }).isRTL = was;
    }
  });
});
