// UI-1149: the word on the board's pebble keeps the screen's own text colour while the pebble is still mostly the clear lens, and takes
// the pebble's ink once it is half in its colour (prototype L700: `cur.mk<0.5?''`), not at the tap itself.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { moodPalette } from '../../../../design/pg/color/mood';
import { INK, WHITE } from '../../../../design/pg/components/paint';
import { pebbleInk } from '../../../../design/pg/components/pebbleInk';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { PaletteScope } from '../../../../design/pg/theme/PGProvider';
import { SessionScreen } from '../SessionScreen';

const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const palette = moodPalette(0.3, -0.4, 1, 'night');
const colours = async (mk: number, state: object) => {
  const h = await harness();
  const r = await h.mount(<PaletteScope palette={palette} mk={mk}><SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider></PaletteScope>);
  await act(() => h.store.setState(state as never));
  const word = r.root.findAll((n: any) => n.props.testID === 'pebble-word' && typeof n.type === 'string')[0];
  return word.findAll((n: any) => n.type === 'Text').map((n: any) => StyleSheet.flatten(n.props.style).color);
};

it.each([['a tap', { taps: [{ x: 0.3, y: -0.4 }] }], ['a body word', { bodyState: 'quiet' }]])('%s: the word and the line under it change ink at half the colour', async (_name, state) => {
  const inked = pebbleInk(palette, false, true);
  const clear = await colours(0, state);
  expect(clear).toHaveLength(2);
  expect(clear).not.toContain(inked);
  expect(await colours(0.49, state)).toEqual(clear);
  expect(await colours(0.5, state)).toEqual([inked, inked]);
});

// UI-1164, prototype L700: `textShadow = ink === '#0E1B25' ? 'none' : ''`.
it('at night a dark word has no shadow under it; a white one keeps the night text\'s', async () => {
  const radii = async (x: number, y: number) => {
    const p = moodPalette(x, y, 1, 'night');
    const h = await harness();
    const r = await h.mount(<PaletteScope palette={p} mk={1}><SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider></PaletteScope>);
    await act(() => h.store.setState({ taps: [{ x, y }] } as never));
    const word = r.root.findAll((n: any) => n.props.testID === 'pebble-word' && typeof n.type === 'string')[0];
    return { ink: pebbleInk(p, false, true), shadows: word.findAll((n: any) => n.type === 'Text').map((n: any) => StyleSheet.flatten(n.props.style).textShadowRadius) };
  };
  const dark = await radii(0.3, -0.4);
  expect(dark).toEqual({ ink: INK, shadows: [0, 0] });
  const white = await radii(-0.6, -0.6);
  expect(white.ink).toBe(WHITE);
  for (const s of white.shadows) expect(s).toBeGreaterThan(0);
});
