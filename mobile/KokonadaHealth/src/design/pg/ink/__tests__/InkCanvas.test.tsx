// What the one canvas is told to draw: the ink, the quiet bands, the pebble, and one blurred backdrop behind all the glass.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { neutralPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { ceilingEdge } from '../../glass/ceiling';
import { InkCanvas } from '../InkCanvas';
import { InkField } from '../InkField';
import { GenesisRing, TapBeads, TapBlooms } from '../LiveLayers';
import { LivePebble } from '../LivePebble';
import { useInkBeads } from '../inkSignals';
import { qaAt, quietAlpha } from '../inkModel';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const mockCeiling = jest.fn((): object | null => null);
jest.mock('../../glass/ceiling', () => ({ ...jest.requireActual('../../glass/ceiling'), ceilingEffect: () => mockCeiling() }));

const rect = { id: 't1', x: 20, y: 100, width: 200, height: 80, radius: 20, usage: 'tiles' as const };
const draw = (theme: 'night' | 'day') => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen pebble={null} glass={[rect]} blur field={null} entry={false} mk={1} breathing />);
  });
  return tree;
};

const name = (n: renderer.ReactTestInstance | string): string => (typeof n === 'string' ? n : String((n.type as { displayName?: string }).displayName ?? n.type));
const glassGroup = (tree: renderer.ReactTestRenderer) => tree.root.findAll((n) => n.type === ('Group' as never) && n.props.clip && n.children.some((c) => name(c) === 'BackdropFilter'))[0]; // the lens clips too

describe('the glass layer', () => {
  it.each(['night', 'day'] as const)('%s: only the blurred backdrop; the fill, the sheen and the border are the tile\'s own View\'s (prototype:40)', (theme) => {
    const group = glassGroup(draw(theme));
    expect(group.children.map(name)).toEqual(['BackdropFilter']);
    const filter = (group.children[0] as renderer.ReactTestInstance).props.filter;
    expect(filter.props.blur).toBe(18);
    expect(filter.props.children).toBeUndefined(); // Skia drops a colour filter inside a Blur: the saturation is the shader's, below
  });

  it('is one blur for all the tiles, clipped to every one of them', () => {
    let tree!: renderer.ReactTestRenderer;
    const many = Array.from({ length: 12 }, (_, i) => ({ ...rect, id: `t${i}`, y: 100 + i * 50, height: 40 }));
    act(() => {
      tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen pebble={null} glass={many} blur field={null} entry={false} mk={1} breathing />);
    });
    expect(tree.root.findAll((n) => n.type === ('BackdropFilter' as never))).toHaveLength(1);
    expect(glassGroup(tree).props.clip.value.rrects.map((r: { rect: { y: number } }) => r.rect.y)).toEqual(many.map((m) => m.y));
  });

  it.each([['night', 0], ['day', 1]] as const)('%s: the saturation and the light ceiling run last, over the blur; with blur off it runs alone', (theme, day) => {
    const shader = { name: 'ceiling' };
    mockCeiling.mockReturnValue(shader);
    try {
      const filterOf = (blur: boolean) => {
        let tree!: renderer.ReactTestRenderer;
        act(() => { tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen pebble={null} glass={[rect]} blur={blur} field={null} entry={false} mk={1} breathing />); });
        return (glassGroup(tree).children[0] as renderer.ReactTestInstance).props.filter;
      };
      const on = filterOf(true);
      expect(on.props).toMatchObject({ source: shader, uniforms: { edge: ceilingEdge(theme, 'blur'), day, vivid: 1.3 } });
      expect(on.props.children.props.blur).toBe(18);
      const off = filterOf(false);
      expect(off.props).toMatchObject({ source: shader, uniforms: { edge: ceilingEdge(theme, 'fallback'), day, vivid: 1 } });
      expect(off.props.children).toBeNull();
    } finally { mockCeiling.mockReturnValue(null); }
  });

  it('draws nothing with no tiles, and nothing with blur off where the ceiling cannot be drawn either', () => {
    for (const over of [{ glass: [], blur: true }, { glass: [rect], blur: false }]) {
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen pebble={null} field={null} entry={false} mk={1} breathing {...over} />);
      });
      expect(tree.root.findAll((n) => n.type === ('BackdropFilter' as never))).toHaveLength(0);
    }
  });
});

