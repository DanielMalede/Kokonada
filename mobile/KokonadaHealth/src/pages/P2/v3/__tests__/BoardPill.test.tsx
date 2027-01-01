// C-6 and C-12 (resilience review of the screens): the status pill is a component of its own. A heart-rate change redraws the
// pill and not the board; and a live reading that stops arriving stops being called live 30 s after its sample, with nothing else
// changing in the store.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SessionScreen } from '../SessionScreen';
import { nextLookMs } from '../BoardPill';

const mockCounts = { plate: 0 };
jest.mock('../../../../app/ui/Pebble', () => {
  const actual = jest.requireActual('../../../../app/ui/Pebble');
  return { ...actual, Plate: (p: any) => { mockCounts.plate += 1; return actual.Plate(p); } };
});

const live = (bpm: number, at: number) => ({ liveHr: { bpm, at } });

describe('nextLookMs', () => {
  const NOW = 1_000_000;
  it('a live reading: until it is 30 s old, and a moment past', () => {
    expect(nextLookMs({ kind: 'live', bpm: 70 }, NOW - 10_000, NOW)).toBe(20_001);
    expect(nextLookMs({ kind: 'live', bpm: 70 }, NOW - 40_000, NOW)).toBe(1);
  });
  it('a reading with an age: a minute; nothing to wait for otherwise', () => {
    expect(nextLookMs({ kind: 'reading', reading: {} as never }, null, NOW)).toBe(60_000);
    expect(nextLookMs({ kind: 'moodOnly' }, null, NOW)).toBeNull();
    expect(nextLookMs({ kind: 'noReading' }, null, NOW)).toBeNull();
  });
});

describe('the pill', () => {
  it('C-12: a bpm change redraws the pill and not the plate', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<SessionScreen />);
    await act(() => h.store.setState(live(70, Date.now()) as never));
    expect(texts(r.root)).toContain('חי · 70 לדקה');
    const before = mockCounts.plate;
    await act(() => h.store.setState(live(72, Date.now()) as never));
    await act(() => h.store.setState(live(75, Date.now()) as never));
    expect(texts(r.root)).toContain('חי · 75 לדקה');
    expect(mockCounts.plate).toBe(before);
  });

  it('C-6: a reading that stops arriving is not live 31 s later, with no store change', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<SessionScreen />);
    jest.useFakeTimers({ now: 5_000_000 });
    try {
      await act(() => h.store.setState(live(70, Date.now()) as never));
      expect(texts(r.root)).toContain('חי · 70 לדקה');
      await act(async () => { jest.advanceTimersByTime(29_000); });
      expect(texts(r.root)).toContain('חי · 70 לדקה');
      await act(async () => { jest.advanceTimersByTime(2_000); });
      expect(texts(r.root)).not.toContain('חי · 70 לדקה');
    } finally {
      jest.useRealTimers();
    }
  });
});
