// LOOK-3 on the archive and the moment sheet (prototype V.archive L564-L577, SH.moment L642-L644): the last moment deleted leaves the "no moments"
// message (finding 3), the list is never replaced by a skeleton while a pebble-only phone still holds rows (7), the sheet's main action is the
// solid one and its two links are underlined with no extra cross (6, 23), the week view's measures (25), a moment without points is a faint
// pebble (26), the waiting pill is glass (27) and the empty and error messages stand 150 from the top (28).
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, press, texts, byTestId, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArchiveScreen, Skeleton } from '../ArchiveScreen';
import { MomentSheetView, type MomentViewProps } from '../MomentSheet';
import { GlassPanel } from '../../../../design/pg/glass/GlassPanel';
import { PrimaryButton } from '../../../../design/pg/components/Buttons';
import { Entrance } from '../../../../design/pg/motion/Enter';
import { fontStyleFor } from '../../../../design/pg/type/typeScale';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { rgba, space, themes } from '../../../../app/theme/pebble';
import { t } from '../../../../i18n/v3/t';
import { pm } from '../../../pageMetrics';
import { EMPTY_TOP, NONE_TOP, WEEK_TILES_GAP } from '../metrics';
import type { MomentDetail } from '../../../../net/wire';

const NOW = new Date(2026, 11, 23, 14, 20);
const at = (back: number, h: number, m: number) => new Date(2026, 11, 23 - back, h, m).toISOString();
const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const moment = (id: string, createdAt: string, taps: Array<{ x: number; y: number }>): MomentDetail & { learnRows: number } => ({
  momentId: id, kind: 'set', createdAt, endedAt: null, taps, contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});
const any = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const setMoments = (h: Awaited<ReturnType<typeof harness>>, patch: object) => act(async () => { h.store.setState({ moments: { ...h.s().moments, ...patch } } as never); });
const flat = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};

async function archive(seed: Array<MomentDetail & { learnRows: number }>) {
  const h = await harness({ granted: true });
  h.srv.moments.push(...seed);
  const r = await h.mount(<ArchiveScreen now={NOW} />);
  await flush();
  return { h, r };
}

describe('archive: the last moment is deleted (finding 3)', () => {
  it('the tabs stay, with "אין כאן רגעים כרגע.", its line and "ליצור סט"; no blank screen', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(1);
    await act(() => h.s().deleteMoment('a'));
    await flush();
    expect(byTestId(r.root, 'moment-row')).toHaveLength(0);
    const all = texts(r.root);
    expect(all).toContain(he('archive.none.title'));
    expect(all).toContain(he('archive.none.moments'));
    expect(all).toContain(he('archive.none.cta'));
    expect(any(r.root, 'archive-tabs')).not.toHaveLength(0);
    await press(r.root, he('archive.none.cta'));
    expect(h.s().screen).toBe('session');
  });

  it('on the 7-day tab the line is about the summary', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await act(() => h.s().deleteMoment('a'));
    await flush();
    await press(r.root, '7 ימים');
    expect(texts(r.root)).toContain(he('archive.none.title'));
    expect(texts(r.root)).toContain(he('archive.none.week'));
    expect(texts(r.root)).not.toContain(he('archive.none.moments'));
  });

  it('a moment still waiting to be sent stays above the message', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await act(async () => { h.store.setState({ pendingMoments: [{ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null }] } as never); });
    await act(() => h.s().deleteMoment('a'));
    await flush();
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
    const all = texts(r.root);
    expect(all.indexOf(he('archive.waitingSync'))).toBeGreaterThanOrEqual(0);
    expect(all.indexOf(he('archive.waitingSync'))).toBeLessThan(all.indexOf(he('archive.none.title')));
  });

  it('the message stands 120 from the top; the first-run and error messages 150 (L566, L574, L575; finding 28)', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await act(() => h.s().deleteMoment('a'));
    await flush();
    expect(flat(any(r.root, 'archive-center')[0])).toMatchObject({ marginTop: NONE_TOP });
    expect(NONE_TOP).toBe(120);
    await setMoments(h, { state: 'empty', items: [] });
    expect(flat(any(r.root, 'archive-center')[0])).toMatchObject({ marginTop: EMPTY_TOP });
    expect(EMPTY_TOP).toBe(150);
    await setMoments(h, { state: 'error', items: [] });
    expect(flat(any(r.root, 'archive-center')[0])).toMatchObject({ marginTop: EMPTY_TOP });
  });
});

