import React from 'react';
import { Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { rgbaString } from '../../color/colour';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { PGProvider } from '../../theme/PGProvider';
import { flatten } from '../../components/glassStyle';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../GlassPanel';

describe('GlassPanel', () => {
  it('blur on: the canvas draws the fill, so the View itself is transparent with the border', () => {
    const { root } = mount(<GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel>, { blur: true });
    const s = flat(byTestId(root, 'g').props.style);
    expect(s.backgroundColor).toBe('transparent');
    expect(s.borderColor).toBe(rgbaString(PEBBLE.themes.night.controlBorder));
    expect(s.borderRadius).toBe(PEBBLE.radius.tile);
  });

  it.each(['night', 'day'] as const)('blur off or low power: the fallback fill, %s', (theme) => {
    for (const env of [{ blur: false }, { lowPower: true }]) {
      const { root } = mount(<GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel>, { theme, ...env });
      const s = flat(byTestId(root, 'g').props.style);
      expect(s.backgroundColor).toBe(rgbaString(flatten(PEBBLE.themes[theme].glass.fallbackFill)));
      expect(s.backgroundColor).not.toBe('transparent');
    }
  });

  it('refuses a use glass is not meant for', () => {
    expect(() => mount(<GlassPanel usage={'background' as never} radius={1}><View /></GlassPanel>)).toThrow(/glass/i);
  });

  it('registers its measured rectangle with the surface, and removes it on unmount', () => {
    const sink: GlassSink = { set: jest.fn(), remove: jest.fn(), origin: () => ({ x: 10, y: 20 }) };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PGProvider theme="night" direction="rtl" reducedMotion={false} fontScale={1} widthDp={390} blur>
          <GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel></GlassSinkContext.Provider>
        </PGProvider>,
      );
    });
    // React Native's jest View is a class whose measureInWindow never calls back: give the instance a real one.
    const view = tree.root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(40, 90);
    const host = tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0];
    act(() => host.props.onLayout({ nativeEvent: { layout: { width: 300, height: 100 } } }));
    expect(sink.set).toHaveBeenCalledWith(expect.any(String), { x: 30, y: 70, width: 300, height: 100, radius: 20, usage: 'tiles' });
    act(() => tree.unmount());
    expect(sink.remove).toHaveBeenCalled();
  });

  it('with blur off it registers nothing: there is no backdrop to draw', () => {
    const sink: GlassSink = { set: jest.fn(), remove: jest.fn(), origin: () => ({ x: 0, y: 0 }) };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PGProvider theme="night" direction="rtl" reducedMotion={false} fontScale={1} widthDp={390} blur={false}>
          <GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel></GlassSinkContext.Provider>
        </PGProvider>,
      );
    });
    const host = tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0];
    act(() => host.props.onLayout({ nativeEvent: { layout: { width: 300, height: 100 } } }));
    expect(sink.set).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
