// What a change of mood costs React (UI-955): the canvas makes the change itself on the UI thread, so the screen over it renders
// a few times and not on every step, and the canvas only when the field's speed moves. And the "living background" switch reaches the canvas (UI-958).
import React from 'react';
import { View } from 'react-native';
import { act } from 'react-test-renderer';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { moodPalette, neutralPalette, type Palette } from '../../color/mood';
import { InkCanvas, sameCanvas, type InkCanvasProps } from '../../ink/InkCanvas';
import type { Ticker } from '../../ink/useInkClock';
import { usePG } from '../../theme/PGProvider';
import { ScreenSurface, type SurfaceMood } from '../ScreenSurface';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
const mockReady = { status: 'ready', effect: { tag: 'effect' } };
jest.mock('../../ink/inkEffect', () => ({ ...jest.requireActual('../../ink/inkEffect'), inkEffect: () => mockReady }));

function clock() {
  let now = 0;
  const timers = new Map<number, { fn: () => void; ms: number; next: number }>();
  let id = 0;
  const ticker: Ticker = {
    setInterval(fn, ms) { id += 1; timers.set(id, { fn, ms, next: now + ms }); return id; },
    clearInterval(h) { timers.delete(h as number); },
    now: () => now,
  };
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers.values()].filter((t) => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      now = due.next;
      due.next += due.ms;
      act(() => due.fn());
    }
    now = end;
  };
  return { ticker, advance, count: () => timers.size };
}

const FROM: SurfaceMood = { point: { valence: -0.9, arousal: -0.9 }, recency: 1 };
const TO: SurfaceMood = { point: { valence: 0.9, arousal: 0.9 }, recency: 1 };

describe('one change of mood, from corner to corner', () => {
  const run = () => {
    const c = clock();
    const seen: Palette[] = [];
    const Probe = React.memo(() => { seen.push(usePG().palette); return <View />; });
    const probe = <Probe />;
    const m = mount(<ScreenSurface screen="session" mood={FROM} ticker={c.ticker}>{probe}</ScreenSurface>);
    rerender(m, <ScreenSurface screen="session" mood={TO} ticker={c.ticker}>{probe}</ScreenSurface>);
    const before = seen.length;
    return { c, seen, renders: () => seen.length - before };
  };

  it('a reader of usePG renders at most 40 times until the colour rests, and never more than 10 times in a second', () => {
    const { c, seen, renders } = run();
    let last = 0;
    for (let s = 0; s < 12; s++) {
      c.advance(1000);
      expect(renders() - last).toBeLessThanOrEqual(10);
      last = renders();
    }
    expect(renders()).toBeGreaterThan(5); // it does move there, it does not jump
    expect(renders()).toBeLessThanOrEqual(40);
    expect(seen[seen.length - 1]).toEqual(moodPalette(0.9, 0.9, 1, 'night'));
    expect(c.count()).toBe(0);
  });

  it('the field\'s speed is told to the canvas in steps, and is exact at rest', () => {
    const c = clock();
    const m = mount(<ScreenSurface screen="session" mood={FROM} ticker={c.ticker}><View /></ScreenSurface>);
    rerender(m, <ScreenSurface screen="session" mood={TO} ticker={c.ticker}><View /></ScreenSurface>);
    const speeds = new Set<number>();
    for (let i = 0; i < 120; i++) { speeds.add(m.root.findByType(InkCanvas).props.field!.speed); c.advance(100); }
    expect(speeds.size).toBeGreaterThan(3);
    expect(speeds.size).toBeLessThanOrEqual(20); // 1.8 of arousal in tenths, and the two ends
    expect(m.root.findByType(InkCanvas).props.field!.speed).toBeCloseTo(0.8 + 0.5 * 0.95, 9);
  });

  it('a surface that renders for another reason in the middle neither loses its way nor starts again', () => {
    const c = clock();
    const el = (mood: SurfaceMood, testID: string) => <ScreenSurface screen="session" mood={mood} ticker={c.ticker} testID={testID}><View /></ScreenSurface>;
    const m = mount(el(FROM, 'a'));
    rerender(m, el(TO, 'a'));
    c.advance(1000);
    for (let i = 0; i < 20; i++) { rerender(m, el(TO, `b${i}`)); c.advance(100); }
    c.advance(7000);
    expect(m.root.findByType(InkCanvas).props.palette).toEqual(moodPalette(0.9, 0.9, 1, 'night'));
    expect(c.count()).toBe(0);
  });
});

describe('the canvas is drawn again only for what it draws', () => {
  const place = { cx: 195, cy: 400, r: 124, opacity: 1 };
  const mood = { v: 0.4, a: 0.2, rec: 1, body: null, bodySource: false, colour: true };
  const effect = {} as never;
  const base: InkCanvasProps = { scene: { place, mood }, width: 390, height: 844, theme: 'night', palette: neutralPalette('night'), field: { effect, speed: 1, opacity: 0.5 }, entry: false, mk: 0, breathing: true, tMs: 0, frozen: false, pebble: place, glass: [], blur: true };
  it('a palette, mk, pebble or field strength on its way changes nothing while the scene moves them itself', () => {
    expect(sameCanvas(base, { ...base, scene: { place: { ...place }, mood: { ...mood } }, palette: moodPalette(0.4, 0.2, 1, 'night'), mk: 0.6, pebble: { ...place, r: 90 }, field: { effect, speed: 1, opacity: 0.9 } })).toBe(true);
  });
  it.each<[string, Partial<InkCanvasProps>]>([
    ['the place', { scene: { place: { ...place, r: 90 }, mood } }],
    ['the mood', { scene: { place, mood: { ...mood, colour: false } } }],
    ['the speed', { field: { effect, speed: 0, opacity: 0.5 } }],
    ['the theme', { theme: 'day' }],
    ['the glass', { glass: [{ id: 'a' } as never] }],
    ['the switch', { fieldOn: false }],
    ['the loss of the shader', { field: null }],
    ['the loss of the scene', { scene: undefined }],
  ])('%s does', (_, over) => { expect(sameCanvas(base, { ...base, ...over })).toBe(false); });
  it('without the shader the blobs are drawn from the palette, so a palette does too', () => {
    const blobs = { ...base, field: null };
    expect(sameCanvas(blobs, { ...blobs, palette: moodPalette(0.4, 0.2, 1, 'night') })).toBe(false);
    expect(sameCanvas(blobs, { ...blobs })).toBe(true);
  });
});

it('the "living background" switch reaches the canvas, which is what makes the field fainter', () => {
  const on = (liveField?: boolean) => mount(<ScreenSurface screen="session" liveField={liveField}><View /></ScreenSurface>).root.findByType(InkCanvas).props.fieldOn;
  expect([on(), on(true), on(false)]).toEqual([true, true, false]);
});
