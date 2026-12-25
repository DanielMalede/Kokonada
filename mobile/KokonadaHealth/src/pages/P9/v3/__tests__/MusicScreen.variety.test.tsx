// "כמה גיוון" on P9 music settings (prototype line 593, dev-spec line 211; docs/contracts H-01, H-02, A-09): five steps in one
// stepped bar, saved through the same plan edit as the set length. Run against the stateful fake server, which refuses what the
// real one refuses (an older server refuses the key; a newer one keeps the stored step when it is absent).
import React from 'react';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import type { Variety } from '../../../../net/wire';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const STEPS: Variety[] = ['very_close', 'close', 'middle', 'varied', 'very_varied'];
const ID = 'music-variety';

async function open(h: Awaited<ReturnType<typeof harness>>) {
  h.s().go('music');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}
type R = Awaited<ReturnType<typeof open>>;
const dot = (r: R, i: number) => byTestId(r.root, `${ID}.${i}`)[0];
const press = (r: R, i: number) => act(() => dot(r, i).props.onPress());
const selected = (r: R) => [0, 1, 2, 3, 4].filter((i) => dot(r, i).props.accessibilityState?.selected === true);

// The jest window reports a font scale of 2, which is the list; the bar is drawn at normal text. (Dimensions.set is what the
// provider reads; a spy on the module namespace never reaches it.)
const WIN = Dimensions.get('window');
const SCREEN = Dimensions.get('screen');
const textScale = (fontScale: number) => Dimensions.set({ window: { ...WIN, width: 360, height: 800, scale: 3, fontScale }, screen: { ...SCREEN, fontScale } });
// Reduced motion is a setting a listener has: the surface changes colour at once, with no timer (the colour transition is
// real-time, and a screen of five presses would spend seconds in it).
const REAL_REDUCE = AccessibilityInfo.isReduceMotionEnabled;
beforeEach(() => { textScale(1); (AccessibilityInfo as { isReduceMotionEnabled: unknown }).isReduceMotionEnabled = jest.fn().mockResolvedValue(true); });
afterEach(() => { Dimensions.set({ window: WIN, screen: SCREEN }); (AccessibilityInfo as { isReduceMotionEnabled: unknown }).isReduceMotionEnabled = REAL_REDUCE; });

describe('the variety row', () => {
  it('shows the title, the current word and the two ends, in the prototype\'s words', async () => {
    const h = await harness({ variety: 'middle' });
    const r = await open(h);
    const all = texts(r.root);
    expect(all).toContain(he('music.variety'));
    expect(all).toContain(he('music.variety.2'));
    expect(all).toContain(he('music.varietyFrom'));
    expect(all).toContain(he('music.varietyTo'));
    expect(he('music.variety.2')).toBe('באמצע');
    expect(he('music.varietyFrom')).toBe('קרוב למה שסימנת');
    expect(he('music.varietyTo')).toBe('הרבה גיוון');
    expect(selected(r)).toEqual([2]);
  });

  it('five steps save through If-Match, each as the plan edit the set length uses', async () => {
    const h = await harness({ variety: 'middle' });
    const r = await open(h);
    let version = h.srv.nextPlan.planVersion;
    for (const i of [4, 0, 3, 1, 2]) {
      await press(r, i);
      await flush();
      expect([i, h.srv.nextPlan.persistent.variety]).toEqual([i, STEPS[i]]);
      expect(h.srv.nextPlan.planVersion).toBe(++version);
      expect(selected(r)).toEqual([i]);
      expect(texts(r.root)).toContain(he(`music.variety.${i}` as 'music.variety.0'));
    }
    const puts = h.srv.log.filter((l) => l.event === 'PUT /api/plan/next');
    expect(puts).toHaveLength(5);
    expect(puts.map((p) => p.payload.headers['If-Match'])).toEqual(['1', '2', '3', '4', '5']);
    expect(h.srv.nextPlan.persistent.setLenMin).toBe(40); // nothing else moved
  });

  it('is hidden when the server sends no variety, and the key is never sent', async () => {
    const h = await harness(); // an older server
    const r = await open(h);
    expect(texts(r.root)).not.toContain(he('music.variety'));
    expect(byTestId(r.root, `${ID}.0`)).toHaveLength(0);
    // The set length still saves, and its PUT carries no variety key.
    await act(() => byTestId(r.root, 'music-setlen-seg.60')[0].props.onPress());
    await flush();
    expect(h.srv.nextPlan.persistent.setLenMin).toBe(60);
    const put = h.srv.log.filter((l) => l.event === 'PUT /api/plan/next')[0];
    expect(put.payload.body.persistent).not.toHaveProperty('variety');
  });

  it('the set length keeps the stored variety', async () => {
    const h = await harness({ variety: 'very_varied' });
    const r = await open(h);
    await act(() => byTestId(r.root, 'music-setlen-seg.20')[0].props.onPress());
    await flush();
    expect(h.srv.nextPlan.persistent).toMatchObject({ setLenMin: 20, variety: 'very_varied' });
  });

  it('is disabled offline, with the screen\'s note', async () => {
    const h = await harness({ variety: 'close' });
    const r = await open(h);
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain(he('music.offline'));
    for (let i = 0; i < 5; i++) expect(dot(r, i).props.accessibilityState?.disabled ?? dot(r, i).props.disabled).toBeTruthy();
    // A press that lands anyway (the bar turned off under the finger) writes nothing; the fake server would take it.
    await act(() => dot(r, 4).props.onPress?.());
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'PUT /api/plan/next')).toHaveLength(0); // nothing is queued (A-05)
    expect(selected(r)).toEqual([1]);
  });

  it('a failed save returns to the saved step and says so', async () => {
    const h = await harness({ variety: 'middle' });
    const r = await open(h);
    h.srv.failPlanPut = true;
    await press(r, 4);
    await flush();
    expect(selected(r)).toEqual([2]);
    expect(h.srv.nextPlan.persistent.variety).toBe('middle');
    expect(texts(r.root)).toContain(he('music.varietyFailed'));
    // The next try clears the note and saves.
    h.srv.failPlanPut = false;
    await press(r, 4);
    await flush();
    expect(texts(r.root)).not.toContain(he('music.varietyFailed'));
    expect(selected(r)).toEqual([4]);
  });

  it('two quick changes keep the last one (the second used to meet a 409 and be lost)', async () => {
    const h = await harness({ variety: 'middle' });
    const r = await open(h);
    await act(async () => { dot(r, 3).props.onPress(); dot(r, 4).props.onPress(); });
    await flush(6);
    expect(h.srv.nextPlan.persistent.variety).toBe('very_varied');
    expect(selected(r)).toEqual([4]);
    expect(h.s().nextPlan?.persistent.variety).toBe('very_varied');
  });

  it('above 130% text the five steps are a vertical list of radio rows', async () => {
    textScale(1.5);
    {
      const h = await harness({ variety: 'varied' });
      const r = await open(h);
      expect(byTestId(r.root, `${ID}.0`)).toHaveLength(0);
      const rows = [0, 1, 2, 3, 4].map((i) => byTestId(r.root, `${ID}-row.${i}`)[0]);
      expect(rows.every(Boolean)).toBe(true);
      expect(rows.map((n) => n.props.accessibilityRole)).toEqual(Array(5).fill('radio'));
      expect(rows.map((n) => n.props.accessibilityState?.selected === true)).toEqual([false, false, false, true, false]);
      await act(() => rows[0].props.onPress());
      await flush();
      expect(h.srv.nextPlan.persistent.variety).toBe('very_close');
    }
  });
});
