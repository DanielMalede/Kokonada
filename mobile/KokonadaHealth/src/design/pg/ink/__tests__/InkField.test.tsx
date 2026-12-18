// What the field is told to draw: the image of the shader's frame, upscaled with a linear filter, added at night and laid
// over by day, at the layer's opacity; the shader gets the packed uniforms of the palette and the pebble's ring.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { neutralPalette } from '../../color/mood';
import { InkField } from '../InkField';
import { INK_CELLS, inkUniforms } from '../inkShader';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

function fakeSkia() {
  const made: Array<{ uniforms: number[]; size: [number, number] }> = [];
  let size: [number, number] = [0, 0];
  const skia = {
    RuntimeEffect: { Make: () => null },
    Surface: { MakeOffscreen: (w: number, h: number) => { size = [w, h]; return { getCanvas: () => ({ drawPaint: () => undefined }), flush: () => undefined, makeImageSnapshot: () => 'IMAGE' }; } },
    Paint: () => ({ setDither: () => undefined, setShader: () => undefined, setBlendMode: () => undefined }),
  };
  const effect = { makeShader: (uniforms: number[]) => { made.push({ uniforms, size }); return 'SHADER'; } };
  return { skia, effect, made };
}

const draw = (over: Partial<React.ComponentProps<typeof InkField>> = {}) => {
  const f = fakeSkia();
  const palette = neutralPalette('night');
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<InkField effect={f.effect as never} skia={f.skia as never} width={390} height={844} theme="night" palette={palette} pebble={{ cx: 195, cy: 400, r: 124 }} opacity={0.8} speed={1.05} {...over} />);
  });
  return { ...f, tree, palette, image: tree.root.findAll((n) => n.type === ('Image' as never))[0] };
};

describe('the ink field element', () => {
  it('draws the shader frame over the whole canvas, bilinear, at the layer opacity', () => {
    const { image } = draw();
    expect(image.props).toMatchObject({ x: 0, y: 0, width: 390, height: 844, fit: 'fill', opacity: 0.8, sampling: { filter: 1, mipmap: 0 } });
    expect(image.props.image).toEqual({ value: 'IMAGE' });
  });

  it('adds to the ground at night and lies over it by day', () => {
    expect(draw().image.props.blendMode).toBe('plus');
    expect(draw({ theme: 'day', palette: neutralPalette('day') }).image.props.blendMode).toBe('srcOver');
  });

  it('renders the 82 by 178 grid, and hands the shader the packed palette and the clear ring', () => {
    const { made, palette } = draw();
    expect(made).toHaveLength(1);
    expect(made[0].size).toEqual([INK_CELLS.width, INK_CELLS.height]);
    expect(made[0].uniforms).toEqual(inkUniforms({ width: 390, height: 844, cx: 195, cy: 400, r: 124, tt: 0, dark: true, palette }));
  });

  it('with no pebble the ring is out of the frame', () => {
    const { made } = draw({ pebble: null });
    expect(made[0].uniforms[4]).toBe(-40);
  });
});
