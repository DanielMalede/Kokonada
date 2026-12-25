// The AI notice's plate is glass (.aib, prototype :108; look review, finding 10): the ink behind it is blurred and held down with the
// tiles', in the one pass they share, and the plate keeps its own flat fill and hairline whether or not there is a blur.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { rgbaString } from '../../color/colour';
import { neutralPalette } from '../../color/mood';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../../glass/GlassPanel';
import type { GlassRect } from '../../glass/glassModel';
import { InkCanvas } from '../../ink/InkCanvas';
import { PEBBLE } from '../../tokens/pebble.generated';
import { DisclosurePlate } from '../Bars';

jest.mock('../../glass/ceiling', () => ({ ...jest.requireActual('../../glass/ceiling'), ceilingEffect: () => ({ name: 'ceiling' }) }));
jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());

const SENTENCE = 'שירות AI מציע את השירים לפי מה שסימנת.';
function plate(theme: 'night' | 'day', blur = true) {
  const set = jest.fn((_id: string, _rect: GlassRect) => true);
  const sink: GlassSink = { set, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) };
  const { root } = mount(<GlassSinkContext.Provider value={sink}><DisclosurePlate testID="notice">{SENTENCE}</DisclosurePlate></GlassSinkContext.Provider>, { theme, blur });
  const view = root.findByType(GlassPanel).findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function' && n.props.onLayout)[0];
  view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(22, 86);
  act(() => view.props.onLayout({ nativeEvent: { layout: { width: 346, height: 44 } } }));
  return { root, set, look: flat(byTestId(root, 'notice.plate').props.style) };
}

describe('the AI notice', () => {
  it.each(['night', 'day'] as const)('%s: tells the canvas where it is, and wears its own fill, not the glass sheen', (theme) => {
    const n = PEBBLE.themes[theme].disclosureNotice;
    for (const blur of [true, false]) {
      const { set, look } = plate(theme, blur);
      expect(set).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ x: 22, y: 86, width: 346, height: 44, radius: 14, usage: 'tiles' }));
      expect(look).toMatchObject({ backgroundColor: rgbaString(n.fill), borderColor: rgbaString(n.border), experimental_backgroundImage: [], boxShadow: [] });
      expect([look.borderWidth, look.borderRadius, look.paddingVertical, look.paddingHorizontal]).toEqual([1, 14, 4, 14]); // .aib :108
    }
  });

  it('the tiles share one blur, seven pieces of glass or eight; the plate asks for its own 14 (.aib :108), one more over the plate alone', () => {
    const pass = (count: number) => {
      const glass = Array.from({ length: count }, (_, i) => ({ id: `t${i}`, x: 22, y: 40 + i * 60, width: 200, height: 44, radius: 14, usage: 'tiles' as const }));
      let tree!: renderer.ReactTestRenderer;
      act(() => { tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen pebble={null} glass={glass} blur field={null} entry={false} mk={1} breathing />); });
      const filters = tree.root.findAll((n) => n.type === ('BackdropFilter' as never)).length;
      act(() => tree.unmount());
      return filters;
    };
    expect([pass(7), pass(8)]).toEqual([1, 1]);
    expect(plate('night').set).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ blurDp: 14 }));
  });
});
