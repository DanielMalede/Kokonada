import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { BASE, DIRECTIONS, type Face } from '../../../tokens/tokens.generated.ts';
import { Skeleton, type SkeletonProps } from '../Skeleton.tsx';

// Skeleton (F10 group E; P8 §2 "Loading", P9 §1 the pending identity; R5): a static placeholder shape.
//
//   · A bar (radius.xs) or a disc (a full circle), in color.skeleton.fill, at the size the page's spec gives.
//   · Static: no shimmer, no pulse, no motion at all (R5; skeleton.motion is 'static').
//   · Decorative: hidden from TalkBack and from touch; the page says it is loading in words of its own.

type Node = ReactTestRenderer.ReactTestInstance;
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const isHost = (n: Node) => typeof n.type === 'string';
const T = DIRECTIONS.abyss;

function mount(props: SkeletonProps, face: Face = 'dark') {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <DirectionProvider direction="abyss" face={face}>
        <Skeleton {...props} />
      </DirectionProvider>,
    );
  });
  const id = props.testID ?? 'skeleton';
  return { r, node: () => r.root.find((n) => isHost(n) && n.props.testID === id), unmount: () => act(() => r.unmount()) };
}

describe('Skeleton', () => {
  it('the motion token is static: the shape never animates (R5)', () => {
    expect(BASE.skeleton.motion).toBe('static');
  });

  it.each(['dark', 'light'] as const)('%s: a bar at its size, radius.xs, in skeleton.fill', (face) => {
    const view = mount({ shape: 'bar', width: BASE.spacing['11'], height: BASE.spacing['4'] }, face);
    expect(flat(view.node())).toMatchObject({
      width: BASE.spacing['11'],
      height: BASE.spacing['4'],
      borderRadius: T.radius.xs,
      backgroundColor: T.color[face].skeleton.fill.hex,
    });
    view.unmount();
  });

  it.each(['dark', 'light'] as const)('%s: a disc is a circle of its size, in skeleton.fill', (face) => {
    const view = mount({ shape: 'disc', size: BASE.spacing['9'] }, face);
    expect(flat(view.node())).toMatchObject({
      width: BASE.spacing['9'],
      height: BASE.spacing['9'],
      borderRadius: BASE.spacing['9'] / 2,
      backgroundColor: T.color[face].skeleton.fill.hex,
    });
    view.unmount();
  });

  it('decorative: out of the accessibility tree and never touchable', () => {
    const view = mount({ shape: 'bar', width: 10, height: 10, testID: 'sk' });
    const n = view.node();
    expect([n.props.importantForAccessibility, n.props.accessibilityElementsHidden, n.props.pointerEvents]).toEqual(['no-hide-descendants', true, 'none']);
    view.unmount();
  });

  it('a size that is not a finite, positive number draws nothing rather than a guess', () => {
    for (const bad of [Number.NaN, -1, 0, Number.POSITIVE_INFINITY]) {
      for (const props of [{ shape: 'bar', width: bad, height: 12 }, { shape: 'bar', width: 12, height: bad }, { shape: 'disc', size: bad }] as const) {
        const view = mount(props);
        expect(view.r.toJSON()).toBeNull();
        view.unmount();
      }
    }
  });
});