describe('archive: the entrance plays once (C-11)', () => {
  // An entrance that "joins" the screen's own does not play: it is there with it. The screen's one entrance plays, and, since T-4 (phone, 2026-12-30:
  // the list popped in at full strength), one more for the list that takes the skeleton's place. Nothing plays after that (ArchiveEntry.test).
  const plays = (root: Node) => root.findAll((n) => n.type === Entrance && !n.props.joins).length;

  it('the screen\'s entrance when the archive opens, one for the list that takes the skeleton\'s place, and none for a tab change or a second read', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('b', at(2, 9, 12), [{ x: -0.3, y: -0.2 }]));
    const r = await h.mount(<ArchiveScreen now={NOW} />);
    await flush();
    expect(byTestId(r.root, 'moment-row')).toHaveLength(2);
    expect(plays(r.root)).toBe(2);
    await press(r.root, '7 ימים');
    expect(plays(r.root)).toBe(2);
    await setMoments(h, { state: 'loading' });
    expect(plays(r.root)).toBe(2);
  });
});

describe('archive: what is already drawn is never replaced by a skeleton (finding 7)', () => {
  it('a list on the screen stays while it is read again: no skeleton, the same rows', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await setMoments(h, { state: 'loading' });
    expect(any(r.root, 'archive-loading')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-row')).toHaveLength(1);
  });

  it('a phone that holds only a waiting moment draws it while the list is read, not a skeleton', async () => {
    const { h, r } = await archive([]);
    await act(async () => { h.store.setState({ pendingMoments: [{ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null }] } as never); });
    await setMoments(h, { state: 'loading', items: [] });
    expect(any(r.root, 'archive-loading')).toHaveLength(0);
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
  });
});

