// P8 archive as the prototype draws it (V.archive L564-L577, SH.moment L642): the title row, the two tabs, the day groups, the
// rows as glass cards with a mini pebble and the clock time, the 7-day view with its first-week state, the loading bars, and
// the moment sheet's parts. A moment is a seeded row on the stateful fake server; the clock is given, never the real one.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, byTestId, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArchiveScreen, Skeleton } from '../ArchiveScreen';
import { MomentSheetView, type MomentViewProps } from '../MomentSheet';
import { pm } from '../../../pageMetrics';
import type { MomentDetail } from '../../../../net/wire';

const NOW = new Date(2026, 11, 23, 14, 20);
const at = (back: number, h: number, m: number) => new Date(2026, 11, 23 - back, h, m).toISOString();
const moment = (id: string, createdAt: string, taps: Array<{ x: number; y: number }>, extra: Partial<MomentDetail> = {}): MomentDetail & { learnRows: number } => ({
  momentId: id, kind: 'set', createdAt, endedAt: null, taps, contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0, ...extra,
});
const any = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

async function archive(seed: Array<MomentDetail & { learnRows: number }>) {
  const h = await harness();
  h.srv.moments.push(...seed);
  const r = await h.mount(<ArchiveScreen now={NOW} />);
  await flush();
  return { h, r };
}

describe('archive: the moments tab', () => {
  it('the title, then the two tabs, then day groups with their rows', async () => {
    const { r } = await archive([
      moment('a', at(0, 12, 40), [{ x: 0.5, y: -0.4 }]),
      moment('b', at(0, 9, 12), [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.3 }]),
      moment('c', at(1, 18, 5), []),
      moment('d', at(3, 23, 10), [{ x: -0.5, y: -0.6 }]),
    ]);
    const t = texts(r.root);
    expect(t.indexOf('ארכיון')).toBeGreaterThanOrEqual(0);
    expect(t.indexOf('ארכיון')).toBeLessThan(t.indexOf('רגעים'));
    expect(t.indexOf('רגעים')).toBeLessThan(t.indexOf('היום'));
    expect(t).toContain('אתמול');
    expect(any(r.root, 'day-label')).toHaveLength(3);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(4);
    expect(any(r.root, 'row-pebble').filter((n) => typeof n.type === 'string' || true).length).toBeGreaterThanOrEqual(4);
    expect(t).toContain('12:40');
    expect(t).toContain('09:12');
    expect(t).toContain('נגיעות · הליכה');
    expect(t).toContain('רגע חדש'); // the moment with no points has no word
  });

  it('the two tabs are a radio group; "רגעים" is chosen', async () => {
    const { r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    const tabs = any(r.root, 'archive-tabs').find((n) => n.props.accessibilityRole === 'radiogroup');
    expect(tabs).toBeTruthy();
    const moments = any(r.root, 'archive-tabs.moments').find((n) => n.props.accessibilityRole === 'radio');
    expect(moments!.props.accessibilityState).toMatchObject({ selected: true });
    expect(any(r.root, 'archive-tabs.week').find((n) => n.props.accessibilityRole === 'radio')!.props.accessibilityLabel).toBe('7 ימים');
  });

  it('a moment saved offline is listed first under "ממתינים לסנכרון" with a "ממתין" pill', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    h.store.setState({ pendingMoments: [{ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null }] });
    await flush();
    const t = texts(r.root);
    expect(t.indexOf('ממתינים לסנכרון')).toBeLessThan(t.indexOf('היום'));
    expect(any(r.root, 'pending-pill')).not.toHaveLength(0);
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
  });

  it('while the moments load there are five glass bars that fade (still: at opacity 1 - .15 i)', async () => {
    const h = await harness();
    const r = await h.mount(<Skeleton />);
    const bars = any(r.root, 'skeleton-bar');
    expect(bars.length).toBe(5);
    // L573: plain glass cards that pulse, the shared Skeleton with `pulse` (animation:fade 1.2s ${i*.1}s infinite alternate), not the light band of .skel (L102, which Body, Vault and Music use).
    expect(any(r.root, 'shimmer')).toHaveLength(0);
  });
});

