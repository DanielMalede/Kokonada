// MB-660: the mini player says why the music is not playing (prototype MST :928, its place in MINI :440). The three states the prototype
// names keep its words; an outside pause has none there, so it takes the short opening of the playing screen's own note (L538).
// The state's words stand where the artist does and are never cut; the button is "play" and goes on (STOP :925).
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts, byTestId, type R } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { GlassScrollView } from '../../../../design/pg/glass/GlassScrollView';
import type { ExtKind, PlayIssue } from '../../../../state/v3/playNote';
import { ArchiveScreen } from '../../../P8/v3/ArchiveScreen';
import { boardLayout, type BoardInput } from '../boardLayout';
import { MiniPlayer } from '../MiniPlayer';
import { SessionScreen } from '../SessionScreen';

const host = (r: R, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const labels = (r: R) => r.root.findAll((n) => typeof n.type === 'string' && !!n.props.accessibilityLabel).map((n) => n.props.accessibilityLabel);
const LONG = 'A Very Long Title That Would Never Fit on One Line of a Small Phone';

async function mini(issue: PlayIssue | null, ext: ExtKind | null = null, o: { en?: boolean; scale?: number; nav?: number; title?: string; el?: React.ReactElement } = {}) {
  const h = await harness();
  if (o.en) await h.s().setLang('en');
  await h.toPlaying();
  await act(() => h.store.setState((s) => ({
    tracks: s.tracks.map((t) => ({ ...t, title: o.title ?? 'Slow Water', artist: 'Mira Lund' })), playIssue: issue, extKind: ext, player: { ...s.player, playing: issue !== 'ext' && issue !== 'fail' && issue !== 'spclosed' },
  } as never)));
  const nav = o.nav ?? 24;
  const insets = { top: 24, bottom: nav, start: 0, end: 0, keyboard: 0 };
  const at = h.s(); // the actions a screen holds are those of its first drawing
  const r = await h.mount(
    <SystemInsetsContext.Provider value={insets}>
      <PGProvider theme="night" direction={o.en ? 'ltr' : 'rtl'} fontScale={o.scale ?? 1}>{o.el ?? <MiniPlayer />}</PGProvider>
    </SystemInsetsContext.Provider>);
  await flush();
  // The notes are the store's own to tell; the one under test is put back after anything the mounting changed.
  await act(() => h.store.setState({ playIssue: issue, extKind: ext } as never));
  return { h, r, at };
}

const WORDS: Array<[string, PlayIssue, ExtKind | null, string, string]> = [
  ['another device', 'device', null, 'מנגנת במכשיר אחר · לנגן כאן', 'Playing on another device · Play here'],
  ['Spotify closed', 'spclosed', null, 'Spotify נסגרה · לפתוח שוב', 'Spotify closed · Open again'],
  ['a song that did not start', 'fail', null, 'הנגינה נעצרה', 'Playback stopped'],
  ['a call', 'ext', 'call', 'המוזיקה נעצרה: שיחה', 'The music stopped: a call'],
  ['headphones out', 'ext', 'ear', 'המוזיקה נעצרה: האוזניות נותקו', 'The music stopped: headphones unplugged'],
  ['another app', 'ext', 'app', 'המוזיקה נעצרה: אפליקציה אחרת', 'The music stopped: another app'],
  ['outside Kokonada, no more known', 'ext', 'out', 'המוזיקה נעצרה מחוץ ל-Kokonada', 'The music was stopped outside Kokonada'],
];

describe.each(WORDS)('%s', (_n, issue, ext, he, en) => {
  it.each([['he', he], ['en', en]] as const)('%s: its words in the artist\'s place, in the label too, and the button plays', async (lang, words) => {
    const { r, at } = await mini(issue, ext, { en: lang === 'en' });
    expect(texts(r.root)).toContain('Slow Water');
    expect(texts(r.root)).toContain(words);
    expect(texts(r.root)).not.toContain('Mira Lund');
    expect(labels(r)).toContain(`Slow Water, ${words}`);
    const play = byTestId(r.root, 'mini-play')[0];
    expect(play.props.accessibilityLabel).toBe(lang === 'he' ? 'ניגון' : 'Play');
    const resume = jest.spyOn(at, 'resume').mockResolvedValue(undefined);
    const pause = jest.spyOn(at, 'pause').mockResolvedValue(undefined);
    await act(() => byTestId(r.root, 'mini-play')[0].props.onPress());
    expect([resume.mock.calls.length, pause.mock.calls.length]).toEqual([1, 0]);
  });
});

it.each([[null, null], ['buffer', null], ['source', null]] as Array<[PlayIssue | null, null]>)('the music is on or on its way (%s): the artist, as in the prototype', async (issue) => {
  const { r } = await mini(issue);
  expect(texts(r.root)).toContain('Mira Lund');
  expect(byTestId(r.root, 'mini-play')[0].props.accessibilityLabel).toBe('השהיה');
});

describe('200% text', () => {
  it('the state\'s words stand alone and whole; the title is in the label. With no state the title keeps to one line', async () => {
    const { r } = await mini('device', null, { scale: 2, title: LONG });
    expect(texts(r.root)).toContain('מנגנת במכשיר אחר · לנגן כאן');
    expect(texts(r.root)).not.toContain(LONG);
    expect(labels(r)).toContain(`${LONG}, מנגנת במכשיר אחר · לנגן כאן`);
    expect(host(r, 'mini-state')[0].props.numberOfLines).toBeUndefined();
    const ok = await mini(null, null, { scale: 2, title: LONG });
    expect(host(ok.r, 'mini-title')[0].props.numberOfLines).toBe(1);
  });
});

/** The layout a phone would report for the row. */
const grow = (r: R, height: number) => act(() => host(r, 'mini-row')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 324, height } } }));
const bottomOf = (r: R, id: string) => StyleSheet.flatten(host(r, id)[0].props.style).bottom;