describe('archive: a failed older page', () => {
  it('says so in a polite live region (the shared text takes it as `live`, not as a prop of its own)', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await act(async () => { h.store.setState({ momentsNext: at(5, 9, 0), momentsMore: 'error' } as never); });
    const line = r.root.findAllByType(Text).find((n) => n.props.testID === 'archive-more-error');
    expect(line).toBeTruthy();
    expect(line!.props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('archive: what a screen reader hears (A11Y-01, A11Y-13)', () => {
  it('the full error screen is an alert in a polite live region, so the failure is spoken', async () => {
    const h = await harness();
    h.srv.online = false;
    const r = await h.mount(<ArchiveScreen now={NOW} />);
    await flush();
    const box = any(r.root, 'archive-center')[0];
    expect(box.props.accessibilityRole).toBe('alert');
    expect(box.props.accessibilityLiveRegion).toBe('polite');
  });

  it('the small error line over a held list is the same', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await setMoments(h, { state: 'error' });
    const line = any(r.root, 'archive-error-line')[0];
    expect(line.props.accessibilityRole).toBe('alert');
    expect(line.props.accessibilityLiveRegion).toBe('polite');
  });

  it('the loading bars say that the moments are loading, not "…"', async () => {
    const h = await harness();
    const r = await h.mount(<Skeleton />);
    expect(any(r.root, 'archive-loading')[0].props.accessibilityLabel).toBe(he('archive.loading'));
    expect(he('archive.loading')).not.toBe('…');
  });
});

describe('archive: a moment saved without a connection, and the waiting ones (UI-1110, UI-1027)', () => {
  const waiting = (over: object = {}) => ({ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null, ...over });

  it('a moment that went up after being saved offline says "saved on the phone" in the list, and the sheet says it was saved without a connection (L1368)', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('b', at(0, 9, 12), [{ x: 0.1, y: 0.1 }])]);
    await act(async () => { h.store.setState({ offlineSaved: ['a'] } as never); });
    expect(texts(r.root)).toContain(he('archive.sub.onPhone'));
    expect(texts(r.root).split(he('archive.sub.onPhone')).length - 1).toBe(1);
    const sheet = await h.mount(<MomentSheetView {...view({ offlineSaved: true })} />);
    expect(texts(sheet.root)).toContain(he('moment.savedOffline'));
    const plain = await h.mount(<MomentSheetView {...view()} />);
    expect(texts(plain.root)).not.toContain(he('moment.savedOffline'));
  });

  it('a waiting moment the server refused for good does not say it waits: no "ממתין" pill, no "will upload"', async () => {
    const { h, r } = await archive([]);
    await act(async () => { h.store.setState({ pendingMoments: [waiting({ refused: true })] } as never); });
    expect(byTestId(r.root, 'pending-row')).toHaveLength(1);
    expect(any(r.root, 'pending-pill')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('archive.pendingWhen'));
    expect(texts(r.root)).not.toContain(he('archive.pendingRow'));
  });

  it('while a withdrawal is waiting for the server, a waiting moment says it goes up after the withdrawal, without the body readings (L576)', async () => {
    const { h, r } = await archive([]);
    await act(async () => { h.store.setState({ pendingMoments: [waiting()], withdrawPending: 'g1' } as never); });
    expect(texts(r.root)).toContain(he('archive.pendingWd'));
    expect(texts(r.root)).not.toContain(he('archive.pendingWhen'));
    await act(async () => { h.store.setState({ withdrawPending: null } as never); });
    expect(texts(r.root)).toContain(he('archive.pendingWhen'));
  });
});

describe('archive: the waiting pill and a moment without points', () => {
  it('"ממתין" is a glass pill (finding 27)', async () => {
    const { h, r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }])]);
    await act(async () => { h.store.setState({ pendingMoments: [{ clientId: 'p1', taps: [{ x: 0.1, y: 0.2 }], contextKey: null }] } as never); });
    const pill = r.root.findAll((n) => n.type === GlassPanel && n.props.testID === 'pending-pill');
    expect(pill).toHaveLength(1);
    expect(pill[0].props.kind).toBe('button');
    expect(texts(pill[0])).toContain(he('archive.pendingRow'));
  });

  it('a moment whose points are gone has a faint pebble in the list (finding 26)', async () => {
    const { r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('b', at(0, 9, 12), [])]);
    const pebbles = any(r.root, 'row-pebble').map((n) => flat(n).opacity);
    expect(pebbles.filter((o) => o === 0.4)).toHaveLength(1);
  });
});

describe('archive: the 7-day tab, the prototype\'s measures (finding 25)', () => {
  const week = () => archive([
    moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]),
    moment('b', at(2, 9, 12), [{ x: -0.3, y: -0.2 }]),
    moment('old', at(9, 9, 0), [{ x: 0.9, y: 0.9 }]),
  ]);

  it('an empty day\'s ring is the third text colour, the count of sets is 20, the two tiles under the map stand 14 apart', async () => {
    const { r } = await week();
    await press(r.root, '7 ימים');
    expect(flat(any(r.root, 'week-empty')[0])).toMatchObject({ borderColor: rgba(themes.night.text3) });
    expect(flat(any(r.root, 'sets-count')[0])).toMatchObject({ fontSize: pm.n20, lineHeight: pm.n24 });
    expect(flat(any(r.root, 'week-tiles')[0])).toMatchObject({ gap: WEEK_TILES_GAP });
    expect(WEEK_TILES_GAP).toBe(14);
  });

  it('the first week: its sentence stands 40 under the days (L568)', async () => {
    const { r } = await archive([moment('a', at(0, 12, 40), [{ x: 0.5, y: 0.4 }]), moment('b', at(2, 9, 12), [{ x: -0.3, y: -0.2 }])]);
    await press(r.root, '7 ימים');
    expect(flat(any(r.root, 'week-few')[0])).toMatchObject({ marginTop: space.s40 });
    expect(space.s40).toBe(40);
  });

  it('"today" is on the 600 face, the other days on the 400 face', async () => {
    const { r } = await week();
    await press(r.root, '7 ימים');
    const days = any(r.root, 'week-days')[0].findAllByType(Text);
    const today = days.find((n) => ([] as unknown[]).concat(n.props.children).join('') === he('archive.today'));
    expect(today).toBeTruthy();
    expect(flat(today!)).toMatchObject(fontStyleFor('caption', PEBBLE.typography.extra.weight600).style);
  });
});

