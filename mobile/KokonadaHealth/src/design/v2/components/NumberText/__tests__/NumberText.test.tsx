import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { LRI, PDI } from '../../LegalReader/legalDocument.ts';
import { NumberText, type NumberTextProps } from '../NumberText.tsx';

// NumberText (F10; P7 §1, §2 MetricRow, §4; P4 charter §1): a value and its unit.
//   · The value in ui.title with tabular figures, text.primary; the unit in ui.body, text.secondary, spacing 2 (4) after
//     it. Both LTR-isolated, so a Hebrew page never reorders a number or its unit (P7 §4).
//   · On one row while it fits, wrapping the unit under the value when it does not (flexWrap), never capped.
//   · The figures are the value at the caller's fractionDigits, Latin digits; values swap instantly, with no count-up.
//   · A value that is not finite draws nothing: the honest-empty sentence is the MetricRow's, never a dash or a 0.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const C = DIRECTIONS.abyss.color.dark;

function mount(props: Partial<NumberTextProps>) {
  const all: NumberTextProps = { value: 62, unit: 'bpm', script: 'hebrew', ...props };
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <NumberText {...all} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `number${sub}`);
  const has = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `number${sub}`).length > 0;
  return { r, byId, has, unmount: () => act(() => r.unmount()) };
}

describe('NumberText', () => {
  it('the value in ui.title, tabular, text.primary; the unit in ui.body, text.secondary, 4 after it; both LTR-isolated', () => {
    const view = mount({});
    const value = view.byId('.value');
    const unit = view.byId('.unit');
    expect([value.props.children, unit.props.children]).toEqual([`${LRI}62${PDI}`, `${LRI}bpm${PDI}`]);
    expect(flat(value)).toMatchObject({ fontSize: BASE.type.ui.title.hebrew.size, color: C.text.primary.hex, fontVariant: ['tabular-nums'] });
    expect(flat(unit)).toMatchObject({ fontSize: BASE.type.ui.body.hebrew.size, color: C.text.secondary.hex, marginStart: BASE.spacing['2'] });
    expect(flat(view.byId(''))).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' });
    for (const n of [value, unit]) expect([n.props.numberOfLines, n.props.adjustsFontSizeToFit]).toEqual([undefined, undefined]);
    view.unmount();
  });

  it.each([[7.25, 1, '7.3'], [7.25, 0, '7'], [1234.5, 0, '1235'], [0, 0, '0']] as const)('%d at %d digits reads %s, in Latin digits, no grouping', (value, fractionDigits, text) => {
    const view = mount({ value, fractionDigits });
    expect(view.byId('.value').props.children).toBe(`${LRI}${text}${PDI}`);
    view.unmount();
  });

  it('no unit: the value alone', () => {
    const view = mount({ unit: undefined });
    expect(view.has('.unit')).toBe(false);
    view.unmount();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])('%d draws nothing: never a dash or a 0', (value) => {
    const view = mount({ value });
    expect(view.r.toJSON()).toBeNull();
    view.unmount();
  });
});
