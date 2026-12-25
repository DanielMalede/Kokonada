// The playing screen's bar moves as the prototype's does (L882: its width follows the song every frame) and wears the colours the screen wears
// now (L700: `data-accbg`, from the live palette the avatar and the pebble follow). It glides on the UI thread between two readings of the
// clock; with reduced motion it steps once a second; it stands while the song is paused or the app is away.
import React from 'react';
import { AppState, StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { moodPalette, type Palette } from '../../../../design/pg/color/mood';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { ProgressBar } from '../PlayingParts';

// A stand-in that keeps time: a shared value lives across renders, and one that was given a timing is, when read, where that timing has
// brought it by now (Date, which the test moves). `mockBar.width()` runs the bar's own style as the UI thread does on a frame.
const mockBar: { updater: null | (() => { width: string }); timings: number } = { updater: null, timings: 0 };
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const { View, ScrollView } = require('react-native');
  const makeShared = (first: unknown) => {
    let read = () => first;
    return {
      get value() { return read(); },
      set value(next: any) {
        if (!next?.timing) { read = () => next; return; }
        const from = read() as number;
        const began = Date.now();
        const { to, duration, easing } = next.timing;
        read = () => from + (to - from) * easing(Math.min(1, (Date.now() - began) / duration));
      },
    };
  };
  return {
    View, ScrollView,
    runOnJS: (fn: unknown) => fn,
    useSharedValue: (first: unknown) => {
      const ref = useRef(null);
      if (ref.current === null) ref.current = makeShared(first);
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
    useAnimatedStyle: (fn: () => { width: string }) => { mockBar.updater = fn; return fn(); },
    withTiming: (to: number, { duration, easing }: { duration: number; easing: (t: number) => number }) => { mockBar.timings += 1; return { timing: { to, duration, easing } }; },
    cancelAnimation: () => undefined,
    // Only the straight curve is linear; any other would show as a bar that speeds up and slows down inside each second.
    Easing: { bezier: (a: number, b: number, c: number, d: number) => (t: number) => (a === b && c === d ? t : t * t) },
  };
});

const width = () => (mockBar.updater as () => { width: string })().width;
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string')[0];
const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

/** Half way through a song of 100 seconds: a second is one percent of the bar. */
const SONG = { positionMs: 50_000, durationMs: 100_000 };
async function bar(env: { reducedMotion?: boolean; palette?: Palette } = {}) {
  const h = await harness({ granted: true });
  h.player.clock = SONG;
  await h.toPlaying();
  const r = await h.mount(<PGProvider theme="night" direction="rtl" reducedMotion={env.reducedMotion ?? false} palette={env.palette}><ProgressBar /></PGProvider>);
  return { h, r };
}

it('says to a screen reader where the song is, in words (A11Y-13)', async () => {
  const { r } = await bar();
  expect(host(r.root, 'progress').props).toMatchObject({ accessible: true, accessibilityValue: { max: 100, text: expect.stringMatching(/^0:5\d מתוך 1:40$/) } });
});

describe('the playing progress bar', () => {
  let away: (state: string) => void;
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, fn: (state: string) => void) => {
      listeners.push(fn);
      return { remove: () => { listeners.splice(listeners.indexOf(fn), 1); } };
    }) as never);
    away = (state) => { [...listeners].forEach((l) => l(state)); };
    mockBar.updater = null;
    mockBar.timings = 0;
  });
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('glides evenly between two readings of the clock instead of jumping once a second', async () => {
    await bar();
    const seen = [width()];
    for (let i = 0; i < 10; i += 1) { await pass(200); seen.push(width()); }
    expect(seen).toEqual(['50.0%', '50.2%', '50.4%', '50.6%', '50.8%', '51.0%', '51.2%', '51.4%', '51.6%', '51.8%', '52.0%']);
  });

  it('is told where to go once a second; the frames between are the UI thread\'s own', async () => {
    await bar();
    const before = mockBar.timings;
    await pass(3_000);
    expect(mockBar.timings - before).toBe(3);
  });

  it('with reduced motion it steps once a second and nothing is animated', async () => {
    await bar({ reducedMotion: true });
    await pass(900);
    expect(width()).toBe('50.0%');
    await pass(100);
    expect(width()).toBe('51.0%');
    expect(mockBar.timings).toBe(0);
  });

  it('a new position (a seek, another song) is shown at once, with no glide across the bar', async () => {
    const { h } = await bar();
    await pass(500);
    await act(() => { h.store.setState({ playClock: { positionMs: 10_000, durationMs: 100_000, at: Date.now() } }); });
    expect(width()).toBe('10.0%');
    await pass(500);
    expect(width()).toBe('10.5%');
  });

  it('paused it stands where the song stopped', async () => {
    const { h } = await bar();
    await pass(500);
    await act(() => h.s().pause());
    const at = width();
    await pass(5_000);
    expect(width()).toBe(at);
  });

  it('stands still while the app is away, and is where the song is when the person comes back', async () => {
    const { r } = await bar();
    await pass(2_000);
    await act(async () => { away('background'); });
    const words = texts(r.root);
    const given = mockBar.timings;
    await pass(5_000);
    expect(width()).toBe('52.0%');
    expect(texts(r.root)).toBe(words);
    expect(mockBar.timings).toBe(given);
    await act(async () => { away('active'); });
    expect(width()).toBe('57.0%');
    expect(texts(r.root)).toContain('0:57');
    await pass(500);
    expect(width()).toBe('57.5%');
  });

  it('wears the palette the screen wears now, not the nearest mood\'s (L700)', async () => {
    const live = moodPalette(0.35, 0.2, 0.6, 'night');
    const { r } = await bar({ palette: live });
    const fill = StyleSheet.flatten(host(r.root, 'progress-fill').props.style) as any;
    expect(fill.backgroundColor).toBe(live.a);
    expect(fill.experimental_backgroundImage[0].colorStops).toEqual([{ color: live.p }, { color: live.a }]);
  });
});
