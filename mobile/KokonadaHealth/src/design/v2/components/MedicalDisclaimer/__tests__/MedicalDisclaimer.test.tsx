import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { ReservedSlot } from '../../ReservedSlot/ReservedSlot.tsx';
import { MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY, MEDICAL_LINES, MedicalDisclaimer, type MedicalKey } from '../MedicalDisclaimer.tsx';

// MedicalDisclaimer (F10; P4 §2 item 5, P7 §2 item 5; REG-005, REG-079, REG-082, compliance P4/P7 "never truncated"):
//   · The two held keys, legal.medical.disclaimer then legal.medical.consult, spacing 3 (8) apart; never legalCopy.ts, and
//     no word of its own (T11): it asks the caller's copy lookup for each key.
//   · Each line in ui.legal, text.secondary, never capped. While a key is held (the lookup answers null or white space)
//     it is a heldCopy ReservedSlot at that key's provisional budget, so the page never moves when the text lands.
//   · Plain text: no role, no live region, no alert.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';

function mount(copy: (key: MedicalKey) => string | null, script: 'latin' | 'hebrew' = 'latin') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        <MedicalDisclaimer copy={copy} script={script} />
      </DirectionProvider>,
    );
  });
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `medical${sub}`);
  return { r, byId, unmount: () => act(() => r.unmount()) };
}

describe('MedicalDisclaimer', () => {
  it('asks the caller for exactly its two keys, in order', () => {
    const asked: string[] = [];
    const view = mount((key) => {
      asked.push(key);
      return null;
    });
    expect(asked).toEqual([MEDICAL_DISCLAIMER_KEY, MEDICAL_CONSULT_KEY]);
    expect([MEDICAL_DISCLAIMER_KEY, MEDICAL_CONSULT_KEY]).toEqual(['legal.medical.disclaimer', 'legal.medical.consult']);
    view.unmount();
  });

  it.each(['latin', 'hebrew'] as const)('%s: with the text, each line in ui.legal, text.secondary, never capped, 8 apart, no role', (script) => {
    const view = mount((key) => `approved ${key}`, script);
    const t = BASE.type.ui.legal[script];
    const first = view.byId('.disclaimer');
    const second = view.byId('.consult');
    expect([first.props.children, second.props.children]).toEqual([`approved ${MEDICAL_DISCLAIMER_KEY}`, `approved ${MEDICAL_CONSULT_KEY}`]);
    for (const line of [first, second]) {
      expect(flat(line)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, color: DIRECTIONS.abyss.color.dark.text.secondary.hex });
      expect([line.props.numberOfLines, line.props.accessibilityRole, line.props.accessibilityLiveRegion]).toEqual([undefined, undefined, undefined]);
    }
    expect(flat(view.byId('.consultBox'))).toMatchObject({ marginTop: BASE.spacing['3'] });
    view.unmount();
  });

  it.each([null, '', '   '])('a held key (%j) is a heldCopy slot at its budget, in the legal role', (held) => {
    const view = mount(() => held, 'hebrew');
    const slots = view.r.root.findAllByType(ReservedSlot);
    expect(slots.map((s) => [s.props.kind, s.props.id, s.props.role, s.props.lines])).toEqual([
      ['heldCopy', MEDICAL_DISCLAIMER_KEY, 'legal', MEDICAL_LINES[MEDICAL_DISCLAIMER_KEY].hebrew],
      ['heldCopy', MEDICAL_CONSULT_KEY, 'legal', MEDICAL_LINES[MEDICAL_CONSULT_KEY].hebrew],
    ]);
    view.unmount();
  });

  it('one key held and the other approved: each line on its own', () => {
    const view = mount((key) => (key === MEDICAL_CONSULT_KEY ? 'approved' : null));
    expect(view.r.root.findAllByType(ReservedSlot).map((s) => s.props.id)).toEqual([MEDICAL_DISCLAIMER_KEY]);
    expect(view.byId('.consult').props.children).toBe('approved');
    view.unmount();
  });
});
