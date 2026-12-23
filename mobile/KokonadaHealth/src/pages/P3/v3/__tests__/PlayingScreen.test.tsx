// P3 playing and the end of the set: the AI notice (+ the body sentence only while body data is live), "רך יותר /
// חי יותר" from the next track, the heart-rate offer card only behind the server flag (DEC-210), the fit question,
// "ואיך עכשיו?" and "עוד N דק׳ …" (prototype fixB_t1 dev7).
import React from 'react';
import { act, press, texts, byTestId, button } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';

const AI = 'שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.';
const BODY = 'הצבע והמילה בחלוק הם הערכה אוטומטית של מצב הגוף לפי הדופק.';
const body = (bodyState: string | null) => ({ v: 3, bodyState, estimate: true, source: 'ble_strap', sampleAt: null });

describe('P3 playing', () => {
  it('the track, the AI notice; the body sentence appears with body data and goes with it', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    expect(texts(r.root)).toContain('Song 1');
    expect(texts(r.root)).toContain('Artist 1');
    expect(texts(r.root)).toContain(AI);
    expect(texts(r.root)).not.toContain(BODY);
    await act(() => h.srv.push('body_state', body('active')));
    expect(texts(r.root)).toContain(BODY);
    await act(() => h.srv.push('body_state', body(null)));
    expect(texts(r.root)).not.toContain(BODY);
  });

  it('"רך יותר" waits for the next track, then says it is on from this song', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    // the group's name is the pill's aria-label (prototype L1239), no longer a line of text
    expect(r.root.findAll((n) => n.props.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === 'לכוון מהשיר הבא').length).toBeGreaterThan(0);
    await press(r.root, 'רך יותר');
    expect(button(r.root, 'רך יותר').props.accessibilityState).toMatchObject({ selected: true });
    await act(() => h.player.finishTrack());
    await flush();
    expect(texts(r.root)).toContain('מהשיר הזה: רך יותר, כמו שביקשת.');
    expect(texts(r.root)).toContain('Song 2');
  });

  it('transport: next track toasts and moves on; pause and play', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await press(r.root, 'השיר הבא');
    await flush();
    expect(h.s().toast?.key).toBe('play.skipToast');
    expect(texts(r.root)).toContain('Song 2');
    await press(r.root, 'השהיה');
    expect(h.player.playing).toBe(false);
    await press(r.root, 'ניגון');
    expect(h.player.playing).toBe(true);
  });

  it('no offer card when the server flag is off', async () => {
    const h = await harness({ hrOffers: false, granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.srv.issueOffer(h.s().set.setId!, 'softer'));
    expect(texts(r.root)).not.toContain('לפי הדופק');
    expect(h.srv.log.filter((l) => l.event === 'offer_shown')).toHaveLength(0);
  });

  it('flag on: the card is reported shown once, and "לעבור" accepts', async () => {
    const h = await harness({ hrOffers: true, granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.srv.issueOffer(h.s().set.setId!, 'softer'));
    await flush();
    expect(texts(r.root)).toContain('לפי הדופק: לעבור לשירים רכים יותר מהשיר הבא?');
    expect(texts(r.root)).toContain('המוזיקה משתנה רק כשמאשרים. השיר הזה ממשיך.');
    expect(h.srv.log.filter((l) => l.event === 'offer_shown')).toHaveLength(1);
    await press(r.root, 'לעבור');
    expect(h.s().set.shifts).toEqual([{ d: -1, src: 'hr', atTrack: 0 }]);
    expect(texts(r.root)).not.toContain('לפי הדופק: לעבור');
  });

  it('end of set: the question, "חלקית" then the reasons, then "ואיך עכשיו?"', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    expect(texts(r.root)).toContain('הסט הסתיים. הוא התאים לרגע?');
    await press(r.root, 'חלקית');
    expect(texts(r.root)).toContain('מה לא התאים?');
    await press(r.root, 'רך מדי');
    await press(r.root, 'לשמור');
    expect(h.srv.moments[0].answers).toMatchObject({ fit: 'partial', reasons: ['too_soft'] });
    expect(texts(r.root)).toContain('הסט הסתיים. התשובה נשמרה עם הרגע, תודה.');
    await press(r.root, 'ואיך עכשיו?');
    expect(h.s().screen).toBe('session');
    expect(h.s().afterMode).toBe(true);
  });

  it('end of set: one primary, "עוד 40 דק׳ כאלה" for the same plan and "· לפי הסט הבא" when the next plan differs', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    expect(texts(r.root)).toContain('עוד 40 דק׳ כאלה');
    await act(() => h.s().editPlan((p) => ({ ...p, oneShot: { styles: ['rock'], noLearn: false } })));
    expect(texts(r.root)).toContain('עוד 40 דק׳ · לפי הסט הבא');
    await press(r.root, 'עוד 40 דק׳ · לפי הסט הבא');
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload.from.kind)).toEqual(['next', 'next']);
  });

  it('a no-learn set says so and asks nothing', async () => {
    const h = await harness();
    await h.s().editPlan((p) => ({ ...p, oneShot: { styles: null, noLearn: true } }));
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    expect(texts(r.root)).toContain('הסט הסתיים. מהסט הזה Kokonada לא לומדת.');
    expect(texts(r.root)).not.toContain('הוא התאים לרגע?');
  });
});
