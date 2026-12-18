// What the canvas is told to draw for the pebble: the halo, the shaded ellipse body and its rim line when it wears colour;
// the clear lens (blurred backdrop, edge shade, rim, highlight, glint) when it does not; the two crossfaded by the colour weight.
// The 6 s breath runs from Skia's clock on the UI thread, and not at all under reduced motion.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { bodyPalette, neutralPalette, type Theme } from '../../color/mood';
import { Pebble } from '../Pebble';
import { ELLIPSE, pebbleLook } from '../pebbleModel';

const mockUseClock = jest.fn(() => ({ value: 0 }));
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../__tests__/__fixtures__/skiaMock').skiaMock(), useClock: () => mockUseClock() }));

const palette = bodyPalette('quiet', 'night');
const draw = (over: Partial<React.ComponentProps<typeof Pebble>> = {}) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Pebble cx={195} cy={400} r={124} theme="night" palette={palette} mk={1} breathing blur {...over} />);
  });
  return tree;
};
const all = (tree: renderer.ReactTestRenderer, type: string) => tree.root.findAll((n) => n.type === (type as never));

beforeEach(() => mockUseClock.mockClear());

describe('the coloured pebble', () => {
  it('is a halo, an ellipse body shaded from a lit focus, and a 1px rim', () => {
    const tree = draw();
    const look = pebbleLook('night', palette);
    const halo = all(tree, 'Circle').find((c) => c.props.blendMode === 'plus');
    expect(halo?.props.r).toBe(2 * 124);
    const grad = all(tree, 'RadialGradient').find((g) => g.props.colors?.[0] === look.halo.colors[0]);
    expect(grad?.props.r).toBeCloseTo(1.8 * 124, 8);
    expect(grad?.props.positions).toEqual([look.halo.innerRatio, 1]);

    const ovals = all(tree, 'Oval');
    const body = ovals.find((o) => o.props.style !== 'stroke');
    expect(body?.props.x).toBe(-124);
    expect(body?.props.y).toBeCloseTo(-124 * ELLIPSE.ratio, 8);
    expect(body?.props.width).toBe(248);
    expect(body?.props.height).toBeCloseTo(248 * ELLIPSE.ratio, 8);
    const cone = all(tree, 'TwoPointConicalGradient')[0];
    expect(cone.props.colors).toEqual(look.body.stops.map((s) => s.color));
    expect(cone.props.positions).toEqual(look.body.stops.map((s) => s.at));
    expect(cone.props.startR).toBeCloseTo(12.4, 8);
    expect(cone.props.endR).toBe(124);
    const rim = ovals.find((o) => o.props.style === 'stroke');
    expect(rim?.props).toMatchObject({ strokeWidth: 1, color: look.rim.color });
  });

  it('day: the halo lies over the ground instead of adding to it', () => {
    const tree = draw({ theme: 'day' as Theme, palette: bodyPalette('quiet', 'day') });
    expect(all(tree, 'Circle').some((c) => c.props.blendMode === 'srcOver')).toBe(true);
  });

  it('draws no lens when the colour weight is 1', () => {
    const tree = draw({ mk: 1 });
    expect(all(tree, 'BackdropFilter')).toHaveLength(0);
  });
});

describe('the clear lens', () => {
  it('with no colour weight: the blurred backdrop inside the circle, an edge shade, a rim, a highlight and a glint; no body', () => {
    const tree = draw({ mk: 0, palette: neutralPalette('night') });
    expect(all(tree, 'BackdropFilter')).toHaveLength(1);
    expect(all(tree, 'Oval').filter((o) => o.props.style !== 'stroke')).toHaveLength(0);
    expect(all(tree, 'TwoPointConicalGradient')).toHaveLength(0);
    expect(all(tree, 'Path')).toHaveLength(1); // the glint
    const lensGroups = all(tree, 'Group').filter((g) => g.props.clip);
    expect(lensGroups).toHaveLength(1);
  });

  it('keeps its rim and highlight in battery saver and only gives up the backdrop blur', () => {
    const tree = draw({ mk: 0, blur: false });
    expect(all(tree, 'BackdropFilter')).toHaveLength(0);
    expect(all(tree, 'Path')).toHaveLength(1);
  });

  it('crossfades with the coloured pebble: the lens at 1 minus the weight, the body at the weight', () => {
    const tree = draw({ mk: 0.3 });
    const opacities = all(tree, 'Group').map((g) => g.props.opacity).filter((o) => o !== undefined);
    expect(opacities).toEqual(expect.arrayContaining([0.3, 0.7]));
  });
});

describe('the breath', () => {
  it('runs from the Skia clock, scaling the pebble about its centre', () => {
    const tree = draw();
    expect(mockUseClock).toHaveBeenCalled();
    const breathing = all(tree, 'Group').find((g) => g.props.transform && typeof g.props.transform === 'object' && 'value' in (g.props.transform as object));
    expect(breathing).toBeDefined();
    expect((breathing?.props.transform as { value: Array<Record<string, number>> }).value).toEqual([{ translateX: 195 }, { translateY: 400 }, { scale: 1 }]);
  });

  it('is off under reduced motion: no clock is read and the pebble sits at scale 1', () => {
    const tree = draw({ breathing: false });
    expect(mockUseClock).not.toHaveBeenCalled();
    expect(all(tree, 'Group').some((g) => Array.isArray(g.props.transform) && g.props.transform[0]?.translateX === 195)).toBe(true);
  });
});
