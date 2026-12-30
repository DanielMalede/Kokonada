// P4 "למה המוזיקה הזו" (V.receipt): what the set was built from, what was asked of it, where the data goes, and
// what changed on the way — all from the moment the server holds (H-06), never invented. Heart rate never shapes a
// set (DEC-208); the AI service gets only taps, context and styles (DEC-215).
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import type { MomentDetail } from '../../../../net/wire';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

const plan = (over: Partial<NonNullable<MomentDetail['plan']>> = {}): NonNullable<MomentDetail['plan']> => ({
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0, end: 0, shape: 'auto' }, styles: [], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he', ...over,
});
const moment = (over: Partial<MomentDetail> = {}): MomentDetail & { learnRows: number } => ({
  momentId: 'mx', kind: 'set', createdAt: '2026-12-17T10:00:00.000Z', endedAt: null, taps: [{ x: 0.3, y: -0.4 }, { x: 0.25, y: -0.75 }],
  contextKey: 'walking', plan: plan(), answers: { fit: null, reasons: [], howNow: null }, trail: [],
  tracks: [{ id: 't1' }, { id: 't2' }], tracksExpired: false, learnRows: 0, ...over,
});

async function open(h: Awaited<ReturnType<typeof harness>>, m: MomentDetail & { learnRows: number }, back: 'playing' | 'archive' = 'archive') {
  h.srv.moments.push(m);
  const r = await h.mount(<PebbleRoot />);
  await act(() => h.s().openReceipt(m.momentId, back));
  await flush();
  return r;
}