describe('archive: what a row says about the heart rate and the clock', () => {
  it('"נגיעות ודופק" only on a moment whose heart rate was used (L329); the plain line otherwise', async () => {
    const { r } = await archive([
      moment('a', at(0, 12, 40), [{ x: 0.5, y: -0.4 }], { hrSource: 'ble_strap', hrUsed: true }),
      moment('b', at(0, 9, 12), [{ x: 0.1, y: 0.1 }], { hrUsed: false }),
      moment('c', at(1, 9, 12), [{ x: 0.1, y: 0.1 }]),
    ]);
    const subs = texts(r.root);
    expect(subs.split('נגיעות ודופק').length - 1).toBe(1);
    expect(subs.split('נגיעות · ').length - 1).toBe(2);
  });

  it('a moment made on another clock than the phone clock: "שעון הבית" under its time, the time read on that clock; none with no zone or the same one', async () => {
    const phone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const other = phone === 'Pacific/Auckland' ? 'Asia/Jerusalem' : 'Pacific/Auckland';
    const none = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }], { tz: null }), moment('b', at(0, 9, 0), [{ x: 0.5, y: 0.4 }], { tz: phone })]);
    expect(texts(none.r.root)).not.toContain('שעון הבית');
    const { r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }], { tz: other })]);
    expect(texts(r.root)).toContain('שעון הבית');
    expect(any(r.root, 'row-home')).toHaveLength(1);
    const phoneTime = new Date(at(0, 12, 40));
    const there = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: other }).format(phoneTime);
    expect(texts(r.root)).toContain(there);
  });
});

describe('archive: the 7-day tab', () => {
  it('seven days oldest first and today last; an empty day is a dashed circle; the map, the sets count and the disclaimer follow', async () => {
    const { r } = await archive([
      moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]),
      moment('b', at(2, 9, 12), [{ x: -0.3, y: -0.2 }]),
      moment('old', at(9, 9, 0), [{ x: 0.9, y: 0.9 }]),
    ]);
    await press(r.root, '7 ימים');
    expect(any(r.root, 'week-view')).not.toHaveLength(0);
    expect(any(r.root, 'week-day').length).toBe(7);
    expect(any(r.root, 'week-pebble').length).toBe(2);
    expect(any(r.root, 'week-empty').length).toBe(5);
    expect(any(r.root, 'map-dot').length).toBe(2);
    expect(any(r.root, 'sets-count').map((n) => n.props.children)).toContain('2');
    // L571: the count of sets is `<b style="font-size:20px">` (not the 24 of the other tiles' `.k b`) on a 1.2 line; the first version pinned the 24.
    expect(StyleSheet.flatten(any(r.root, 'sets-count')[0].props.style)).toMatchObject({ fontSize: pm.n20, lineHeight: pm.n24 });
    expect(texts(r.root)).toContain('7 הימים האחרונים לפי הסימונים שלך');
    expect(texts(r.root)).toContain('אינה מכשיר רפואי');
    expect(any(r.root, 'week-few')).toHaveLength(0);
  });

  it('the sentence beside the map names the side of the marks and says how many points; under three points it says how many are missing', async () => {
    const { r } = await archive([
      moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }, { x: 0.4, y: 0.3 }]),
      moment('b', at(2, 9, 12), [{ x: 0.2, y: 0.2 }]),
      moment('old', at(9, 9, 0), [{ x: -0.9, y: -0.9 }]),
    ]);
    await press(r.root, '7 ימים');
    expect(texts(r.root)).toContain('בעיקר בצד הנעים.');
    expect(texts(r.root)).toContain('רוב הנקודות שלך היו נעימות, ובממוצע עם יותר אנרגיה. 3 נקודות ב-7 ימים.');
    const few = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('o', at(8, 9, 0), [{ x: 0.1, y: 0.1 }])]);
    await press(few.r.root, '7 ימים');
    expect(texts(few.r.root)).toContain('עוד מעט נקודות.');
    expect(texts(few.r.root)).toContain('נקודה אחת השבוע. התמונה תופיע מ-3 נקודות.');
  });

  it('the resting heart rate of the week: only the line "appears after connecting body data" before consent; with consent no average is invented', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('o', at(8, 9, 0), [{ x: 0.1, y: 0.1 }])]);
    await press(r.root, '7 ימים');
    expect(texts(r.root)).toContain('יופיע כאן אחרי חיבור נתוני גוף.');
    // L571: the two tiles are the sets of the week, then the resting heart rate.
    const ids = r.root.findAll((n) => typeof n.type === 'string' && (n.props.testID === 'tile-sets' || n.props.testID === 'tile-resting-week')).map((n) => n.props.testID);
    expect(ids[0]).toBe('tile-sets');
    expect(ids[ids.length - 1]).toBe('tile-resting-week');
    await act(async () => { h.store.setState({ grantId: 'g1' } as never); });
    expect(texts(r.root)).not.toContain('יופיע כאן אחרי חיבור נתוני גוף.');
    expect(texts(r.root)).not.toContain('בממוצע');
  });

  it('the first week: the days still get their circles, and the summary says there is no full week yet', async () => {
    const { r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('b', at(2, 9, 12), [{ x: -0.3, y: -0.2 }])]);
    await press(r.root, '7 ימים');
    expect(any(r.root, 'week-day').length).toBe(7);
    expect(any(r.root, 'week-few')).not.toHaveLength(0);
    expect(texts(r.root)).toContain('עוד אין שבוע שלם.');
    expect(any(r.root, 'week-map')).toHaveLength(0);
  });
});

