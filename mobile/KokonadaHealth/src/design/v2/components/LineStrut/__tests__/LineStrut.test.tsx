import React from 'react';
import { StyleSheet, View } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE } from '../../../tokens/tokens.generated.ts';
import { FirstLineSlot, LineStrut, STRUT_CHAR } from '../LineStrut.tsx';

// D352-1 (the designer's G8 round 1 of #352, P1): Android 14 and later scale text non-linearly, so a line's height is
// never token.lineHeight × fontScale (at 2.0 ui.title's line is about 37 dp, not 56). The platform is the only source:
// a strut, an invisible one-line (or n-line) Text in the same role and script, takes the line's real height, and a glyph
// beside it is centred on it; a reserve is n lines of the strut. Jest cannot lay text out, so these pin the structure.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';

function mount(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face="dark">
        {el}
      </DirectionProvider>,
    );
  });
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  return { r, byId };
}

describe('LineStrut (D352-1)', () => {
  it.each([
    ['body', 'latin', 1],
    ['label', 'hebrew', 1],
    ['title', 'latin', 2],
    ['legal', 'hebrew', 4],
  ] as const)('%s %s × %i: an invisible Text of that many zero-width lines, in the role’s own face, size and line height', (role, script, lines) => {
    const { byId } = mount(<LineStrut role={role} script={script} lines={lines} testID="s" />);
    const strut = byId('s');
    expect(strut.type).toBe('Text');
    expect(strut.props.children).toBe(Array.from({ length: lines }, () => STRUT_CHAR).join('\n'));
    const t = BASE.type.ui[role][script];
    expect(flat(strut)).toMatchObject({ fontSize: t.size, lineHeight: t.lineHeight, opacity: 0 });
    // never sized by the window's font scale: the platform scales it, as it scales the words beside it
    expect(flat(strut)).not.toHaveProperty('height');
    expect(flat(strut)).not.toHaveProperty('minHeight');
  });

  it('is out of TalkBack, touch and selection', () => {
    const { byId } = mount(<LineStrut role="body" script="latin" testID="s" />);
    const strut = byId('s');
    expect(strut.props).toMatchObject({ accessible: false, importantForAccessibility: 'no', accessibilityElementsHidden: true, selectable: false, pointerEvents: 'none' });
  });

  it('reports the line height it was laid out at: its height ÷ its lines', () => {
    const seen: number[] = [];
    const { byId } = mount(<LineStrut role="title" script="latin" lines={2} onLineHeight={(h) => seen.push(h)} testID="s" />);
    act(() => byId('s').props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 0, height: 74 } } }));
    expect(seen).toEqual([37]);
  });

  it.each([0, -1, 1.5, Number.NaN])('refuses a line count of %s', (lines) => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => mount(<LineStrut role="body" script="latin" lines={lines} testID="s" />)).toThrow(/LineStrut: lines/);
    jest.restoreAllMocks();
  });
});

describe('FirstLineSlot (D352-1)', () => {
  it('centres its child on the first line of the role it names: a row of the one-line strut and the child, both centred', () => {
    const { byId } = mount(
      <FirstLineSlot role="body" script="hebrew" testID="g">
        <View testID="glyph" style={{ width: 20, height: 20 }} />
      </FirstLineSlot>,
    );
    const slot = byId('g');
    expect(flat(slot)).toMatchObject({ flexDirection: 'row', alignItems: 'center' });
    expect(flat(slot)).not.toHaveProperty('marginTop');
    const kids = slot.children.filter((c): c is Node => typeof c !== 'string');
    expect(kids.map((k) => k.props.testID)).toEqual(['g.strut', 'glyph']);
    const strut = byId('g.strut');
    expect(strut.props.children).toBe(STRUT_CHAR);
    expect(flat(strut)).toMatchObject({ lineHeight: BASE.type.ui.body.hebrew.lineHeight, opacity: 0 });
  });
});