describe('a mini player that grew with the text pushes what stands on it', () => {
  it.each([24, 48])('the board\'s button rises by as much, and comes back (navigation bar %s)', async (nav) => {
    const { h, r } = await mini('device', null, { nav, el: <SessionScreen /> });
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    const base = nav === 48 ? 210 : 162;
    expect([bottomOf(r, 'mini'), bottomOf(r, 'screen-footer')]).toEqual([nav === 48 ? 134 : 94, base]);
    await grow(r, 80);
    expect([bottomOf(r, 'mini'), bottomOf(r, 'screen-footer')]).toEqual([nav === 48 ? 134 : 94, base + 22]);
    await grow(r, 48);
    expect(bottomOf(r, 'screen-footer')).toBe(base);
  });
  it('a list behind it ends higher', async () => {
    const { r } = await mini('device', null, { el: <ArchiveScreen /> });
    const end = () => StyleSheet.flatten(r.root.findByType(GlassScrollView).props.style).marginBottom;
    expect(end()).toBe(156);
    await grow(r, 80);
    expect(end()).toBe(178);
  });
});

// The two phones, both navigation bars. Heights: two 12 sp lines at line 1.25 (24 sp at 200%), the longest words at the narrowest width.
const frame = (width: number, height: number): BoardInput => ({
  width, height, insetTop: 24, mini: true, ctxHeight: 48, ctaHeight: 50,
  pebble: { cx: width / 2, cy: 400 * height / 844, r: 124 * Math.min(width / 390, height / 844) },
});
describe.each([['384x832', frame(384, 832)], ['360x640', frame(360, 640)]] as const)('%s', (_n, f) => {
  it.each([[24, 58, 50], [48, 58, 50], [24, 62, 64], [48, 62, 64], [24, 60, 98], [48, 60, 98]])('navigation bar %s, mini %s high, button %s high: apart, and the pebble\'s upper half is free', (navBottom, miniHeight, ctaHeight) => {
    const l = boardLayout({ ...f, navBottom, miniHeight, ctaHeight });
    expect(l.ctaBottom).toBeGreaterThanOrEqual(l.miniBottom + miniHeight);
    expect(f.height - l.ctaBottom - ctaHeight).toBeGreaterThan(f.pebble.cy);
  });
});
