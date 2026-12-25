// UI-1131 (A11Y-10): the voice text is a heading unless it says otherwise, so each page line is decided here: a page title is a heading (also
// when it is a live line or drawn with PGText), a mood word, a body sentence or a status line is not, and a card has at most one heading.
import React from 'react';
import { Text } from 'react-native';
import { act, byTestId, press, type Node } from './__fixtures__/rt';
import { harness, flush } from './__fixtures__/harness';
import { PebbleRoot } from '../../../navigation/v3/PebbleRoot';
import { OnboardingScreen } from '../../../pages/P10/v3/OnboardingScreen';
import { ArchiveScreen } from '../../../pages/P8/v3/ArchiveScreen';
import { PGProvider } from '../../../design/pg/theme/PGProvider';
import { ReceiptScreen } from '../../../pages/P4/v3/ReceiptScreen';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { t } from '../../../i18n/v3/t';
import type { MomentDetail } from '../../../net/wire';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const words = (root: Node, text: string) => root.findAllByType(Text).filter((n) => ([] as unknown[]).concat(n.props.children).join('') === text);
const heading = (root: Node, text: string) => {
  const found = words(root, text);
  expect(found.length).toBeGreaterThan(0);
  return found.map((n) => n.props.accessibilityRole);
};
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();
const seed = (id: string, createdAt: string, taps: Array<{ x: number; y: number }>): MomentDetail & { learnRows: number } => ({
  momentId: id, kind: 'set', createdAt, endedAt: null, taps, contextKey: 'walking', plan: null,
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
});

describe('headings: the page titles', () => {
  it('onboarding: its line is live and still a heading', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    expect(heading(r.root, he('onb.0'))).toContain('header');
  });

  it('the board: the live title is a heading, the mood word on the pebble is not', async () => {
    const h = await harness();
    h.s().go('session');
    const taps = [{ x: 0.3, y: -0.4 }];
    h.s().tapPlate(taps[0]);
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(heading(r.root, he('session.title.now'))).toContain('header');
    expect(heading(r.root, he(`mood.${moodAnchorOf(taps)}` as Parameters<typeof t>[0]))).not.toContain('header');
  });

  it('body: the page title "גוף" is a heading (it is drawn with PGText); the sentence about the body and "no recent reading" are not', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'health_connect', sampleAt: iso(60_000) }, restingHr: null };
    h.s().go('body');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(heading(r.root, he('bodyScr.title'))).toContain('header');
    expect(heading(r.root, he('bodyScr.head.quiet'))).not.toContain('header');
    const none = await harness({ granted: true });
    none.s().go('body');
    const empty = await none.mount(<PebbleRoot />);
    await flush();
    expect(heading(empty.root, he('bodyScr.noReading'))).not.toContain('header');
  });

  it('archive: the title is a heading; the sentences of the week are not', async () => {
    const h = await harness({ granted: true });
    // The oldest moment must be 6 days back: with less the page is in its first week and draws the "few" view, which has no sentence beside the map (archiveModel.isFirstWeek).
    const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString();
    h.srv.moments.push(seed('a', day(0), [{ x: 0.5, y: 0.4 }]), seed('b', day(1), [{ x: 0.4, y: 0.3 }]), seed('c', day(2), [{ x: 0.2, y: 0.2 }]), seed('d', day(6), [{ x: 0.3, y: 0.3 }]));
    const r = await h.mount(<ArchiveScreen />);
    await flush();
    expect(heading(r.root, he('archive.tab'))).toContain('header');
    await press(r.root, '7 ימים');
    const sentence = [he('archive.sum.pleasant'), he('archive.sum.unpleasant'), he('archive.sum.few')].flatMap((s) => words(r.root, s));
    expect(sentence.length).toBeGreaterThan(0);
    expect(sentence.filter((n) => n.props.accessibilityRole === 'header')).toEqual([]);
  });

  it('the receipt: "למה זה התנגן" is a heading and its one sentence in the card is not', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push(seed('mx', '2026-12-17T10:00:00.000Z', [{ x: 0.3, y: -0.4 }]) as never);
    const r = await h.mount(<PGProvider theme="night" direction="rtl"><ReceiptScreen /></PGProvider>);
    await act(() => h.s().openReceipt('mx', 'archive'));
    await flush();
    expect(heading(r.root, he('rcpt.title'))).toContain('header');
    const card = r.root.findAll((n) => n.props.testID === 'rcpt-head')[0];
    expect(card.findAllByType(Text).filter((n) => n.props.accessibilityRole === 'header')).toEqual([]);
  });

  it('the Spotify sheet: "עוברים ל-Spotify" is a status line, not a heading', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.s().go('connect');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    const sheet = r.root.findAll((n) => n.props.testID === 'spotify-sheet')[0];
    expect(heading(sheet, he('spotify.going'))).not.toContain('header');
  });
});
