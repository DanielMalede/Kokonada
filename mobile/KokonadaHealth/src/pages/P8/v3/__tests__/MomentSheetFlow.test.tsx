// P8 moment sheet on the real store over the stateful fake server: its states (loading, ready, gone, error), changing the
// fit answer (the chips, the reasons, "yes" saves at once), the words that stay on the phone, the 30-day note and the new
// set from the moment. Handlers are the store's own; nothing here is a mock of what the sheet calls.
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { useApp } from '../../../../app/AppContext';
import { ArchiveScreen, MomentSheet } from '../ArchiveScreen';
import { OnPhoneWords } from '../../../../storage/wordsStore';
import type { MomentDetail } from '../../../../net/wire';

function Layer() {
  const sheet = useApp((s) => s.sheet);
  return (
    <>
      <ArchiveScreen />
      {sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}
    </>
  );
}

const DAY = 24 * 3_600_000;
const seed = (over: Partial<MomentDetail> = {}): MomentDetail & { learnRows: number } => ({
  momentId: 'm1', kind: 'set', createdAt: new Date(Date.now() - 60_000).toISOString(), endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: 'walking',
  plan: null, answers: { fit: 'partial', reasons: ['too_soft'], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0, ...over,
});

async function open(h: Awaited<ReturnType<typeof harness>>, id = 'm1') {
  const r = await h.mount(<Layer />);
  await flush();
  await act(() => byTestId(r.root, 'moment-row').find((n) => n.props.accessibilityLabel?.length)!.props.onPress());
  await flush();
  expect(h.s().sheet).toMatchObject({ kind: 'moment', momentId: id });
  return r;
}

describe('the moment sheet on the real store', () => {
  it('changing the answer: "לשנות" opens the question, "partly" opens the reasons, save writes both and the saved line follows', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    expect(texts(r.root)).toContain('התאים לרגע? חלקית · רך מדי');
    await press(r.root, 'לשנות');
    expect(byTestId(r.root, 'fit-partial')).toHaveLength(1);
    await press(r.root, 'חלקית');
    expect(texts(r.root)).toContain('מה לא התאים?');
    await press(r.root, 'חי מדי');
    await press(r.root, 'רך מדי');
    expect(h.s().fitEdit).toMatchObject({ fit: 'partial', reasons: ['too_lively', 'too_soft'] });
    await press(r.root, 'רך מדי');
    await press(r.root, 'לשמור');
    await flush();
    expect(h.srv.moments[0].answers).toMatchObject({ fit: 'partial', reasons: ['too_lively'] });
    expect(h.s().fitEdit).toBeNull();
    expect(texts(r.root)).toContain('התאים לרגע? חלקית · חי מדי');
  });

  it('"yes" saves at once, with no reasons', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    await press(r.root, 'לשנות');
    await press(r.root, 'כן');
    await flush();
    expect(h.srv.moments[0].answers).toMatchObject({ fit: 'yes', reasons: [] });
    expect(texts(r.root)).toContain('התאים לרגע? כן');
  });

  it('"skip" keeps the fit with no reasons', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    await press(r.root, 'לשנות');
    await press(r.root, 'לא');
    await press(r.root, 'חי מדי');
    await press(r.root, 'לדלג');
    await flush();
    expect(h.srv.moments[0].answers).toMatchObject({ fit: 'no', reasons: [] });
  });

  it('the words stay on the phone: drawn with the days left, from the phone\'s own view of them', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    expect(byTestId(r.root, 'words-tile')).toHaveLength(0);
    await act(async () => { h.store.setState({ momentWords: { words: new OnPhoneWords('a long walk'), daysLeft: 12 } }); });
    expect(texts(r.root)).toContain('במילים שלך · שמור רק בטלפון הזה');
    expect(texts(r.root)).toContain('a long walk');
    expect(texts(r.root)).toContain('נמחק בעוד 12 ימים');
  });

  it('after 30 days the words, the track list and the reasons are gone and the sheet says so; the points and the time stay', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed({ createdAt: new Date(Date.now() - 40 * DAY).toISOString(), answers: { fit: 'yes', reasons: [], howNow: { x: 0.2, y: 0.2 } } }));
    const r = await open(h);
    await act(async () => { h.store.setState({ momentWords: { words: new OnPhoneWords('old words'), daysLeft: 1 } }); });
    expect(texts(r.root)).toContain('המילים, הדופק ורשימת השירים של הרגע הזה נמחקו תוך 30 יום. הנקודות והשעה נשארו.');
    expect(texts(r.root)).not.toContain('old words');
    expect(byTestId(r.root, 'moment-why')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-retune')).toHaveLength(1);
  });

  it('a moment the server no longer has says "gone", a read that fails says "try again" and tries again', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    h.srv.moments = [];
    await act(() => h.s().openMoment('m1'));
    await flush();
    expect(h.s().momentView).toBe('gone');
    expect(texts(r.root)).toContain('הרגע הזה כבר לא זמין.');
    expect(byTestId(r.root, 'moment-retry')).toHaveLength(0);

    h.srv.moments.push(seed());
    h.srv.online = false;
    await act(() => h.s().openMoment('m1'));
    await flush();
    expect(h.s().momentView).toBe('error');
    expect(texts(r.root)).not.toContain('הרגע הזה כבר לא זמין.');
    expect(texts(r.root)).toContain('לנסות שוב');
    h.srv.online = true;
    await press(r.root, 'לנסות שוב');
    await flush();
    expect(h.s().momentView).toBe('ready');
  });

  it('"new set from this moment" loads its points to the board and closes the sheet', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    await press(r.root, 'סט חדש מהרגע הזה');
    await flush();
    expect(h.s().screen).toBe('session');
    expect(h.s().sheet).toBeNull();
    expect(h.s().taps).toEqual([{ x: 0.4, y: -0.4 }]);
  });

  it('the moment sheet opens share for its own moment', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    await press(r.root, 'שיתוף הרגע');
    expect(h.s().sheet).toEqual({ kind: 'share', momentId: 'm1' });
  });

  it('no share button without points', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed({ taps: [] }));
    const r = await open(h);
    expect(byTestId(r.root, 'moment-share')).toHaveLength(0);
    expect(texts(r.root)).toContain('אי אפשר ליצור סט מרגע בלי נקודות');
  });

  it('the delete dialog lists what goes, what is kept by its retention time (on "פרטים"), and says so when offline', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed());
    const r = await open(h);
    await press(r.root, 'מחיקת הרגע');
    expect(texts(r.root)).toContain('יימחקו מהחשבון ומהמכשיר');
    expect(texts(r.root)).toContain('קריאת הדופק שנשמרה עם הרגע');
    expect(texts(r.root)).toContain('חלק מהנתונים נשמרים לפי זמני השמירה.');
    expect(texts(r.root)).not.toContain('רשומות השירים שהתנגנו (עד 30 יום)');
    expect(texts(r.root)).not.toContain('אין חיבור כרגע');
    await press(r.root, 'פרטים');
    expect(texts(r.root)).toContain('רשומות השירים שהתנגנו (עד 30 יום)');
    await act(async () => { h.s().setOnline(false); });
    expect(texts(r.root)).toContain('אין חיבור כרגע');
  });

  it('a moment made on another clock: the sheet reads it there and names the city; with none the sheet says nothing about a clock', async () => {
    const h = await harness({ granted: true });
    const phone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    h.srv.moments.push(seed({ tz: phone === 'Pacific/Auckland' ? 'Asia/Jerusalem' : 'Pacific/Auckland' }));
    const r = await open(h);
    expect(texts(r.root)).toMatch(/שעון הבית \([\u2066-\u2068](Auckland|ירושלים)\u2069\)/);
    const h2 = await harness({ granted: true });
    h2.srv.moments.push(seed({ tz: null }));
    const r2 = await open(h2);
    expect(texts(r2.root)).not.toContain('שעון הבית');
  });

  it('the sub line of the sheet says heart rate when it was used', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed({ hrSource: 'health_connect', hrUsed: true }));
    const r = await open(h);
    expect(texts(r.root)).toContain('נגיעות ודופק');
  });
});
