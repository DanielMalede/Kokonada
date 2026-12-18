// What the one canvas is told to draw: the glass layer of a tile draws the blurred backdrop, then the base, then the sheen
// (the prototype's gradient over a colour), in that order (A1).
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { neutralPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { glassSpec } from '../../glass/glassModel';
import { InkCanvas } from '../InkCanvas';
import { qaAt, quietAlpha } from '../inkModel';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const rect = { id: 't1', x: 20, y: 100, width: 200, height: 80, radius: 20, usage: 'tiles' as const };
const draw = (theme: 'night' | 'day') => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen pebble={null} glass={[rect]} blur field={null} entry={false} mk={1} breathing />);
  });
  return tree;
};

const name = (n: renderer.ReactTestInstance | string): string => (typeof n === 'string' ? n : String((n.type as { displayName?: string }).displayName ?? n.type));
const glassGroup = (tree: renderer.ReactTestRenderer) => tree.root.findAll((n) => n.type === ('Group' as never) && n.props.clip)[0];

describe('the glass layer of a tile', () => {
  it('night: backdrop blur, the ground scrim, then the 26% base, then the sheen over it', () => {
    const group = glassGroup(draw('night'));
    expect(group.children.map(name)).toEqual(['BackdropFilter', 'RoundedRect', 'RoundedRect', 'RoundedRect']);
    const [, scrim, base, sheen] = group.children as renderer.ReactTestInstance[];
    expect(scrim.props.color).toBe(rgbaString(glassSpec({ t: PEBBLE.themes.night, blur: true }, 'tiles').scrim));
    const g = PEBBLE.themes.night.glass.fill;
    expect(base.props.color).toBe(rgbaString(g.base));
    expect(sheen.findAll((n) => name(n) === 'LinearGradient')[0].props.colors).toEqual([rgbaString(g.gradient.from), rgbaString(g.gradient.to)]);
  });

  it('day has no base: the backdrop, the ground scrim and the sheen', () => {
    expect(glassGroup(draw('day')).children.map(name)).toEqual(['BackdropFilter', 'RoundedRect', 'RoundedRect']);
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
    expect(all(tree, 'Image')).toHaveLength(1);
    expect(all(tree, 'Image')[0].props.opacity).toBe(0.77);
    expect(all(tree, 'Circle').filter((c) => c.props.blendMode === undefined)).toHaveLength(0);
  });

  it('falls back to the three blobs when the shader could not be compiled', () => {
    const tree = drawWith({ field: null });
    expect(all(tree, 'Image')).toHaveLength(0);
    expect(all(tree, 'Circle')).toHaveLength(3);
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

  it('draws the bands as the quiet profile: the full strength across the text boxes, ramping to nothing by 30% and by 66%', () => {
    const night = PEBBLE.themes.night;
    const bands = all(drawWith(), 'RoundedRect').filter((r) => r.props.r === 0);
    expect(bands).toHaveLength(2);
    const qa = quietAlpha('night');
    const top = all(bands[0], 'LinearGradient')[0].props;
    const bottom = all(bands[1], 'LinearGradient')[0].props;
    const groundRgb = rgbaString({ hex: night.ground.hex }, 0).replace(/0\)$/, '');
    for (const c of [...top.colors, ...bottom.colors] as string[]) expect(c.startsWith(groundRgb)).toBe(true);
    expect(top.start.y).toBe(0);
    expect(top.end.y).toBeCloseTo(844 * 0.3, 8);
    expect(bottom.start.y).toBeCloseTo(844 * 0.66, 8);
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
  });

  it('draws the clear lens of a pebble that wears no colour', () => {
    const tree = drawWith({ pebble: { cx: 195, cy: 400, r: 124, opacity: 1 }, mk: 0 });
    expect(all(tree, 'TwoPointConicalGradient')).toHaveLength(0);
    expect(all(tree, 'BackdropFilter')).toHaveLength(1);
  });
});
