import React from 'react';
import { Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { compositeOver, contrastOn, rgbaString, srgbToHex, type Colour } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette } from '../../color/mood';
import { inkAlphaCap } from '../../ink/inkModel';
import { saturateMatrix } from '../glassModel';
import { PEBBLE } from '../../tokens/pebble.generated';
import { byTestId, flat, mount } from '../../__tests__/__fixtures__/render';
import { PGProvider } from '../../theme/PGProvider';
import { glassLook } from '../../components/glassStyle';
import { BORDER_DP } from '../../components/metrics';
import { GlassPanel, GlassScrollContext, GlassSinkContext, type GlassScrollBus, type GlassSink } from '../GlassPanel';
import { placedAt, surfaceWith } from './__fixtures__/fabric';
const mockCapture = jest.fn();
const mockMakeFrost = jest.fn();
const mockCeiling = jest.fn((): object | null => null);
jest.mock('../ceiling', () => ({ ...jest.requireActual('../ceiling'), ceilingEffect: () => mockCeiling() }));
jest.mock('@shopify/react-native-skia', () => ({ ...require('../../__tests__/__fixtures__/skiaMock').skiaMock(), makeImageFromView: (ref: unknown) => mockCapture(ref) }));
jest.mock('../frost', () => ({ ...jest.requireActual('../frost'), makeFrost: (...args: unknown[]) => mockMakeFrost(...args) }));
import { SW } from '../../__tests__/__fixtures__/swatches';

