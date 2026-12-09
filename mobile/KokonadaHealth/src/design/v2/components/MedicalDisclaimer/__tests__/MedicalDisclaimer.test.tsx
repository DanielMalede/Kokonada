import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS } from '../../../tokens/tokens.generated.ts';
import { ReservedSlot } from '../../ReservedSlot/ReservedSlot.tsx';
import { MEDICAL_CONSULT_KEY, MEDICAL_DISCLAIMER_KEY, MEDICAL_LINES, MEDICAL_LINES_2X, MedicalDisclaimer, type MedicalKey } from '../MedicalDisclaimer.tsx';

// MedicalDisclaimer (F10; P4 §2 item 5, P7 §2 item 5; REG-005, REG-079, REG-082, compliance P4/P7 "never truncated"):
//   · The two held keys, legal.medical.disclaimer then legal.medical.consult, spacing 3 (8) apart; never legalCopy.ts, and
//     no word of its own (T11): it asks the caller's copy lookup for each key.
//   · Each line in ui.legal, text.secondary, never capped. While a key is held (the lookup answers null or white space)
//     it is a heldCopy ReservedSlot at that key's budget, so the page never moves when the text lands.
//
// The budgets are the designer's ruling of 2026-12-02 (UI-455; Kokonada-private/design-v2/medical_disclaimer_budgets_ruling_2026-12-02.md):
//   "RULING: `legal.medical.disclaimer` = {latin lines 3, lines2x 6; hebrew lines 4, lines2x 8}"
//   "RULING: `legal.medical.consult` = {latin lines 3, lines2x 5; hebrew lines 3, lines2x 6}"
//   "Spot check at 1.5: disclaimer Latin ceil(4.5) = 5, Hebrew 6; consult Latin ceil(4) = 4, Hebrew ceil(4.5) = 5."
//   Character budgets 105/120 (disclaimer) and 80/90 (consult); consult Latin at 1.0 moves from 2 to 3.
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

describe('MedicalDisclaimer: the held budgets (the designer’s ruling of 2026-12-02, UI-455)', () => {
  it('the ruled counts at 1.0 and 2.0', () => {
    expect(MEDICAL_LINES).toEqual({ [MEDICAL_DISCLAIMER_KEY]: { latin: 3, hebrew: 4 }, [MEDICAL_CONSULT_KEY]: { latin: 3, hebrew: 3 } });
    expect(MEDICAL_LINES_2X).toEqual({ [MEDICAL_DISCLAIMER_KEY]: { latin: 6, hebrew: 8 }, [MEDICAL_CONSULT_KEY]: { latin: 5, hebrew: 6 } });
  });

  // lines(s) per the ruling: [key, script, at 1.0, at 1.5, at 2.0]; each a ui.legal line the platform lays out (D352-1: a
  // strut of lines(s) lines, never lines × token × font scale, which Android 14 and later do not draw).
  it.each([
    ['disclaimer', 'latin', 3, 5, 6],
    ['disclaimer', 'hebrew', 4, 6, 8],
    ['consult', 'latin', 3, 4, 5],
    ['consult', 'hebrew', 3, 5, 6],
  ] as const)('held %s (%s) holds %d / %d / %d lines at 1.0 / 1.5 / 2.0', (name, script, at1, at15, at2) => {
    const window = Dimensions.get('window');
    for (const [scale, lines] of [[1, at1], [1.5, at15], [2, at2]] as const) {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
      const view = mount(() => null, script);
      const strut = view.byId(`.${name}.held.strut`);
      expect([name, scale, String(strut.props.children).split('\n').length, flat(strut).lineHeight]).toEqual([name, scale, lines, BASE.type.ui.legal[script].lineHeight]);
      view.unmount();
      jest.restoreAllMocks();
    }
  });

  // A page whose content IS the medical statement (P14's statements, P5 §0.2: "Where legal text is the page's content,
  // it is ui.body") sets it as content, not as a legal footnote.
  it('variant content: each approved line in ui.body, text.primary, never capped; legal stays the default', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <MedicalDisclaimer copy={(k) => (k === MEDICAL_DISCLAIMER_KEY ? 'D words' : 'C words')} script="hebrew" variant="content" />
        </DirectionProvider>,
      );
    });
    for (const id of ['medical.disclaimer', 'medical.consult']) {
      const line = r.root.find((n) => isHost(n) && n.props.testID === id);
      expect(flat(line)).toMatchObject({ fontSize: BASE.type.ui.body.hebrew.size, lineHeight: BASE.type.ui.body.hebrew.lineHeight, color: DIRECTIONS.abyss.color.dark.text.primary.hex });
      expect(line.props.numberOfLines).toBeUndefined();
    }
    act(() => r.unmount());
    const legal = mount(() => 'words');
    expect(flat(legal.byId('.disclaimer'))).toMatchObject({ fontSize: BASE.type.ui.legal.latin.size, color: DIRECTIONS.abyss.color.dark.text.secondary.hex });
    legal.unmount();
  });

  it('variant content while held: each slot holds its budget in ui.body lines, so the page never moves when the text lands', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <DirectionProvider direction="abyss" face="dark">
          <MedicalDisclaimer copy={() => null} script="latin" variant="content" />
        </DirectionProvider>,
      );
    });
    const slots = r.root.findAll((n) => n.type === ReservedSlot);
    expect(slots.map((s) => [s.props.id, s.props.role, s.props.lines, s.props.lines2x])).toEqual([
      [MEDICAL_DISCLAIMER_KEY, 'body', MEDICAL_LINES[MEDICAL_DISCLAIMER_KEY].latin, MEDICAL_LINES_2X[MEDICAL_DISCLAIMER_KEY].latin],
      [MEDICAL_CONSULT_KEY, 'body', MEDICAL_LINES[MEDICAL_CONSULT_KEY].latin, MEDICAL_LINES_2X[MEDICAL_CONSULT_KEY].latin],
    ]);
    act(() => r.unmount());
  });
});
