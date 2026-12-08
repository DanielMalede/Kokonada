import React from 'react';
import { Dimensions, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ReservedSlot, type ReservedSlotProps } from '../ReservedSlot.tsx';
import { LabModeProvider } from '../labMode.tsx';

// ReservedSlot (F10, the legal group; P1 charter §0.3, P10 brief B1-RA-122, DEC-194 items 74 and 75), two kinds:
//   · reservedPlace: space kept for a later ruling (DEC-066's consent place). Outside the lab it renders nothing and takes
//     no space, whatever __DEV__ is; in the lab it draws inert outlines, with no role, label, action or focus, marked by
//     the caller's tag ("RESERVED · not final"). Lab mode comes only from the provider the lab root mounts.
//   · heldCopy: an R slot the held branch fills. It never collapses: it holds its budget everywhere, the line count at the
//     font scale s (lines at 1.0, lines2x at 2.0: ceil(lines + (lines2x − lines)·(s − 1)), lines2x from 2.0 up, UI-433) ×
//     the role's line height × s; in the lab the same outline and tag show where it is.
// Its tag is the caller's (lab-only strings, never a catalog's); the slot holds no copy.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;
const TAG = 'RESERVED · not final';

function mount(props: ReservedSlotProps, lab: boolean | undefined, face: Face = 'dark') {
  const slot = <ReservedSlot {...props} />;
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        {lab === undefined ? slot : <LabModeProvider value={lab}>{slot}</LabModeProvider>}
      </DirectionProvider>,
    );
  });
  const hosts = () => r.root.findAll(isHost);
  const byId = (id: string) => r.root.find((n) => isHost(n) && n.props.testID === id);
  return { r, hosts, byId, unmount: () => act(() => r.unmount()) };
}

const inert = (nodes: Node[]) => {
  for (const n of nodes) {
    expect([n.props.testID, n.props.accessibilityRole, n.props.role, n.props.accessibilityLabel, n.props.onPress, n.props.focusable === true, n.props.accessible === true]).toEqual([
      n.props.testID, undefined, undefined, undefined, undefined, false, false,
    ]);
  }
};

