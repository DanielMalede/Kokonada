import React from 'react';
import { Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { compositeOver, contrastOn, rgbaString, srgbToHex, type Colour } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette } from '../../color/mood';
import { inkAlphaCap } from '../../ink/inkModel';
import { saturateMatrix } from '../glassModel';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { PGProvider } from '../../theme/PGProvider';
import { flatten, glassLook } from '../../components/glassStyle';
import { GlassPanel, GlassScrollContext, GlassSinkContext, type GlassScrollBus, type GlassSink } from '../GlassPanel';
import { SW } from '../../__tests__/__fixtures__/swatches';

describe('GlassPanel', () => {
  it('blur on, taken by the surface: the canvas draws the fill, so the View itself is transparent with the border', () => {
    const sink: GlassSink = { set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) };
    const { root } = mount(<GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel></GlassSinkContext.Provider>, { blur: true });
    const view = root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(0, 0);
    act(() => byTestId(root, 'g').props.onLayout({ nativeEvent: { layout: { width: 200, height: 80 } } }));
    const s = flat(byTestId(root, 'g').props.style);
    expect(s.backgroundColor).toBe('transparent');
    expect(s.borderColor).toBe(rgbaString(PEBBLE.themes.night.controlBorder));
    expect(s.borderRadius).toBe(PEBBLE.radius.tile);
  });

  it.each(['night', 'day'] as const)('blur off or low power: a real fill, never transparent, %s', (theme) => {
    for (const env of [{ blur: false }, { lowPower: true }]) {
      const { root } = mount(<GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel>, { theme, ...env });
      const s = flat(byTestId(root, 'g').props.style);
      expect(s.backgroundColor).not.toBe('transparent');
      expect(parseRgba(String(s.backgroundColor)).alpha).toBeGreaterThan(0.3);
    }
  });

  it('a day panel carries the white 85% glass border, a night one the white 13%', () => {
    const day = mount(<GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel>, { theme: 'day' });
    expect(flat(byTestId(day.root, 'g').props.style).borderColor).toBe(SW.WHITE_85);
    const night = mount(<GlassPanel usage="tiles" radius={20} testID="g2"><View /></GlassPanel>, { theme: 'night' });
    expect(flat(byTestId(night.root, 'g2').props.style).borderColor).toBe(SW.WHITE_13);
  });

  it.each(['sheets', 'dialogs', 'tabBar'] as const)('%s never use the canvas: they paint the sheet fill (0.94 night, 0.97 day), blur on or off, and register nothing', (usage) => {
    for (const theme of ['night', 'day'] as const) {
      for (const blur of [true, false]) {
        const sink: GlassSink = { set: jest.fn(), remove: jest.fn(), origin: () => ({ x: 0, y: 0 }) };
        let tree!: renderer.ReactTestRenderer;
        act(() => {
          tree = renderer.create(
            <PGProvider theme={theme} direction="rtl" reducedMotion={false} fontScale={1} widthDp={390} blur={blur}>
              <GlassSinkContext.Provider value={sink}><GlassPanel usage={usage} radius={30} testID="g"><View /></GlassPanel></GlassSinkContext.Provider>
            </PGProvider>,
          );
        });
        const host = tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0];
        act(() => host.props.onLayout({ nativeEvent: { layout: { width: 300, height: 100 } } }));
        const bg = parseRgba(String(flat(host.props.style).backgroundColor));
        expect(bg.alpha).toBe(theme === 'night' ? 0.94 : 0.97);
        expect(rgbaString(PEBBLE.themes[theme].glass.fallbackSheetFill)).toBe(String(flat(host.props.style).backgroundColor));
        expect(sink.set).not.toHaveBeenCalled();
        act(() => tree.unmount());
      }
    }
  });

  it('a tile that scrolls re-measures on every scroll signal and on every layout, so its blur follows it', () => {
    const sink: GlassSink = { set: jest.fn(), remove: jest.fn(), origin: () => ({ x: 0, y: 0 }) };
    const listeners = new Set<() => void>();
    const bus: GlassScrollBus = { subscribe: (cb) => { listeners.add(cb); return () => listeners.delete(cb); } };
    let y = 100;
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PGProvider theme="night" direction="rtl" reducedMotion={false} fontScale={1} widthDp={390} blur>
          <GlassSinkContext.Provider value={sink}><GlassScrollContext.Provider value={bus}><GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel></GlassScrollContext.Provider></GlassSinkContext.Provider>
        </PGProvider>,
      );
    });
    const view = tree.root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, yy: number) => void) => cb(0, y);
    const host = tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0];
    act(() => host.props.onLayout({ nativeEvent: { layout: { width: 300, height: 80 } } }));
    expect(sink.set).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ y: 100, width: 300, height: 80 }));
    expect(listeners.size).toBe(1);
    y = 40; // the list scrolled 60dp
    act(() => listeners.forEach((l) => l()));
    expect(sink.set).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ y: 40, width: 300, height: 80 }));
    act(() => tree.unmount());
    expect(listeners.size).toBe(0);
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

function parseRgba(css: string): Colour & { alpha: number } {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(css);
  if (!m) throw new Error(`not an rgba(): ${css}`);
  return { hex: srgbToHex([Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255]), alpha: Number(m[4]) };
}

