import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { ConsentChoicePair, type ConsentChoicePairProps } from '../ConsentChoicePair.tsx';

// ConsentChoicePair (F10 group F; P5 §2.2, §2.3; DEC-074 as ruled, QA-138, RA-102, RA-103; items 112, 119, 145):
// Decline and Agree with "no" exactly as easy as "yes".
//
//   · Decline first, then Agree (or Try again in submit_error: the page passes that label in the second slot).
//   · Identical geometry, type and fill: both the secondary look (a button.keyline keyline in its colour, no fill, ui.cta in
//     text.primary), at least cta.height, cta.radius. No primary, nothing preselected, nothing that nudges.
//   · Equal height by construction (RA-103): each button lays out both labels in one clipped row at its own width, the
//     other label invisible and out of the accessibility tree, so both take the taller label's height in the first
//     layout pass, never below cta.height, before any paint.
//   · Orientation follows the column's width only (never a measurement): stacked (Decline above, spacing.3, Agree) below
//     content.maxWidth; side by side (Decline at the start, spacing.3, Agree), each half, at it.
//   · Single-flight (RA-102): the first press latches the pair, and every later press on either is ignored, until the page's
//     own latch has been held and released (submit_error's Try again).
//   · Every word is the caller's: the pair types none (T11).

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

const PROPS = (over: Partial<ConsentChoicePairProps> = {}): ConsentChoicePairProps => ({
  decline: { label: 'DECLINE', onPress: () => undefined },
  agree: { label: 'AGREE-LONGER-LABEL', onPress: () => undefined },
  columnWidth: 312,
  script: 'latin',
  tier: 'full',
  latched: false,
  offer: 0,
  ...over,
});

// RA-14 (the second /ship delta re-audit of #342): offer is required, so a page cannot forget P5's G7 contract.
// @ts-expect-error a pair with no offer counter does not type-check
const NO_OFFER: ConsentChoicePairProps = { decline: { label: 'D', onPress: () => undefined }, agree: { label: 'A', onPress: () => undefined }, columnWidth: 312, script: 'latin', tier: 'full', latched: false };
void NO_OFFER;

