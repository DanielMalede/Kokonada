import React from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { LabModeProvider } from '../../ReservedSlot/labMode.tsx';
import { AI_DISCLOSURE_KEY, AI_DISCLOSURE_LINES, AI_DISCLOSURE_LINES_2X, AiDisclosure, type AiDisclosureProps } from '../AiDisclosure.tsx';

// AiDisclosure (F10 group F; P10 §1 item 2, charter §3; P11 S.1 item 1): the AI line, one shared constant for P10 and
// P11's first layer. It renders the held key legal.aiDisclosure.short and never types its words: it asks the caller's
// copy lookup for that one key, and while the key is held it is a heldCopy ReservedSlot at the key's budget (4 lines EN,
// 5 HE at 1.0; 8 and 9 at 2.0, P10 §6, UI-433), which never collapses. A 16 info glyph at the start; ui.legal, text.secondary; never a live region.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: AiDisclosureProps, { face = 'dark' as Face, lab = false } = {}) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <LabModeProvider value={lab}>
        <DirectionProvider direction="abyss" face={face}>
          <AiDisclosure {...props} />
        </DirectionProvider>
      </LabModeProvider>,
    );
  });
  const id = props.testID ?? 'aiDisclosure';
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  // the words drawn: a strut (D352-1) is zero-width lines and draws nothing
  const texts = () => r.root.findAllByType(Text).map((n) => n.props.children).filter((c) => !/^[\u200B\n]+$/.test(String(c)));
  return { r, all, byId, texts, unmount: () => act(() => r.unmount()) };
}

describe('AiDisclosure', () => {
  it('the key is the shared constant’s, and the budgets are the spec row’s (P10 §6: 4 / 5 lines at 1.0, 8 / 9 at 2.0)', () => {
    expect(AI_DISCLOSURE_KEY).toBe('legal.aiDisclosure.short');
    expect(AI_DISCLOSURE_LINES).toEqual({ latin: 4, hebrew: 5 });
    expect(AI_DISCLOSURE_LINES_2X).toEqual({ latin: 8, hebrew: 9 });
  });

  it.each([
    ['latin', 1, 4],
    ['latin', 1.5, 6],
    ['latin', 2, 8],
    ['hebrew', 1, 5],
    ['hebrew', 1.5, 7],
    ['hebrew', 2, 9],
  ] as const)('UI-433, held (%s) at font %s: the slot holds %d ui.legal lines, each laid out by the platform (D352-1: a strut of them, never token × font scale)', (script, scale, lines) => {
    const window = Dimensions.get('window');
    jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
    const view = mount({ copy: () => null, script });
    const strut = view.byId('.held.strut');
    expect([String(strut.props.children).split('\n').length, flat(strut).lineHeight, flat(view.byId('.held')).minHeight]).toEqual([lines, BASE.type.ui.legal[script].lineHeight, undefined]);
    view.unmount();
    jest.restoreAllMocks();
  });

  it('asks the caller’s lookup for that one key and nothing else', () => {
    const copy = jest.fn(() => null);
    const view = mount({ copy, script: 'latin' });
    expect(copy.mock.calls).toEqual([[AI_DISCLOSURE_KEY]]);
    view.unmount();
  });

  it.each(['latin', 'hebrew'] as const)('held (%s): a heldCopy slot at the key’s budget, never collapsed, and no words drawn', (script) => {
    const view = mount({ copy: () => null, script });
    const slot = view.byId('.held');
    expect(slot).toBeDefined();
    expect(String(view.byId('.held.strut').props.children).split('\n').length).toBeGreaterThanOrEqual(AI_DISCLOSURE_LINES[script]);
    expect(view.all('.text')).toEqual([]);
    expect(view.texts()).toEqual([]);
    view.unmount();
  });

  it('held, in the lab: the slot shows its outline and the caller’s lab tag', () => {
    const view = mount({ copy: () => null, script: 'latin', labTag: 'RESERVED · not final' }, { lab: true });
    expect(view.texts()).toEqual(['RESERVED · not final']);
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s, approved: the words the lookup returns, in ui.legal and text.secondary, at flex 1 beside the glyph', (face) => {
    const view = mount({ copy: () => 'APPROVED-TEXT', script: 'latin' }, { face });
    const text = view.byId('.text');
    expect(text.props.children).toBe('APPROVED-TEXT');
    expect(flat(text)).toMatchObject({ fontSize: BASE.type.ui.legal.latin.size, lineHeight: BASE.type.ui.legal.latin.lineHeight, color: T.color[face].text.secondary.hex });
    expect(flat(view.byId('.column'))).toMatchObject({ flex: 1, marginStart: BASE.spacing['3'] });
    expect(view.all('.held')).toEqual([]);
    view.unmount();
  });

  it('the glyph: the info mark at icon.xs (16) in text.secondary, at the start, aligned to the first ui.legal line', () => {
    const view = mount({ copy: () => null, script: 'hebrew' });
    expect(flat(view.byId('.glyph.icon'))).toMatchObject({ width: BASE.icon.xs, height: BASE.icon.xs });
    // D352-1: centred on the first ui.legal line by the platform's own line (StatusMark's strut), never token × font scale
    expect([flat(view.byId('.glyph')).marginTop, flat(view.byId('.glyph.strut')).lineHeight]).toEqual([undefined, BASE.type.ui.legal.hebrew.lineHeight]);
    expect(flat(view.byId('')).flexDirection).toBe('row');
    view.unmount();
  });

  it('never a live region or an alert, and read as plain text in order (P10 §5)', () => {
    const view = mount({ copy: () => 'APPROVED-TEXT', script: 'latin' });
    for (const n of [view.byId(''), view.byId('.text')]) {
      expect([n.props.accessibilityLiveRegion, n.props.accessibilityRole]).toEqual([undefined, undefined]);
    }
    view.unmount();
  });

  it('an empty answer from the lookup is still held: the slot never collapses to nothing', () => {
    const view = mount({ copy: () => '', script: 'latin' });
    expect(view.all('.held')).toHaveLength(1);
    expect(view.all('.text')).toEqual([]);
    view.unmount();
  });
});
