// UI-1140 (C-16): the board's title tells the body reading's age by the pill's own timer (nextLookMs), so a strap that stops
// sending moves the title on with nothing changing in the store; and a minute that does not change the title's words does not
// redraw the board.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { SessionScreen } from '../SessionScreen';

const mockCounts = { plate: 0 };
jest.mock('../../../../app/ui/Pebble', () => {
  const actual = jest.requireActual('../../../../app/ui/Pebble');
  return { ...actual, Plate: (p: any) => { mockCounts.plate += 1; return actual.Plate(p); } };
});

const NOW = 5_000_000_000;
const MIN = 60_000;
const NOW_TITLE = t('session.title.body', 'he');
const MIN_TITLE = t('session.title.bodyAge', 'he', { when: t('age.someMin', 'he') });

function withBody(sampleAt: number, liveAt: number | null) {
  return (s: any) => ({
    bodyState: 'quiet',
    liveHr: liveAt === null ? null : { bpm: 70, at: liveAt },
    pulse: { ...s.pulse, data: { ...(s.pulse?.data ?? {}), body: { ...(s.pulse?.data?.body ?? {}), source: 'ble_strap', sampleAt: new Date(sampleAt).toISOString() } } },
  });
}

describe('the body title follows the clock', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('a strap that stops sending: 31 s later, with no store change, the title is no longer "now"', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<SessionScreen />);
    jest.useFakeTimers({ now: NOW });
    await act(() => h.store.setState(withBody(NOW - 5 * MIN, NOW) as never));
    expect(texts(r.root)).toContain(NOW_TITLE);
    await act(async () => { jest.advanceTimersByTime(31_000); });
    expect(texts(r.root)).toContain(MIN_TITLE);
    expect(texts(r.root)).not.toContain(NOW_TITLE);
  });

  it('minutes that keep the same words do not redraw the board', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<SessionScreen />);
    jest.useFakeTimers({ now: NOW });
    await act(() => h.store.setState(withBody(NOW - 2 * MIN, null) as never));
    expect(texts(r.root)).toContain(MIN_TITLE);
    const before = mockCounts.plate;
    await act(async () => { jest.advanceTimersByTime(3 * MIN); });
    expect(texts(r.root)).toContain(MIN_TITLE);
    expect(mockCounts.plate).toBe(before);
  });
});