describe('ReservedSlot: reservedPlace (B1-RA-122)', () => {
  it.each([true, false])('outside the lab (__DEV__ %s): no node at all, whether or not a provider says no', (dev) => {
    const g = global as unknown as { __DEV__: boolean };
    const was = g.__DEV__;
    g.__DEV__ = dev;
    try {
      for (const lab of [undefined, false]) {
        const view = mount({ kind: 'reservedPlace', id: 'p10.consent', tag: TAG, minHeight: BASE.well.consentSlotHeight }, lab);
        expect([dev, lab, view.r.toJSON()]).toEqual([dev, lab, null]);
        view.unmount();
      }
    } finally {
      g.__DEV__ = was;
    }
  });

  it('outside the lab it reads no tokens: it renders nothing even with no DirectionProvider above it (the brief’s bare mount)', () => {
    for (const lab of [undefined, false]) {
      const slot = <ReservedSlot kind="reservedPlace" id="p10.consent" />;
      let r!: ReactTestRenderer.ReactTestRenderer;
      act(() => {
        r = ReactTestRenderer.create(lab === undefined ? slot : <LabModeProvider value={lab}>{slot}</LabModeProvider>);
      });
      expect([lab, r.toJSON()]).toEqual([lab, null]);
      act(() => r.unmount());
    }
  });

  it.each(['dark', 'light'] as const)('%s inside the lab: an inert outline at the caller’s height with the tag, nothing with a role, label, action or focus', (face) => {
    const view = mount({ kind: 'reservedPlace', id: 'p10.consent', tag: TAG, minHeight: BASE.well.consentSlotHeight }, true, face);
    expect(view.hosts().length).toBeGreaterThan(0);
    inert(view.hosts());
    const box = view.byId('reservedSlot.p10.consent');
    expect(flat(box)).toMatchObject({ minHeight: BASE.well.consentSlotHeight, borderStyle: 'dashed', borderWidth: T.button.keyline, borderColor: T.color[face].line.control.hex });
    expect(box.props.pointerEvents).toBe('none');
    expect(box.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(view.byId('reservedSlot.p10.consent.tag').props.children).toBe(TAG);
    view.unmount();
  });

  it('the binding’s own mount (kind and id only) draws something in the lab and nothing outside it', () => {
    const lab = mount({ kind: 'reservedPlace', id: 'p10.consent' }, true);
    expect(lab.hosts().length).toBeGreaterThan(0);
    inert(lab.hosts());
    lab.unmount();
    expect(mount({ kind: 'reservedPlace', id: 'p10.consent' }, undefined).r.toJSON()).toBeNull();
  });

  it('the caller’s inert outlines inside it stay inert: the slot takes them out of touch and of TalkBack', () => {
    const view = mount({ kind: 'reservedPlace', id: 'p10.consent', children: <Text testID="pill">·</Text> }, true);
    const box = view.byId('reservedSlot.p10.consent');
    expect(box.findAll((n) => n.props.testID === 'pill').length).toBeGreaterThan(0);
    expect([box.props.pointerEvents, box.props.accessibilityElementsHidden]).toEqual(['none', true]);
    view.unmount();
  });
});

describe('ReservedSlot: heldCopy', () => {
  it('UI-433: the line count runs from lines at 1.0 to lines2x at 2.0, rounded up, and holds lines2x above 2.0 and lines below 1.0', () => {
    const window = Dimensions.get('window');
    // D352-1: the count is the held strut's lines (the platform lays each one out), never a height from token × font scale.
    const held = (lines: number, lines2x: number, scale: number) => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
      const view = mount({ kind: 'heldCopy', id: 'ai', role: 'legal', script: 'latin', lines, lines2x }, undefined);
      const n = String(view.byId('reservedSlot.ai.strut').props.children).split('\n').length;
      view.unmount();
      jest.restoreAllMocks();
      return n;
    };
    const near = (xs: number[]) => xs.map((x) => Math.round(x * 1e9) / 1e9);
    expect(near([1, 1.5, 2, 2.5].map((s) => held(4, 8, s)))).toEqual([4, 6, 8, 8]);
    expect(near([1, 1.5, 2, 3].map((s) => held(5, 9, s)))).toEqual([5, 7, 9, 9]);
    expect(near([1.1, 1.3, 1.85, 0.85].map((s) => held(4, 8, s)))).toEqual([5, 6, 8, 4]);
    // No float noise: (lines2x − lines)·(s − 1) that is a whole number in decimal never rounds up one more.
    expect(near([held(0, 10, 1.3)])).toEqual([3]);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => mount({ kind: 'heldCopy', id: 'ai', role: 'legal', script: 'latin', lines: 5, lines2x: 4 }, undefined)).toThrow(/lines2x 4 is below lines 5/);
  });

  it('D352-1: never collapses: it holds its line count as that many lines of the role laid out by the platform (a strut of them), in the lab and outside it, never a height from token × font scale', () => {
    const window = Dimensions.get('window');
    for (const [scale, count] of [[1, 4], [1.5, 6], [2, 8]] as const) {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ ...window, fontScale: scale });
      for (const lab of [undefined, true]) {
        const view = mount({ kind: 'heldCopy', id: 'age.notice', role: 'legal', script: 'hebrew', lines: 4, lines2x: 8, tag: TAG }, lab);
        const strut = view.byId('reservedSlot.age.notice.strut');
        expect([scale, lab, flat(view.byId('reservedSlot.age.notice')).minHeight, String(strut.props.children).split('\n').length, flat(strut).lineHeight, flat(strut).opacity]).toEqual([
          scale, lab, undefined, count, BASE.type.ui.legal.hebrew.lineHeight, 0,
        ]);
        inert(view.hosts());
        view.unmount();
      }
      jest.restoreAllMocks();
    }
  });

  it('outside the lab it is empty space: no outline and no tag; inside, the outline and the tag', () => {
    const app = mount({ kind: 'heldCopy', id: 'age.notice', role: 'legal', script: 'latin', lines: 2, lines2x: 4, tag: TAG }, undefined);
    expect(flat(app.byId('reservedSlot.age.notice')).borderWidth).toBeUndefined();
    // the slot and its held strut (D352-1), nothing else
    expect(app.hosts().map((n) => n.props.testID)).toEqual(['reservedSlot.age.notice', 'reservedSlot.age.notice.strut']);
    app.unmount();
    const lab = mount({ kind: 'heldCopy', id: 'age.notice', role: 'legal', script: 'latin', lines: 2, lines2x: 4, tag: TAG }, true, 'light');
    expect(flat(lab.byId('reservedSlot.age.notice'))).toMatchObject({ borderStyle: 'dashed', borderColor: T.color.light.line.control.hex });
    expect(flat(lab.byId('reservedSlot.age.notice.tag'))).toMatchObject({ fontSize: BASE.type.ui.caption.latin.size, color: T.color.light.text.tertiary.hex });
    lab.unmount();
  });

  // A held voice line (P10's step line, P11's tagline, P2's voice line under R): the budget is lines of the voice face,
  // laid out by the platform like every other strut (D352-1).
  it.each([
    ['voice', 'latin', BASE.type.voice.m.latin.lineHeight],
    ['voice', 'hebrew', BASE.type.voice.m.hebrew.lineHeight],
    ['voice.l', 'latin', T.type.voice.l.latin.lineHeight],
  ] as const)('heldCopy with the %s role (%s): a strut of voice lines in the voice face at its line height', (role, script, lineHeight) => {
    const view = mount({ kind: 'heldCopy', id: 'voice.line', role, script, lines: 2, lines2x: 2 }, undefined);
    const strut = view.byId('reservedSlot.voice.line.strut');
    expect(String(strut.props.children).split('\n')).toHaveLength(2);
    expect(flat(strut)).toMatchObject({ lineHeight, opacity: 0 });
    expect(String(flat(strut).fontFamily)).toMatch(/Bellefair/i);
    inert(view.hosts());
    view.unmount();
  });
});