// The backdrops a glass panel can sit on: the ground, and every colour of every palette the ink can wear at the brightest
// the ink is allowed to be drawn (inkAlphaCap), in every case the one that is worst for the text.
function backdrops(theme: 'night' | 'day'): Colour[] {
  const t = PEBBLE.themes[theme];
  const palettes = [...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)), ...BODY_WORDS.map((w) => bodyPalette(w, theme)), neutralPalette(theme)];
  const cap = inkAlphaCap(theme);
  const out: Colour[] = [t.ground];
  for (const p of palettes) for (const hex of [p.p, p.s, p.a]) out.push({ hex: srgbToHex(compositeOver({ hex, alpha: cap }, t.ground)) });
  return out;
}

/** What the canvas does to a backdrop under blur-mode glass: saturate 1.3 (the blur only averages, it cannot go beyond the extremes). */
function saturated(c: Colour): Colour {
  const m = saturateMatrix(PEBBLE.elevation.glassBlur.saturate);
  const rgb = compositeOver({ hex: c.hex }, { hex: c.hex });
  const out = [0, 1, 2].map((r) => Math.min(1, Math.max(0, m[r * 5] * rgb[0] + m[r * 5 + 1] * rgb[1] + m[r * 5 + 2] * rgb[2])));
  return { hex: srgbToHex([out[0], out[1], out[2]]) };
}

describe('text stays readable on the glass (T-10): text.1, text.2 and text.3 at 4.5:1 over the composited glass', () => {
  it.each(['night', 'day'] as const)('%s, blur on and off, over the ground and over the brightest ink', (theme) => {
    const t = PEBBLE.themes[theme];
    for (const blur of [true, false]) {
      const { root } = mount(<GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel>, { theme, blur });
      const style = flat(byTestId(root, 'g').props.style);
      // What is painted over the backdrop: the View's own fill when it has one, else (blur on) the canvas's, which is the same composite.
      const painted = style.backgroundColor === 'transparent' ? flatten(t.glass.fill) : parseRgba(String(style.backgroundColor));
      for (const back of backdrops(theme)) {
        const under = blur ? saturated(back) : back;
        const opaque: Colour = { hex: srgbToHex(compositeOver(painted, under)) };
        for (const n of ['1', '2', '3'] as const) expect({ theme, blur, n, back: back.hex, ratio: contrastOn(t.text[n], opaque) >= 4.5 }).toEqual({ theme, blur, n, back: back.hex, ratio: true });
      }
    }
  });

  it.each(['night', 'day'] as const)('%s: the sheet fill an overlay paints holds it over the worst ink too', (theme) => {
    const t = PEBBLE.themes[theme];
    for (const back of backdrops(theme)) {
      const opaque: Colour = { hex: srgbToHex(compositeOver(t.glass.fallbackSheetFill, back)) };
      for (const n of ['1', '2', '3'] as const) expect(contrastOn(t.text[n], opaque)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// 5b: a tile keeps its fallback fill until the surface has taken it. The canvas draws the glass only for a tile the registry
// accepted, so a tile that is refused (a background-sized panel), that has no surface, or that has not been measured yet would
// otherwise be a transparent box with text on the raw ink.
describe('a tile is transparent only once the canvas draws it (5b)', () => {
  const layout = (tree: renderer.ReactTestRenderer, w = 300, h = 100) => {
    const host = tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0];
    const view = tree.root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(40, 90);
    act(() => host.props.onLayout({ nativeEvent: { layout: { width: w, height: h } } }));
    return host;
  };
  const make = (sink: GlassSink | null, theme: 'night' | 'day' = 'night') => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <PGProvider theme={theme} direction="rtl" reducedMotion={false} fontScale={1} widthDp={390} blur>
          <GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel></GlassSinkContext.Provider>
        </PGProvider>,
      );
    });
    return tree;
  };
  const bg = (tree: renderer.ReactTestRenderer) => String(flat(tree.root.findAll((n) => n.props?.testID === 'g' && typeof n.type === 'string')[0].props.style).backgroundColor);

  it('before the first measurement it paints the fallback fill, not nothing', () => {
    const tree = make({ set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) });
    expect(bg(tree)).not.toBe('transparent');
    expect(bg(tree)).toBe(String(flat(glassLook({ t: PEBBLE.themes.night, blur: false }, 20)).backgroundColor));
    act(() => tree.unmount());
  });

  it('once the registry accepts it, the canvas draws it and the View lets it through', () => {
    const tree = make({ set: () => true, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) });
    layout(tree);
    expect(bg(tree)).toBe('transparent');
    act(() => tree.unmount());
  });

  it('a tile the registry refuses keeps the fallback fill', () => {
    const set = jest.fn(() => false);
    const tree = make({ set, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) });
    layout(tree, 390, 844);
    expect(set).toHaveBeenCalled();
    expect(bg(tree)).toBe(String(flat(glassLook({ t: PEBBLE.themes.night, blur: false }, 20)).backgroundColor));
    act(() => tree.unmount());
  });

  it('a tile with no surface at all keeps the fallback fill', () => {
    const tree = make(null);
    layout(tree);
    expect(bg(tree)).not.toBe('transparent');
    act(() => tree.unmount());
  });

  it('a tile the registry took and then refuses on a new size goes back to the fallback fill', () => {
    let accept = true;
    const tree = make({ set: () => accept, remove: () => undefined, origin: () => ({ x: 0, y: 0 }) });
    layout(tree);
    expect(bg(tree)).toBe('transparent');
    accept = false;
    layout(tree, 390, 844);
    expect(bg(tree)).not.toBe('transparent');
    act(() => tree.unmount());
  });

  it('day too', () => {
    const tree = make(null, 'day');
    expect(bg(tree)).toBe(String(flat(glassLook({ t: PEBBLE.themes.day, blur: false }, 20)).backgroundColor));
    act(() => tree.unmount());
  });
});
