// What the one canvas is told to draw: the glass layer of a tile draws the blurred backdrop, then the base, then the sheen
// (the prototype's gradient over a colour), in that order (A1).
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { neutralPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { InkCanvas } from '../InkCanvas';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const rect = { id: 't1', x: 20, y: 100, width: 200, height: 80, radius: 20, usage: 'tiles' as const };
const draw = (theme: 'night' | 'day') => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen pebble={null} glass={[rect]} blur />);
  });
  return tree;
};

const name = (n: renderer.ReactTestInstance | string): string => (typeof n === 'string' ? n : String((n.type as { displayName?: string }).displayName ?? n.type));
const glassGroup = (tree: renderer.ReactTestRenderer) => tree.root.findAll((n) => n.type === ('Group' as never) && n.props.clip)[0];

describe('the glass layer of a tile', () => {
  it('night: backdrop blur, then the 26% base, then the sheen over it', () => {
    const group = glassGroup(draw('night'));
    expect(group.children.map(name)).toEqual(['BackdropFilter', 'RoundedRect', 'RoundedRect']);
    const [, base, sheen] = group.children as renderer.ReactTestInstance[];
    const g = PEBBLE.themes.night.glass.fill;
    expect(base.props.color).toBe(rgbaString(g.base));
    expect(sheen.findAll((n) => name(n) === 'LinearGradient')[0].props.colors).toEqual([rgbaString(g.gradient.from), rgbaString(g.gradient.to)]);
  });

  it('day has no base: the backdrop and the sheen only', () => {
    expect(glassGroup(draw('day')).children.map(name)).toEqual(['BackdropFilter', 'RoundedRect']);
  });
});