const view = (over: Partial<MomentViewProps> = {}): MomentViewProps => ({
  summary: { momentId: 'a', kind: 'set', createdAt: at(1, 18, 5), endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: 'resting', plan: null, answers: { fit: null, reasons: [], howNow: null } },
  view: 'ready', detail: null, playingFromIt: false, now: NOW, onWhy: jest.fn(), onDelete: jest.fn(), ...over,
});

describe('the moment sheet', () => {
  it('the head: a 84dp pebble, the word, "נגיעות · הקשר · יום, שעה"; delete and close are quiet links', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view()} />);
    const pebble = any(r.root, 'moment-pebble').find((n) => typeof n.type === 'string')!;
    expect(StyleSheet.flatten(pebble.props.style)).toMatchObject({ width: 84, height: 84 });
    const t = texts(r.root);
    expect(t).toContain('נגיעות · מנוחה · אתמול, 18:05');
    expect(t).toContain('מחיקת הרגע');
    expect(t).toContain('סגירה');
    // L642-L644 draw no cross in the head: the sheet closes by its grab line, the scrim, Android's back and the "סגירה" link (LOOK-3 23); the first version pinned an added cross.
    expect(byTestId(r.root, 'sheet-close')).toHaveLength(0);
  });

  it('with the end point the two small pebbles say where the set began and ended', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view({ summary: { ...view().summary!, answers: { fit: 'yes', reasons: [], howNow: { x: 0.6, y: 0.2 } } } })} />);
    const t = texts(r.root);
    expect(t).toContain('הנקודות שסימנת ברגע הזה');
    expect(t).toContain('בתחילת הסט');
    expect(t).toContain('בסוף הסט');
    expect(any(r.root, 'points-start.pebble').length).toBeGreaterThan(0);
    expect(t).toContain('התאים לרגע? כן');
  });

  it('the fit answer: the saved line gets "לשנות" only when a handler exists; the chips draw only when a handler picks', async () => {
    const h = await harness();
    const saved = { ...view().summary!, answers: { fit: 'partial' as const, reasons: ['too_soft' as const], howNow: null } };
    const none = await h.mount(<MomentSheetView {...view({ summary: saved })} />);
    expect(texts(none.root)).toContain('התאים לרגע? חלקית · רך מדי');
    expect(byTestId(none.root, 'fit-edit')).toHaveLength(0);
    const edit = jest.fn();
    const withEdit = await h.mount(<MomentSheetView {...view({ summary: saved, onFitEdit: edit })} />);
    await press(withEdit.root, 'לשנות');
    expect(edit).toHaveBeenCalled();
    const pick = jest.fn();
    const asking = await h.mount(<MomentSheetView {...view({ onFitPick: pick })} />);
    expect(texts(asking.root)).toContain('הסט של 18:05 התאים לרגע?');
    await press(asking.root, 'חלקית');
    expect(pick).toHaveBeenCalledWith('partial');
  });

  it('the new-set button draws only with a handler and points; a moment with no points says so', async () => {
    const h = await harness();
    const retune = jest.fn();
    const withIt = await h.mount(<MomentSheetView {...view({ onRetune: retune })} />);
    await press(withIt.root, 'סט חדש מהרגע הזה');
    expect(retune).toHaveBeenCalled();
    const without = await h.mount(<MomentSheetView {...view()} />);
    expect(texts(without.root)).not.toContain('סט חדש מהרגע הזה');
    const noPoints = await h.mount(<MomentSheetView {...view({ summary: { ...view().summary!, taps: [] }, onRetune: retune })} />);
    expect(texts(noPoints.root)).toContain('אי אפשר ליצור סט מרגע בלי נקודות');
    expect(texts(noPoints.root)).not.toContain('סט חדש מהרגע הזה');
  });

  it('what played: the tile with the logo and the 30-day note; the rows are the store\'s titles, so with none yet it shows the wait, never an id', async () => {
    const h = await harness();
    const detail = moment('a', at(1, 18, 5), [{ x: 0.4, y: -0.4 }], { tracks: [{ id: 'abc123' }] });
    const r = await h.mount(<MomentSheetView {...view({ detail })} />);
    const t = texts(r.root);
    expect(t).toContain('מה התנגן');
    expect(t).toContain('נשמר עד 30 יום');
    expect(t).not.toContain('abc123');
    expect(any(r.root, 'played-loading')).not.toHaveLength(0);
  });

  it('gone: the two lines and a close, no pebble and no delete', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view({ view: 'gone' })} />);
    const t = texts(r.root);
    expect(t).toContain('הרגע הזה כבר לא זמין.');
    expect(t).toContain('ייתכן שנמחק מהאתר או מטלפון קודם.');
    expect(any(r.root, 'moment-pebble')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-delete')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-close')).toHaveLength(1);
  });
});
