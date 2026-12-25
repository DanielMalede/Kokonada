// The two bodies of the pebble as the canvas is told to draw them: the halo, the shaded ellipse and its rim; the clear lens with
// what shows through it. How they look in pixels is liveScene.skia.test.tsx.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { BodyShape, LensShape } from '../PebbleShapes';
import { ELLIPSE, lensLook } from '../pebbleModel';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const R = 124;
const draw = (element: React.ReactElement) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(element); });
  return (type: string) => tree.root.findAll((n) => n.type === (type as never));
};

describe('the coloured body', () => {
  const all = draw(<BodyShape r={R} halo={{ colors: ['h0', 'h1'], blend: 'plus' }} body={{ colors: ['b0', 'b1', 'b2'], at: [0, 0.5, 1] }} rim={{ color: 'rim', width: 1 }} />);

  it('has a halo from 0.6 to 1.8 radii, in the blend it is given', () => {
    expect(all('Circle')[0].props).toMatchObject({ r: 2 * R, blendMode: 'plus' });
    const halo = all('RadialGradient')[0].props;
    expect(halo.r).toBeCloseTo(1.8 * R, 8);
    expect(halo).toMatchObject({ colors: ['h0', 'h1'], positions: [0.6 / 1.8, 1] });
  });

  it('is an ellipse with a rim line of the same shape', () => {
    const [body, rim] = all('Oval');
    for (const oval of [body, rim]) {
      expect(oval.props).toMatchObject({ x: -R, width: 2 * R });
      expect(oval.props.y).toBeCloseTo(-R * ELLIPSE.ratio, 8);
      expect(oval.props.height).toBeCloseTo(2 * R * ELLIPSE.ratio, 8);
    }
    expect(rim.props).toMatchObject({ style: 'stroke', strokeWidth: 1, color: 'rim' });
  });

  it('is lit from up and to the left: a focus a tenth of a radius wide at (-0.3, -0.35), whatever the ellipse is turned', () => {
    const cone = all('TwoPointConicalGradient')[0].props;
    expect(cone).toMatchObject({ colors: ['b0', 'b1', 'b2'], positions: [0, 0.5, 1], endR: R });
    expect(cone.startR).toBeCloseTo(0.1 * R, 8);
    const [c, s] = [Math.cos(ELLIPSE.rotation), Math.sin(ELLIPSE.rotation)];
    expect(cone.start.x * c - cone.start.y * s).toBeCloseTo(-0.3 * R, 8);
    expect(cone.start.x * s + cone.start.y * c).toBeCloseTo(-0.35 * R, 8);
  });
});

it('the clear lens clips what shows through it to its circle, and wears a rim and a glint of the widths it is given', () => {
  const Behind = () => null;
  const all = draw(<LensShape r={R} theme="night" rim={1} glint={2} through={<Behind />} />);
  const clipped = all('Group').filter((g) => g.props.clip);
  expect(clipped).toHaveLength(1);
  expect(clipped[0].props.clip).toEqual({ rect: { x: -R, y: -R, width: 2 * R, height: 2 * R }, rx: R, ry: R });
  expect(clipped[0].findAllByType(Behind)).toHaveLength(1);
  expect(all('Circle').find((c) => c.props.style === 'stroke')?.props).toMatchObject({ r: R, strokeWidth: 1, color: lensLook('night').rim.color });
  expect(all('Path').map((p) => p.props)).toEqual([expect.objectContaining({ style: 'stroke', strokeWidth: 2, strokeCap: 'round', color: lensLook('night').glint.color })]);
  expect(all('Oval')).toHaveLength(0);
});
