import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { PagerDots, type PagerDotsProps } from '../PagerDots.tsx';

// PagerDots (F10 group E; P10 §1 item 6, §3, §5): the step marker of onboarding.
//
//   · A row pager.row (48) tall; one dot per step, pager.dot (6) round, pager.gap (8) apart; the current step a pill
//     pager.activeWidth (16) wide. Ink only: the current step in text.primary, the others in line.control.
//   · One TalkBack node with the caller's label ("Step n of 3", onboarding.pager.a11y), no role, no live region; the dots
//     are hidden. Not a control: it takes no touch (steps change in place, with no swipe pager).
//   · A step change fades the row in over motion.respond, or motion.fadeReduced at the still tier (P10 §3).
//   · It runs with the page: right to left in RTL, since its row mirrors.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: PagerDotsProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  const tree = (p: PagerDotsProps) => (
    <DirectionProvider direction="abyss" face={face}>
      <PagerDots {...p} />
    </DirectionProvider>
  );
  act(() => {
    r = ReactTestRenderer.create(tree(props));
  });
  const id = props.testID ?? 'pagerDots';
  const byId = (sub: string) => r.root.find((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  const all = (sub: string) => r.root.findAll((n) => isHost(n) && n.props.testID === `${id}${sub}`);
  return { r, byId, all, update: (p: PagerDotsProps) => act(() => r.update(tree(p))), unmount: () => act(() => r.unmount()) };
}

afterEach(() => jest.restoreAllMocks());

describe('PagerDots', () => {
  it.each(['dark', 'light'] as const)('%s: one dot per step; the current step a pill in text.primary, the rest round in line.control', (face) => {
    const view = mount({ count: 3, index: 1, label: 'Step 2 of 3', tier: 'full' }, face);
    expect(flat(view.byId('.dot.0'))).toMatchObject({ width: T.pager.dot, height: T.pager.dot, borderRadius: T.pager.dot / 2, backgroundColor: T.color[face].line.control.hex });
    expect(flat(view.byId('.dot.1'))).toMatchObject({ width: T.pager.activeWidth, height: T.pager.dot, borderRadius: T.pager.dot / 2, backgroundColor: T.color[face].text.primary.hex });
    expect(flat(view.byId('.dot.2')).backgroundColor).toBe(T.color[face].line.control.hex);
    expect(view.all('.dot.3')).toEqual([]);
    view.unmount();
  });

  it('a row pager.row tall, the dots pager.gap apart and centred', () => {
    const view = mount({ count: 3, index: 0, label: 'Step 1 of 3', tier: 'full' });
    expect(flat(view.byId(''))).toMatchObject({ minHeight: BASE.pager.row, justifyContent: 'center', alignItems: 'center' });
    expect(flat(view.byId('.row'))).toMatchObject({ flexDirection: 'row', columnGap: T.pager.gap });
    view.unmount();
  });

  it('one TalkBack node with the caller’s label; no role, no live region, no touch; the dots hidden', () => {
    const view = mount({ count: 3, index: 2, label: 'Step 3 of 3', tier: 'full' });
    const root = view.byId('');
    expect([root.props.accessible, root.props.accessibilityLabel, root.props.accessibilityRole, root.props.accessibilityLiveRegion, root.props.pointerEvents]).toEqual([true, 'Step 3 of 3', undefined, undefined, 'none']);
    expect([view.byId('.row').props.accessibilityElementsHidden, view.byId('.row').props.importantForAccessibility]).toEqual([true, 'no-hide-descendants']);
    view.unmount();
  });

  it.each([
    ['full', BASE.motion.respond.duration],
    ['low', BASE.motion.respond.duration],
    ['still', BASE.motion.fadeReduced.duration],
  ] as const)('a step change at the %s tier fades the row in over %d ms; the first frame does not fade', (tier, duration) => {
    const timing = jest.spyOn(Animated, 'timing');
    const view = mount({ count: 3, index: 0, label: 'Step 1 of 3', tier });
    expect(timing).not.toHaveBeenCalled();
    view.update({ count: 3, index: 1, label: 'Step 2 of 3', tier });
    expect(timing.mock.calls.map((c) => [(c[1] as { toValue: number }).toValue, (c[1] as { duration: number }).duration])).toEqual([[1, duration]]);
    view.unmount();
  });

  it('refuses an index outside the steps, rather than drawing no current step', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => mount({ count: 3, index: 3, label: 'x', tier: 'full' })).toThrow(/index 3/);
    spy.mockRestore();
  });
});