function mount(props: ConsentChoicePairProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: ConsentChoicePairProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <ConsentChoicePair {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'consentPair';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const pressable = (which: 'decline' | 'agree') => r.root.find((n) => !isHost(n) && n.props.testID === `${id}.${which}` && n.props.accessibilityRole === 'button');
  const press = (which: 'decline' | 'agree') => act(() => pressable(which).props.onPress());
  return { r, byId, pressable, press, update: (p: ConsentChoicePairProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

const GEOMETRY = ['minHeight', 'borderRadius', 'borderWidth', 'borderColor', 'backgroundColor', 'paddingHorizontal', 'paddingVertical', 'flexGrow', 'flexBasis', 'alignSelf'] as const;
const pick = (s: Record<string, unknown>) => Object.fromEntries(GEOMETRY.map((k) => [k, s[k]]));

describe('ConsentChoicePair', () => {
  // D352-5 (the designer's G8 round 1 on #352; UI-662): cta.radius is 9999, which turns a wrapped half into a balloon at
  // 2.0; the radius is capped at half of cta.height (28), so one line stays a full pill and a taller half a rounded
  // rectangle. Padding is unchanged, and both halves keep identical geometry.
  it.each(['dark', 'light'] as const)('%s: both are the secondary look, keyline in button.keyline, no fill, at least cta.height at a radius of cta.radius capped at cta.height / 2', (face) => {
    const view = mount(PROPS(), face);
    for (const which of ['decline', 'agree'] as const) {
      expect(flat(view.byId(`.${which}`))).toMatchObject({
        minHeight: BASE.cta.height,
        borderRadius: Math.min(BASE.cta.radius, BASE.cta.height / 2),
        borderWidth: T.button.keyline,
        borderColor: T.color[face].button.keyline.hex,
      });
      expect(flat(view.byId(`.${which}`)).backgroundColor).toBeUndefined();
      expect(flat(view.byId(`.${which}.label`))).toMatchObject({ fontSize: BASE.type.ui.cta.latin.size, color: T.color[face].text.primary.hex, textAlign: 'center' });
    }
    // The focus ring follows the shape it rings.
    const rings = view.r.root.findAll((n) => !isHost(n) && typeof n.props.testID === 'string' && /\.(decline|agree)\.focusRing$/.test(n.props.testID) && 'radius' in n.props);
    expect(rings.map((n) => n.props.radius)).toEqual([Math.min(BASE.cta.radius, BASE.cta.height / 2), Math.min(BASE.cta.radius, BASE.cta.height / 2)]);
    view.unmount();
  });

  it.each([312, 560, 900])('identical geometry at a %d column: no primary, no nudge', (columnWidth) => {
    const view = mount(PROPS({ columnWidth }));
    expect(pick(flat(view.byId('.decline')))).toEqual(pick(flat(view.byId('.agree'))));
    expect(flat(view.byId('.decline.label'))).toEqual(flat(view.byId('.agree.label')));
    view.unmount();
  });

  it('nothing is preselected: neither carries a selected, checked or default state', () => {
    const view = mount(PROPS());
    for (const which of ['decline', 'agree'] as const) {
      const p = view.pressable(which);
      expect([p.props.accessibilityRole, p.props.accessibilityState]).toEqual(['button', undefined]);
      expect(p.props.hasTVPreferredFocus).toBeUndefined();
    }
    view.unmount();
  });

  it('the labels and hints are the caller’s; Decline comes first in the tree and in TalkBack’s order', () => {
    const view = mount(PROPS({ decline: { label: 'D', onPress: () => undefined, hint: 'DH' }, agree: { label: 'A', onPress: () => undefined, hint: 'AH' } }));
    const buttons = view.r.root.findAll((n) => !isHost(n) && n.props.accessibilityRole === 'button' && /\.(decline|agree)$/.test(String(n.props.testID)));
    // One entry per button: the Pressable's wrapper and its body carry the same props.
    const once = buttons.filter((b, i) => buttons.findIndex((o) => o.props.testID === b.props.testID) === i);
    expect(once.map((b) => [b.props.accessibilityLabel, b.props.accessibilityHint])).toEqual([['D', 'DH'], ['A', 'AH']]);
    view.unmount();
  });

  it('equal height by construction: each button lays out both labels in one clipped row, the other invisible and hidden from TalkBack', () => {
    const view = mount(PROPS());
    for (const [which, own, other] of [['decline', 'DECLINE', 'AGREE-LONGER-LABEL'], ['agree', 'AGREE-LONGER-LABEL', 'DECLINE']] as const) {
      expect(flat(view.byId(`.${which}.twins`))).toMatchObject({ flexDirection: 'row', overflow: 'hidden', alignItems: 'stretch' });
      const shown = view.byId(`.${which}.label`);
      const twin = view.byId(`.${which}.twin`);
      expect([shown.props.children, twin.props.children]).toEqual([own, other]);
      for (const cell of [view.byId(`.${which}.label.cell`), view.byId(`.${which}.twin.cell`)]) expect(flat(cell)).toMatchObject({ width: '100%', flexShrink: 0 });
      expect(flat(view.byId(`.${which}.twin.cell`)).opacity).toBe(0);
      expect([view.byId(`.${which}.twin.cell`).props.importantForAccessibility, view.byId(`.${which}.twin.cell`).props.accessibilityElementsHidden]).toEqual(['no-hide-descendants', true]);
      expect(flat(twin)).toEqual(flat(shown));
    }
    view.unmount();
  });

  it.each([
    [312, 'column'],
    [BASE.content.maxWidth - 1, 'column'],
    [BASE.content.maxWidth, 'row'],
    [900, 'row'],
  ] as const)('a %d column lays the pair out as a %s, with spacing.3 between', (columnWidth, direction) => {
    const view = mount(PROPS({ columnWidth }));
    expect(flat(view.byId(''))).toMatchObject({ flexDirection: direction, gap: BASE.spacing['3'] });
    if (direction === 'row') for (const which of ['decline', 'agree'] as const) expect(flat(view.byId(`.${which}`))).toMatchObject({ flexGrow: 1, flexBasis: 0 });
    view.unmount();
  });

  it('a column width that is not a number stacks: never side by side on a guess', () => {
    const view = mount(PROPS({ columnWidth: Number.NaN }));
    expect(flat(view.byId('')).flexDirection).toBe('column');
    view.unmount();
  });

  it('single-flight: the first press latches the pair; a second press on either is ignored', () => {
    const decline = jest.fn();
    const agree = jest.fn();
    const view = mount(PROPS({ decline: { label: 'D', onPress: decline }, agree: { label: 'A', onPress: agree } }));
    view.press('agree');
    view.press('agree');
    view.press('decline');
    expect([agree.mock.calls.length, decline.mock.calls.length]).toEqual([1, 0]);
    view.unmount();
  });

  it('the page’s latch: no press runs while it holds, and TalkBack hears busy', () => {
    const agree = jest.fn();
    const view = mount(PROPS({ latched: true, agree: { label: 'A', onPress: agree } }));
    view.press('agree');
    expect(agree).not.toHaveBeenCalled();
    expect(view.pressable('agree').props.accessibilityState).toEqual({ busy: true });
    view.unmount();
  });

  it('after the page’s latch is held and released (submit_error), one press runs again, and only one', () => {
    const decline = jest.fn();
    const agree = jest.fn();
    const props = (latched: boolean) => PROPS({ latched, decline: { label: 'D', onPress: decline }, agree: { label: 'TRY', onPress: agree } });
    const view = mount(props(false));
    view.press('agree');
    view.update(props(true));
    view.update(props(false));
    view.press('agree');
    view.press('decline');
    expect([agree.mock.calls.length, decline.mock.calls.length]).toEqual([2, 0]);
    view.unmount();
  });

  it('a re-render without the latch moving does not release the pair', () => {
    const agree = jest.fn();
    const view = mount(PROPS({ agree: { label: 'A', onPress: agree } }));
    view.press('agree');
    view.update(PROPS({ agree: { label: 'A', onPress: agree } }));
    view.press('agree');
    expect(agree).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