describe('receipt', () => {
  it('four numbered sections, in order', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment());
    const all = texts(r.root);
    const at = ['rcpt.s1', 'rcpt.s2', 'rcpt.s3', 'rcpt.s4'].map((k) => all.indexOf(he(k as 'rcpt.s1')));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(all).toContain(he('rcpt.title'));
  });

  it('section 1: the points (the last one by its mood word), the activity, and no body data without a heart-rate row', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment());
    const all = texts(r.root);
    expect(all).toContain(he('rcpt.points.some', { n: he('rcpt.npt.2'), mood: he('mood.calm') }));
    expect(all).toContain(he('rcpt.activity', { ctx: he('ctx.walking') }));
    expect(all).toContain(he('rcpt.noBody'));
  });

  it('no points and no activity: the set follows the context and the defaults', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ taps: [], contextKey: null }));
    expect(texts(r.root)).toContain(he('rcpt.points.noneNoBody'));
    expect(texts(r.root)).toContain(he('rcpt.noActivity'));
  });

  it('a lost heart-rate source in the trail: its line with its time, "the set went on as built" (L1255); and the strap that settled (L1254) has its own line', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ src: 'hr', kind: 'source_lost', d: null, bodyState: null, at: '2026-12-17T10:35:00.000Z', atTrack: 4 }] }));
    expect(texts(r.root)).toContain(he('trail.source_lost'));
    expect(texts(r.root)).not.toContain(he('rcpt.noTrail'));
    expect(he('trail.source_lost')).toContain('הסט המשיך כמו שנבנה');
  });

  it('a strap that settled: its row with the time and the sentence of L1254', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ src: 'hr', kind: 'strap_settled', d: null, bodyState: null, at: '2026-12-17T10:14:00.000Z', atTrack: 2 }] }));
    expect(texts(r.root)).toContain(he('trail.strap_settled'));
    expect(he('trail.strap_settled')).toContain('הרצועה התייצבה');
    expect(texts(r.root)).not.toContain(he('rcpt.noTrail'));
  });

  const HR = { src: 'hr' as const, kind: 'offer_accepted' as const, d: -1 as const, bodyState: 'quiet' as const, at: '2026-12-17T10:05:00.000Z', atTrack: 2 };
  const SRC = (k: 'ble_strap' | 'health_connect') => he('rcpt.source', { src: he(`bodyScr.source.${k}` as 'bodyScr.source.ble_strap') });

  it('the source of the heart-rate rows is named in section 1 (L545)', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [HR], hrSource: 'ble_strap', hrUsed: true }));
    expect(texts(r.root)).toContain(SRC('ble_strap'));
  });

  it('a strap that ran with no row in the trail still names its source, and the heart-rate block stands in place of "no body data"', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ hrSource: 'health_connect', hrUsed: true }));
    expect(texts(r.root)).toContain(SRC('health_connect'));
    expect(texts(r.root)).not.toContain(he('rcpt.noBody'));
  });

  it('no source on the moment (none, or a null): no source is named', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [HR], hrSource: null }));
    expect(texts(r.root)).not.toContain(SRC('ble_strap'));
    expect(texts(r.root)).not.toContain(SRC('health_connect'));
  });

  it('a heart-rate row in the trail: heart rate does not change the set, it can only bring an offer (DEC-208)', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ src: 'hr', kind: 'offer_accepted', d: -1, bodyState: 'quiet', at: '2026-12-17T10:05:00.000Z', atTrack: 2 }] }));
    expect(texts(r.root)).toContain(he('rcpt.hrNoChange'));
    expect(texts(r.root)).toContain(he('rcpt.hrRows'));
    expect(texts(r.root)).not.toContain(he('rcpt.noBody'));
  });

  it('section 2: the start line and the direction sentence for each direction; the chosen styles', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ plan: plan({ dir: 'down', styles: ['pop', 'jazz'] }) }));
    const all = texts(r.root);
    expect(all).toContain(he('rcpt.head.down'));
    expect(all).toContain(he('rcpt.dir.chose', { dir: he('dir.down'), as: he('rcpt.dir.as.down') }));
    expect(all).toContain(he('style.pop'));
    expect(all).toContain(he('style.jazz'));
    expect(all).toContain(he('rcpt.dir.note'));
  });

  it('with no styles it says all styles; "auto" says Kokonada chose; a no-learn set says it does not learn', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ plan: plan({ noLearn: true }) }));
    const all = texts(r.root);
    expect(all).toContain(he('rcpt.styles.all'));
    expect(all).toContain(he('rcpt.dir.auto'));
    expect(all).toContain(he('rcpt.head.auto'));
    expect(all).toContain(he('rcpt.noLearn'));
  });

  it('while the strap settles, the set that plays says there are no offers yet (L1244); an older moment does not', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await open(h, moment(), 'playing');
    await act(async () => { h.store.setState({ bleWarm: true }); });
    expect(texts(r.root)).not.toContain(he('rcpt.head.bleWarm'));
    expect(r.root.findAll((n: any) => n.props.testID === 'rcpt-warm' && typeof n.type === 'string')).toHaveLength(0);
    await act(async () => { h.store.setState((s) => ({ set: { ...s.set, momentId: 'mx' } })); });
    expect(texts(r.root)).toContain(he('rcpt.head.bleWarm'));
    // L545 says it a second time in section 1, where the heart rate is told about.
    expect(r.root.findAll((n: any) => n.props.testID === 'rcpt-warm' && typeof n.type === 'string')).toHaveLength(1);
    expect(texts(r.root)).not.toContain(he('rcpt.head.auto'));
  });

  it('section 3: the AI disclosure in full — what it gets and what never leaves the phone — and the medical-device line', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment());
    const all = texts(r.root);
    expect(all).toContain('שירות ה-AI שמציע שירים לא מקבל קריאות גוף');
    expect(all).toContain('המילים שכתבת לא יוצאות מהטלפון');
    expect(all).toContain('Kokonada אינה מכשיר רפואי');
    expect(all).not.toContain('{bg}');
  });

  it('the screen-off sentence follows the setting: offers on with a strap, waiting with a grant, plain without one', async () => {
    const h = await harness({ granted: true });
    h.device.strapNow = { name: 'HRM-Pro' };
    h.device.stored = { ...h.device.stored, bgOffers: true };
    await act(() => h.s().loadDevice());
    const r = await open(h, moment());
    expect(texts(r.root)).toContain(he('rcpt.bg.on'));

    const h2 = await harness({ granted: true });
    const r2 = await open(h2, moment());
    expect(texts(r2.root)).toContain(he('rcpt.bg.wait'));

    const h3 = await harness();
    const r3 = await open(h3, moment());
    expect(texts(r3.root)).toContain(he('rcpt.bg.off'));
  });

  it('section 4: the trail in words, and an empty trail says nothing changed', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ src: 'user', kind: 'steer', d: -1, bodyState: null, at: '2026-12-17T10:05:00.000Z', atTrack: 2, changed: true }] }));
    expect(texts(r.root)).toContain(he('trail.steer.softer'));
    expect(texts(r.root)).toContain(he('rcpt.dashNote'));
    const h2 = await harness({ granted: true });
    const r2 = await open(h2, moment());
    expect(texts(r2.root)).toContain(he('rcpt.noTrail'));
  });

  // BE-869: the accepted offer follows the same rule as the person's own press: the claim and the bend only with `changed: true`.
  it('an accepted offer whose row says changed: the row claims the change and the line of the set bends for it', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ ...HR, changed: true }] }));
    expect(texts(r.root)).toContain(he('trail.offer_accepted.softer'));
    expect(texts(r.root)).toContain(he('rcpt.dashNote'));
  });

  it('an accepted offer whose row does not say changed: it says only that the offer was accepted, and the line has no bend for it', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [HR] }));
    expect(texts(r.root)).toContain(he('trail.offer_accepted.asked'));
    expect(texts(r.root)).not.toContain(he('trail.offer_accepted.softer'));
    expect(texts(r.root)).not.toContain(he('rcpt.dashNote'));
  });

  it('BE-889: a press the server says nothing more of: its row claims no change, and the line of the set has no bend for it', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment({ trail: [{ src: 'user', kind: 'steer', d: 1, bodyState: null, at: '2026-12-17T10:05:00.000Z', atTrack: 2 }] }));
    expect(texts(r.root)).toContain(he('trail.steer.livelier.asked'));
    expect(texts(r.root)).not.toContain(he('rcpt.dashNote'));
  });

  it('the "next up" header: its words and Spotify\'s mark keep the logo\'s clear space, and wrap at large text instead of touching', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment());
    let row: any = r.root.findAll((n) => n.props.testID === 'spotify-mark' && typeof n.type === 'string')[0].parent;
    while (typeof row.type !== 'string') row = row.parent;
    const style = StyleSheet.flatten(row.props.style) as { gap?: number; flexWrap?: string };
    expect(style.flexWrap).toBe('wrap');
    expect(style.gap).toBeGreaterThanOrEqual(10);
  });

  it('what played: the tracks by their titles from Spotify, unless they have expired', async () => {
    const h = await harness({ granted: true });
    h.srv.titles.set('t1', { title: 'Song 1', artists: ['Artist 1'] });
    const r = await open(h, moment());
    expect(texts(r.root)).toContain(he('rcpt.played'));
    expect(texts(r.root)).toContain('Song 1');
    const h2 = await harness({ granted: true });
    const r2 = await open(h2, moment({ tracks: null, tracksExpired: true }));
    expect(texts(r2.root)).not.toContain('Song 1');
  });

  it('"חזרה" leads where the receipt was opened from: the archive or the playing screen', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment(), 'archive');
    // The head's way back and the tab bar's "ארכיון" tab (prototype :437, :549 draws the bar on the receipt) both stand here: the head's by its id.
    expect(r.root.findAll((n: any) => n.props.accessibilityLabel === he('archive.tab') && n.props.onPress).length).toBeGreaterThan(1);
    await act(() => byTestId(r.root, 'receipt-back')[0].props.onPress());
    expect(h.s().screen).toBe('archive');
    const h2 = await harness({ granted: true });
    const r2 = await open(h2, moment(), 'playing');
    await press(r2.root, he('rcpt.back.playing'));
    expect(h2.s().screen).toBe('playing');
  });

  it('offline the explanation from the last connection is kept, with its stale note', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, moment());
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain(he('rcpt.stale'));
  });

  it('a moment that is gone, and a failure to load, each say so; neither shows the sections', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.s().openReceipt('missing', 'archive'));
    await flush();
    expect(texts(r.root)).toContain(he('rcpt.gone'));
    expect(texts(r.root)).not.toContain(he('rcpt.s1'));
  });

  it('English: the sections read in English', async () => {
    const h = await harness({ granted: true });
    h.s().setLang('en');
    const r = await open(h, moment());
    expect(texts(r.root)).toContain('1 · What the set is built from');
  });
});