describe('GlassPanel', () => {
  it.each(['night', 'day'] as const)('paints the same glass before it is measured, after the surface took it, and when it refuses it: nothing jumps, %s', (theme) => {
    for (const taken of [true, false]) {
      const sink: GlassSink = { set: jest.fn(() => taken), remove: () => undefined, origin: () => ({ x: 0, y: 0 }) };
      const { root } = mount(<GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel></GlassSinkContext.Provider>, { blur: true, theme });
      const before = flat(byTestId(root, 'g').props.style);
      expect(before).toMatchObject(glassLook({ t: PEBBLE.themes[theme], blur: true, palette: neutralPalette(theme) }, PEBBLE.radius.tile) as object);
      const view = root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
      view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(0, 0);
      act(() => byTestId(root, 'g').props.onLayout({ nativeEvent: { layout: { width: 200, height: 80 } } }));
      expect(sink.set).toHaveBeenCalled();
      expect(flat(byTestId(root, 'g').props.style)).toEqual(before);
    }
  });

  it.each(['night', 'day'] as const)('blur off: a real fill, never transparent, %s', (theme) => {
    for (const env of [{ blur: false }, { blur: false, lowPower: true }]) {
      const { root } = mount(<GlassPanel usage="tiles" radius={PEBBLE.radius.tile} testID="g"><Text>x</Text></GlassPanel>, { theme, ...env });
      const s = flat(byTestId(root, 'g').props.style);
      // By day the fallback is the sheen alone, white 86% to 70% with no base colour under it (prototype:102).
      for (const end of sheenOf(s)) expect(1 - (1 - baseOf(s).alpha) * (1 - end.alpha)).toBeGreaterThan(0.3);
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

  it('with blur off and no ceiling shader it registers nothing: there is nothing to draw behind it', () => {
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

describe('where the canvas holds the light down (ceiling.ts), the panel paints no scrim', () => {
  beforeEach(() => { mockCeiling.mockReturnValue({}); });
  afterEach(() => { mockCeiling.mockReturnValue(null); });
  const ownFill = rgbaString(PEBBLE.themes.night.glass.fill.base);
  const panel = (sink: GlassSink | null, env = {}) => {
    const m = mount(<GlassSinkContext.Provider value={sink}><GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel></GlassSinkContext.Provider>, { theme: 'night', blur: true, ...env });
    const view = m.root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(0, 0);
    const lay = () => act(() => byTestId(m.root, 'g').props.onLayout({ nativeEvent: { layout: { width: 200, height: 80 } } }));
    return { lay, fill: () => flat(byTestId(m.root, 'g').props.style).backgroundColor };
  };
  const sinkThat = (taken: boolean): GlassSink => ({ set: jest.fn(() => taken), remove: jest.fn(), origin: () => ({ x: 0, y: 0 }) });
  it('from the first frame and after it is measured: nothing jumps', () => {
    const p = panel(sinkThat(true));
    expect(p.fill()).toBe(ownFill);
    p.lay();
    expect(p.fill()).toBe(ownFill);
  });
  it('with blur off it registers too, for the ceiling alone', () => {
    const sink = sinkThat(true);
    const p = panel(sink, { blur: false });
    p.lay();
    expect(sink.set).toHaveBeenCalled();
    expect(p.fill()).toBe(rgbaString(PEBBLE.themes.night.glass.fallbackFill.base));
  });
  it('a panel the surface refuses, and one with no surface, paint the flat scrim: no text is left without either', () => {
    const p = panel(sinkThat(false));
    p.lay();
    expect(parseRgba(String(p.fill())).alpha).toBeGreaterThan(PEBBLE.themes.night.glass.fill.base.alpha);
    expect(parseRgba(String(panel(null).fill())).alpha).toBeGreaterThan(PEBBLE.themes.night.glass.fill.base.alpha);
  });
});

function parseRgba(css: string): Colour & { alpha: number } {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(css);
  if (!m) throw new Error(`not an rgba(): ${css}`);
  return { hex: srgbToHex([Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255]), alpha: Number(m[4]) };
}

type Style = Record<string, unknown>;
const baseOf = (s: Style) => (s.backgroundColor === 'transparent' ? { hex: SW.WHITE, alpha: 0 } : parseRgba(String(s.backgroundColor)));
const sheenOf = (s: Style) => (s.experimental_backgroundImage as { colorStops: { color: string }[] }[])[0].colorStops.map((c) => parseRgba(c.color));

// The backdrops a glass panel can sit on: the ground, and every colour of the palette on screen at the brightest the ink is
// allowed to be drawn (inkAlphaCap). A panel sizes its scrim for that palette, so each palette is mounted with its own panel.
const palettesOf = (theme: 'night' | 'day'): Palette[] => [...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)), ...BODY_WORDS.map((w) => bodyPalette(w, theme)), neutralPalette(theme)];
function backdrops(theme: 'night' | 'day', palettes: Palette[] = palettesOf(theme)): Colour[] {
  const t = PEBBLE.themes[theme];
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
    for (const palette of palettesOf(theme)) for (const blur of [true, false]) {
      const { root } = mount(<GlassPanel usage="tiles" radius={20} testID="g"><View /></GlassPanel>, { theme, blur, palette });
      const style = flat(byTestId(root, 'g').props.style);
      // What the View paints over the backdrop: its base, then its sheen, each end of which is checked.
      const base = baseOf(style);
      const sheen = sheenOf(style);
      for (const back of backdrops(theme, [palette])) {
        const under = blur ? saturated(back) : back;
        for (const end of sheen) {
          const opaque: Colour = { hex: srgbToHex(compositeOver(end, { hex: srgbToHex(compositeOver(base, under)) })) };
          for (const n of ['1', '2', '3'] as const) expect({ theme, blur, n, back: back.hex, ratio: contrastOn(t.text[n], opaque) >= 4.5 }).toEqual({ theme, blur, n, back: back.hex, ratio: true });
        }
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

// A panel over other views (a sheet, a dialog, a toast) blurs a picture of them. The capture is React Native's own seam; here it
// is a stand-in, and what is drawn from it is checked in frost.skia.test.ts.
describe('an overlay frosts the screen behind it', () => {
  const { dialog, sheetTop } = PEBBLE.radius;
  const square = 0;
  const shot = { id: 'shot', dispose: jest.fn() };
  const frosted = { uri: 'data:image/png;base64,AAAA', width: 390, height: 844, cols: 1, rows: 1, pixels: new Uint8Array([0, 0, 0, 255]) };
  beforeEach(() => {
    shot.dispose.mockClear();
    mockCapture.mockReset().mockResolvedValue(shot);
    mockMakeFrost.mockReset().mockReturnValue(frosted);
  });
  const open = async (props: Partial<React.ComponentProps<typeof GlassPanel>> = {}, env = {}, sinkOver: Partial<GlassSink> = {}) => {
    const { Surface, sink, root } = surfaceWith({ set: jest.fn(() => true), remove: jest.fn(), ...sinkOver });
    const m = mount(<Surface><GlassPanel usage="dialogs" radius={dialog} testID="g" {...props}><GlassPanel usage="secondaryCta" radius={25} testID="inner"><View /></GlassPanel></GlassPanel></Surface>, { blur: true, ...env });
    const view = m.root.findAll((n) => n.props?.testID === 'g' && n.instance && typeof n.instance.measureLayout === 'function')[0];
    placedAt(view.instance, [22, 200, 346, 300], (rel) => expect(rel === root.current).toBe(true));
    await act(async () => { byTestId(m.root, 'g').props.onLayout({ nativeEvent: { layout: { width: 346, height: 300 } } }); });
    return { ...m, sink };
  };
  const frostOf = (root: renderer.ReactTestInstance) => root.findAll((n) => n.props?.testID === 'glass.frost' && typeof n.type === 'string');

  it('holds the picture where the screen is, whatever the layout direction, under the glass fill', async () => {
    const { root } = await open();
    expect(frostOf(root)).toHaveLength(1);
    // 22 from each side and 1 of border, so a mirrored layout gives the same place
    expect(flat(byTestId(root, 'glass.frost.picture').props.style)).toMatchObject({ left: -23, right: -23, top: -201, bottom: -(844 - 500 + 1) });
    expect(flat(byTestId(root, 'glass.frost.fill').props.style)).toMatchObject({ borderRadius: dialog - BORDER_DP, backgroundColor: rgbaString(PEBBLE.themes.night.glass.fill.base) });
  });
  it('shows the picture made in memory and refuses any other address: this Image can never load from the network or a file', async () => {
    const { root } = await open();
    expect(byTestId(root, 'glass.frost.picture').props.source).toEqual({ uri: frosted.uri });
    for (const uri of ['https://example.test/a.png', 'http://example.test/a.png', '//example.test/a.png', 'file:///a.png', 'content://a/1', 'data:text/html,a']) {
      mockMakeFrost.mockReturnValueOnce({ ...frosted, uri });
      expect(frostOf((await open()).root)).toHaveLength(0);
    }
  });
  it('is out of sight until its picture is ready, over a solid fill that is there from the start', async () => {
    const { root } = await open();
    expect(flat(frostOf(root)[0].props.style).opacity).toBe(0);
    expect(flat(byTestId(root, 'g').props.style).backgroundColor).toBe(rgbaString(PEBBLE.themes.night.glass.fallbackSheetFill));
    act(() => byTestId(root, 'glass.frost.picture').props.onLoad());
  });
  it('pictures the screen under the scrim, and a toast (not dimmed) without it', async () => {
    await open();
    expect(mockMakeFrost.mock.calls[0][2]).toMatchObject({ scrim: PEBBLE.themes.night.scrim });
    await open({ dimmed: false });
    expect(mockMakeFrost.mock.calls[1][2]).toMatchObject({ scrim: null });
  });
  it('lets go of the full-size capture once, whether or not a picture came of it (UI-957)', async () => {
    await open();
    expect(shot.dispose).toHaveBeenCalledTimes(1);
    mockMakeFrost.mockReturnValueOnce(null);
    await open();
    expect(shot.dispose).toHaveBeenCalledTimes(2);
  });
  it('its corners are the inside of the border: a fill as round as the panel itself left a dark hairline along it (F-15)', async () => {
    const { root } = await open();
    const panel = flat(byTestId(root, 'g').props.style);
    expect(flat(byTestId(root, 'glass.frost.fill').props.style).borderRadius).toBe(Number(panel.borderRadius) - Number(panel.borderWidth));
  });
  it('keeps the corners its style squares', async () => {
    const { root } = await open({ usage: 'sheets', radius: sheetTop, style: { borderBottomLeftRadius: square, borderBottomRightRadius: square } });
    expect(flat(byTestId(root, 'glass.frost.fill').props.style)).toMatchObject({ borderRadius: sheetTop - BORDER_DP, borderBottomLeftRadius: square, borderBottomRightRadius: square });
  });
  it('keeps the solid fill when the capture fails, with blur off, and with no surface to picture', async () => {
    mockCapture.mockRejectedValueOnce(new Error('no view'));
    expect(frostOf((await open()).root)).toHaveLength(0);
    mockMakeFrost.mockReturnValueOnce(null);
    expect(frostOf((await open()).root)).toHaveLength(0);
    mockCapture.mockClear();
    expect(frostOf((await open({}, { blur: false })).root)).toHaveLength(0);
    expect(mockCapture).not.toHaveBeenCalled();
  });
  it('the tab bar is solid, unless it says only the ink is behind it: then the canvas blurs it like a tile', async () => {
    const solid = await open({ usage: 'tabBar' });
    expect(mockCapture).not.toHaveBeenCalled();
    expect(solid.sink.set).not.toHaveBeenCalled();
    const clear = await open({ usage: 'tabBar', over: 'ink' });
    expect(clear.sink.set).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ x: 22, y: 200, width: 346, height: 300, usage: 'tiles' }));
    expect(flat(byTestId(clear.root, 'g').props.style)).toMatchObject(glassLook({ t: PEBBLE.themes.night, blur: true, palette: neutralPalette('night') }, 28) as object);
  });
  it('glass inside an overlay asks the ink canvas for nothing', async () => {
    const { root, sink } = await open();
    act(() => byTestId(root, 'inner').props.onLayout({ nativeEvent: { layout: { width: 100, height: 50 } } }));
    expect(sink.set).not.toHaveBeenCalled();
  });
});
