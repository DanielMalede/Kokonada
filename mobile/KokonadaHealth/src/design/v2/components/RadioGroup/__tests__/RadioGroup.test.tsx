import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { ListRow } from '../../ListRow/ListRow.tsx';
import { RadioGroup, type RadioGroupProps } from '../RadioGroup.tsx';

// RadioGroup (F10; P2 spec §2 Options item 2, E-P2-4: activity.none plus the six activities; rows 56): one choice of many.
//   · The radiogroup role named by the caller's title (session.activity.title), which it draws above the rows in ui.label,
//     text.secondary, as a header.
//   · One ListRow per option, in the caller's order, each the radio role with its checked state, named by its label.
//   · The mark: an icon.m ring with a button.keyline keyline, line.control when unselected; text.primary with a centred
//     dot (half the ring) when selected. Ink only, never tinted. It changes at once: no motion.
//   · Controlled: a press asks the page for that value; pressing the selected one asks nothing.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;
const OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'walking', label: 'Walking' },
  { value: 'running', label: 'Running' },
] as const;

function mount(props: Partial<RadioGroupProps<string>>) {
  const all: RadioGroupProps<string> = { title: 'Activity', options: OPTIONS, value: 'none', onChange: jest.fn(), script: 'latin', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <RadioGroup {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `radioGroup${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `radioGroup${sub}`).length > 0;
  return { r, all, byId, has, unmount: () => act(() => r.unmount()) };
}

describe('RadioGroup', () => {
  it('the radiogroup role named by the title, drawn above the rows in ui.label, text.secondary, as a header', () => {
    const view = mount({});
    const root = view.byId('');
    expect([root.props.accessibilityRole, root.props.accessibilityLabel]).toEqual(['radiogroup', 'Activity']);
    const title = view.byId('.title');
    expect([title.props.children, title.props.accessibilityRole]).toEqual(['Activity', 'header']);
    expect(flat(title)).toMatchObject({ fontSize: BASE.type.ui.label.latin.size, color: C.text.secondary.hex });
    view.unmount();
  });

  it('one ListRow per option in order, each the radio role with its checked state, named by its label', () => {
    const view = mount({ value: 'walking' });
    const rows = view.r.root.findAllByType(ListRow);
    expect(rows.map((r) => [r.props.label, r.props.accessibilityRole, r.props.accessibilityState])).toEqual([
      ['None', 'radio', { checked: false }],
      ['Walking', 'radio', { checked: true }],
      ['Running', 'radio', { checked: false }],
    ]);
    view.unmount();
  });

  it('the mark: an icon.m ring, line.control unselected; text.primary with a centred dot of half the ring when selected', () => {
    const view = mount({ value: 'walking' });
    const off = view.byId('.none.mark');
    const on = view.byId('.walking.mark');
    expect(flat(off)).toMatchObject({ width: BASE.icon.m, height: BASE.icon.m, borderRadius: BASE.icon.m / 2, borderWidth: DIRECTIONS.abyss.button.keyline, borderColor: C.line.control.hex });
    expect(flat(on)).toMatchObject({ borderColor: C.text.primary.hex });
    expect(view.has('.none.dot')).toBe(false);
    expect(flat(view.byId('.walking.dot'))).toMatchObject({ width: BASE.icon.m / 2, height: BASE.icon.m / 2, borderRadius: BASE.icon.m / 4, backgroundColor: C.text.primary.hex });
    view.unmount();
  });

  it('a press asks the page for that value; pressing the selected one asks nothing', () => {
    const view = mount({ value: 'none' });
    const rows = view.r.root.findAllByType(ListRow);
    act(() => rows[2].props.onPress());
    expect(view.all.onChange).toHaveBeenCalledWith('running');
    act(() => rows[0].props.onPress());
    expect(view.all.onChange).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