describe('the ink layer', () => {
  const fieldProps = { effect: { makeShader: () => 'S' } as never, speed: 1.05, opacity: 0.77 };
  const drawWith = (over: Partial<React.ComponentProps<typeof InkCanvas>> = {}, theme: 'night' | 'day' = 'night') => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen={false} pebble={null} glass={[]} blur field={fieldProps} entry={false} mk={1} breathing {...over} />);
    });
    return tree;
  };
  const all = (node: renderer.ReactTestRenderer | renderer.ReactTestInstance, type: string) => ('root' in node ? node.root : node).findAll((n) => n.type === (type as never));

  it('draws the shader field when there is one, and no blobs', () => {
    const tree = drawWith();
    // The field, and the same frame of it again inside the lens (prototype:305), both at the layer's opacity.
    const images = all(tree, 'Image');
    expect(images).toHaveLength(2);
    expect(images[1].props.image).toBe(images[0].props.image);
    for (const image of images) expect((image.props.opacity as { value: number }).value).toBe(0.77);
    expect(all(tree, 'Circle').filter((c) => all(c, 'Blur').length > 0)).toHaveLength(0);
  });

  it('the living background turned off: the field stands still, and nothing else changes (prototype:398)', () => {
    const speed = (over = {}) => drawWith(over).root.findByType(InkField).props.speed;
    expect(speed()).toBeGreaterThan(0);
    expect(speed({ fieldOn: false })).toBe(0);
  });

  it('falls back to the three blobs when the shader could not be compiled', () => {
    const tree = drawWith({ field: null });
    expect(all(tree, 'Image')).toHaveLength(0);
    expect(all(tree, 'Circle').filter((c) => all(c, 'Blur').length > 0)).toHaveLength(3);
  });

  // The alpha a band's gradient draws at y: its stops are the ground at an alpha each, laid out at positions between start and end.
  const drawnAlpha = (props: renderer.ReactTestInstance['props'], y: number): number => {
    const grad = props as { start: { y: number }; end: { y: number }; colors: string[]; positions?: number[] };
    const alphas = grad.colors.map((c) => Number(c.split(',')[3].replace(')', '')));
    const pos = grad.positions ?? alphas.map((_, i) => i / (alphas.length - 1));
    const k = Math.min(1, Math.max(0, (y - grad.start.y) / (grad.end.y - grad.start.y)));
    for (let i = 1; i < pos.length; i++) if (k <= pos[i]) return alphas[i - 1] + ((alphas[i] - alphas[i - 1]) * (k - pos[i - 1])) / (pos[i] - pos[i - 1] || 1);
    return alphas[alphas.length - 1];
  };

  it('draws the bands as the quiet profile: the full strength across the text boxes, fading to nothing over the next 105 dp', () => {
    const night = PEBBLE.themes.night;
    const bands = all(drawWith(), 'RoundedRect').filter((r) => r.props.r === 0);
    expect(bands).toHaveLength(4); // the two bands, and the same two behind the lens
    expect(bands[2].props).toMatchObject({ y: bands[0].props.y, height: bands[0].props.height });
    const qa = quietAlpha('night');
    const top = all(bands[0], 'LinearGradient')[0].props;
    const bottom = all(bands[1], 'LinearGradient')[0].props;
    const groundRgb = rgbaString({ hex: night.ground.hex }, 0).replace(/0\)$/, '');
    for (const c of [...top.colors, ...bottom.colors] as string[]) expect(c.startsWith(groundRgb)).toBe(true);
    expect(top.start.y).toBe(0);
    expect(top.end.y).toBe(305);
    expect(bottom.start.y).toBe(515);
    expect(bottom.end.y).toBe(844);
    // Every y the canvas draws a band at is what the contrast oracle (qaAt) says it is.
    for (let y = 0; y <= top.end.y; y += 4) expect(drawnAlpha(top, y)).toBeCloseTo(qaAt(y, 844, qa), 6);
    for (let y = bottom.start.y; y <= 844; y += 4) expect(drawnAlpha(bottom, y)).toBeCloseTo(qaAt(y, 844, qa), 6);
    for (const y of [40, 120, 200, 640, 720, 800]) expect(drawnAlpha(y < 400 ? top : bottom, y)).toBeCloseTo(qa, 6);
  });

  it('an entry screen is dimmed only as far as its neutral ink needs, never more than a mood screen', () => {
    const bands = all(drawWith({ entry: true }), 'RoundedRect').filter((r) => r.props.r === 0);
    for (const band of bands) {
      const colors = all(band, 'LinearGradient')[0].props.colors as string[];
      const alphas = colors.map((c) => Number(c.split(',')[3].replace(')', '')));
      expect(Math.max(...alphas)).toBeLessThanOrEqual(quietAlpha('night'));
      expect(Math.max(...alphas)).toBeCloseTo(quietAlpha('night', 'entry'), 5);
    }
  });

  it('a vignette darkens the corners at night and there is none by day', () => {
    const vignette = (tree: renderer.ReactTestRenderer) => all(tree, 'Fill').filter((f) => all(f, 'RadialGradient').length > 0);
    expect(vignette(drawWith())).toHaveLength(1);
    expect(vignette(drawWith({}, 'day'))).toHaveLength(0);
  });

  it('draws the pebble through the Pebble component: its halo and its body', () => {
    const tree = drawWith({ pebble: { cx: 195, cy: 400, r: 124, opacity: 1 } });
    expect(all(tree, 'TwoPointConicalGradient')).toHaveLength(1);
    expect(scaleOf(tree, 'TwoPointConicalGradient')).toBeCloseTo(1.24, 9); // drawn at 100 dp, shown at 124
  });

  it('draws the clear lens of a pebble that wears no colour, with no filter over the backdrop: the lens shows the field again, turned over 1.35 times larger (prototype:305)', () => {
    const tree = drawWith({ pebble: { cx: 195, cy: 300, r: 104, opacity: 1 }, mk: 0 });
    expect(all(tree, 'BackdropFilter')).toHaveLength(0);
    expect(scaleOf(tree, 'TwoPointConicalGradient')).toBe(0); // the coloured body is not drawn
    const turned = all(tree, 'Group').map((g) => (g.props.transform as { value?: Array<Record<string, number>> })?.value).find((m) => m?.length === 3 && 'scale' in m[0]);
    expect(turned).toEqual([{ scale: -1.35 / 1.04 }, { translateX: -195 }, { translateY: -300 }]);
  });

  it('the vignette is round the middle of the prototype\'s frame, (195, 400) of 390 by 844 (prototype vign :301)', () => {
    const fill = all(drawWith(), 'Fill').find((f) => all(f, 'RadialGradient').length > 0) as renderer.ReactTestInstance;
    expect(all(fill, 'RadialGradient')[0].props).toMatchObject({ c: { x: 195, y: 400 }, r: 700, positions: [360 / 700, 1] });
  });

  it('draws the taps a screen gives it on the pebble, and takes them away with the screen', () => {
    const tree = drawWith({ pebble: { cx: 195, cy: 400, r: 124, opacity: 1 } });
    const Board = () => { useInkBeads([{ x: 0.5, y: -0.5 }, { x: 0, y: 1 }]); return null; };
    let board!: renderer.ReactTestRenderer;
    act(() => { board = renderer.create(<Board />); });
    const at = () => all(tree, 'Group').map((g) => g.props.transform).filter((m) => Array.isArray(m) && m.length === 2 && 'translateX' in m[0] && 'translateY' in m[1]);
    expect(at()).toEqual([[{ translateX: 59 }, { translateY: 59 }], [{ translateX: 0 }, { translateY: -118 }]]);
    act(() => board.unmount());
    expect(at()).toHaveLength(0);
  });
});

