// The end card claims "saved" only when the server kept the answers (designer round 2, item 4): the save's outcome is
// part of the set's end state (pending | ok | failed). Pending claims nothing; failed shows "התשובה לא נשמרה." with
// "לנסות שוב", which sends the same answers again; ok shows the thanks (and the end-of-set point's line).
import React from 'react';
import { act, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';

const THANKS = 'הסט הסתיים. התשובה נשמרה עם הרגע, תודה.';
const AFTER_SAVED = 'הנקודה של סוף הסט נשמרה עם הרגע.';
const NOT_SAVED = 'התשובה לא נשמרה.';
const RETRY = 'לנסות שוב';

/** Every text on the end card except the not-saved line itself (which says "לא נשמרה"). */
const claims = (root: any) => {
  const card = root.findAll((n: any) => n.props.testID === 'end-card' && typeof n.type === 'string')[0];
  return texts(card).split(' | ').filter((t) => t !== NOT_SAVED).join(' | ');
};

describe('P3 end card: "saved" only after the server kept it', () => {
  it('fit "yes" refused: nothing on the card says "נשמרה"; the not-saved line and a retry are shown', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    h.srv.failAnswers = true;
    await press(r.root, 'כן');
    await flush();
    expect(h.s().set.end?.saved).toBe('failed');
    expect(claims(r.root)).not.toMatch(/נשמרה/);
    expect(texts(r.root)).toContain(NOT_SAVED);
    expect(texts(r.root)).toContain(RETRY);
  });

  it('the retry sends the same answers again; accepted, the thanks is shown and the not-saved line goes', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    await press(r.root, 'חלקית');
    await press(r.root, 'רך מדי');
    h.srv.failAnswers = true;
    await press(r.root, 'לשמור');
    await flush();
    expect(claims(r.root)).not.toMatch(/נשמרה/);
    h.srv.failAnswers = false;
    await press(r.root, RETRY);
    await flush();
    expect(h.srv.moments[0].answers).toMatchObject({ fit: 'partial', reasons: ['too_soft'] });
    expect(h.s().set.end?.saved).toBe('ok');
    expect(texts(r.root)).toContain(THANKS);
    expect(texts(r.root)).not.toContain(NOT_SAVED);
  });

  it('accepted the first time: the thanks is shown, no retry', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    await press(r.root, 'כן');
    await flush();
    expect(h.s().set.end?.saved).toBe('ok');
    expect(texts(r.root)).toContain(THANKS);
    expect(texts(r.root)).not.toContain(RETRY);
  });

  it('the save is marked pending before the request settles, and while pending the card claims nothing', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    let seen: unknown = null;
    const inFlight = h.s().answerFit('yes');
    seen = h.s().set.end?.saved;
    await act(() => inFlight);
    expect(seen).toBe('pending');
    // The same answered card, held in its pending state: neither the thanks nor a retry.
    const set = h.s().set;
    await act(() => h.store.setState({ set: { ...set, end: { ...set.end!, saved: 'pending' } } }));
    expect(claims(r.root)).not.toMatch(/נשמרה/);
    expect(texts(r.root)).not.toContain(RETRY);
    expect(texts(r.root)).not.toContain(NOT_SAVED);
  });

  it('the end-of-set point refused: no "saved with the moment" line, the not-saved line instead', async () => {
    const h = await harness();
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.s().endSet('user_stopped'));
    await press(r.root, 'חלקית');
    await press(r.root, 'לדלג');
    await flush();
    await act(() => h.s().startAfter());
    h.s().tapPlate({ x: 0.1, y: 0.2 });
    h.srv.failAnswers = true;
    await act(() => h.s().saveAfter());
    await flush();
    expect(texts(r.root)).not.toContain(AFTER_SAVED);
    expect(claims(r.root)).not.toMatch(/נשמרה/);
    expect(texts(r.root)).toContain(NOT_SAVED);
  });
});