const view = (over: Partial<MomentViewProps> = {}): MomentViewProps => ({
  summary: { momentId: 'a', kind: 'set', createdAt: at(1, 18, 5), endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: 'resting', plan: null, answers: { fit: null, reasons: [], howNow: null } },
  view: 'ready', detail: null, playingFromIt: false, now: NOW, onWhy: jest.fn(), onDelete: jest.fn(), ...over,
});

describe('the moment sheet (L644)', () => {
  it('"סט חדש מהרגע הזה" is the one solid button and "שיתוף הרגע" is glass (finding 6)', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view({ onRetune: jest.fn(), onShare: jest.fn() })} />);
    const solid = r.root.findAll((n) => n.type === PrimaryButton);
    expect(solid).toHaveLength(1);
    expect(solid[0].props.testID).toBe('moment-retune');
    expect(solid[0].props.label).toBe(he('moment.retune'));
    expect(byTestId(r.root, 'moment-share')).toHaveLength(1);
  });

  it('"סגירה" and "מחיקת הרגע" are underlined links and the head has no cross of its own (finding 23)', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view()} />);
    for (const label of [he('common.close'), he('moment.delete')]) {
      const words = r.root.findAllByType(Text).filter((n) => ([] as unknown[]).concat(n.props.children).join('') === label);
      expect(words).toHaveLength(1);
      expect(flat(words[0])).toMatchObject({ textDecorationLine: 'underline' });
    }
    expect(byTestId(r.root, 'sheet-close')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-close')).toHaveLength(1);
  });

  it('gone: one way to close, the glass "סגירה" as GONE() draws it (L430): no cross, no second link (UI-1024)', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view({ view: 'gone' })} />);
    expect(byTestId(r.root, 'moment-close')).toHaveLength(1);
    expect(byTestId(r.root, 'sheet-close')).toHaveLength(0);
    expect(byTestId(r.root, 'moment-delete')).toHaveLength(0);
  });

  it('error: "try again" and the same one close', async () => {
    const h = await harness();
    const r = await h.mount(<MomentSheetView {...view({ view: 'error', onRetry: jest.fn() })} />);
    expect(byTestId(r.root, 'moment-close')).toHaveLength(1);
    expect(byTestId(r.root, 'moment-retry')).toHaveLength(1);
    expect(byTestId(r.root, 'sheet-close')).toHaveLength(0);
  });

  it('a moment without points: a faint 84 pebble and no new-set button (finding 26)', async () => {
    const h = await harness();
    const base = view().summary!;
    const r = await h.mount(<MomentSheetView {...view({ summary: { ...base, taps: [] }, onRetune: jest.fn() })} />);
    const pebble = any(r.root, 'moment-pebble')[0];
    expect(flat(pebble)).toMatchObject({ width: 84, height: 84, opacity: 0.4 });
    expect(r.root.findAll((n) => n.type === PrimaryButton)).toHaveLength(0);
  });
});