/** The scale of the group round the first element of `type` that a shared transform moves. */
function scaleOf(tree: renderer.ReactTestRenderer, type: string): number {
  let node: renderer.ReactTestInstance | null = tree.root.findAll((n) => n.type === (type as never))[0];
  while (node) {
    const m = (node.props.transform as { value?: Array<Record<string, number>> } | undefined)?.value;
    if (m) return m[m.length - 1].scale;
    node = node.parent;
  }
  throw new Error(`no moving group round ${type}`);
}

// MB-481: on the owner's phone (Adreno 730) a backdrop filter that reads the window surface itself, near its edge, draws
// the screen tiled with bands of noise; reading an offscreen layer it draws what is behind it. So the whole scene is drawn
// into one offscreen layer, and every backdrop filter (the one the glass tiles share) reads that layer; the clear lens needs none, it draws the field again.
describe('MB-481 every backdrop filter reads an offscreen layer, never the window surface', () => {
  const offscreen = (tree: renderer.ReactTestRenderer) => {
    const canvas = tree.root.findAll((n) => n.type === ('Canvas' as never))[0];
    const kids = canvas.children as renderer.ReactTestInstance[];
    return { kids, layer: kids[0] };
  };
  const lensAndTiles = () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen={false} pebble={{ cx: 195, cy: 400, r: 124, opacity: 1 }} glass={[rect, { ...rect, id: 't2', y: 800, height: 80 }]} blur field={null} entry={false} mk={0} breathing />);
    });
    return tree;
  };

  it('the canvas holds one group, and that group is a layer', () => {
    const { kids, layer } = offscreen(lensAndTiles());
    expect(kids).toHaveLength(1);
    expect(name(layer)).toBe('Group');
    expect(layer.props.layer).toBeTruthy();
  });

  it('every backdrop filter is drawn inside that layer: the one the two tiles share (one tile over the bottom edge); the lens has none (prototype:305 is drawn, not filtered)', () => {
    const tree = lensAndTiles();
    const { layer } = offscreen(tree);
    const everywhere = tree.root.findAll((n) => n.type === ('BackdropFilter' as never));
    expect(everywhere).toHaveLength(1);
    expect(layer.findAll((n) => n.type === ('BackdropFilter' as never))).toHaveLength(1);
  });

  it('the moving draws are in it too: the blooms, the genesis ring, the pebble with its lens, the dots of the taps', () => {
    const Taps = () => { useInkBeads([{ x: 0.2, y: -0.3 }]); return null; };
    let screen!: renderer.ReactTestRenderer;
    act(() => { screen = renderer.create(<Taps />); });
    const { layer } = offscreen(lensAndTiles());
    for (const draw of [TapBlooms, GenesisRing, LivePebble, TapBeads]) expect(layer.findAllByType(draw as never).length).toBeGreaterThan(0);
    act(() => screen.unmount());
  });
});
