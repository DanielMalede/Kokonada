// Spotify's rule for its logo: clear space of at least half the logo's (the icon's) height on every side, away from a picture, a word or an
// edge. Read from what the screens render: the cover card (natural, scaled, ended), the playing page with the cover hidden, the track sheet's
// chip, the inline mark and the moment sheet's "what played" header.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ArtCard } from '../PlayingParts';
import { PlayingScreen } from '../PlayingScreen';
import { LOGO_MIN_H, SpotifyMark } from '../SpotifyMark';
import { playingLayout, type PlayingIn } from '../playingLayout';
import { MomentSheetView, type MomentViewProps } from '../../../P8/v3/MomentSheet';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const one = (root: any, id: string) => { const f = host(root, id); if (f.length !== 1) throw new Error(`expected one ${id}, found ${f.length}`); return f[0]; };
const style = (n: any) => StyleSheet.flatten(n.props.style) ?? {};
const hostParent = (n: any) => { let p = n.parent; while (p && typeof p.type !== 'string') p = p.parent; return p; };
const clearOf = (logo: any) => (style(logo).height as number) / 2;

const track = { uri: 'spotify:track:abc', title: 'Song', artist: 'Artist' };
const fitted = (over: Partial<PlayingIn>) => playingLayout({ width: 411, height: 891, navBottom: 24, fontScale: 0.8, ended: false, offer: false, note: false, noticeChars: 56, bannerUp: false, asking: false, endSet: true, titleLines: 2, ...over }).cover;

describe('the cover card: the cover starts clear of the logo', () => {
  it.each([
    ['whole (no fit)', false, undefined],
    ['whole (a tall phone)', false, fitted({ height: 1100 })],
    ['the owner\'s phone', false, fitted({})],
    ['a small card', false, fitted({ width: 360, height: 832, fontScale: 1 })],
    ['ended, whole', true, undefined],
    ['ended, scaled', true, fitted({ ended: true, endSet: false, height: 832 })],
  ] as const)('%s', async (_n, ended, cardFit) => {
    expect(cardFit?.hidden).not.toBe(true);
    const h = await harness();
    const r = await h.mount(<ArtCard track={track} ended={ended} cardFit={cardFit} />);
    const logo = one(r.root, 'spotify-logo');
    const top = style(hostParent(logo)).top as number;
    const coverTop = style(one(r.root, 'art-card')).paddingTop as number;
    expect(coverTop - (top + (style(logo).height as number))).toBeGreaterThanOrEqual(clearOf(logo));
    expect(top).toBeGreaterThanOrEqual(clearOf(logo));
    expect(style(hostParent(logo)).right).toBeGreaterThanOrEqual(clearOf(logo));
  });
});

// The cover is hidden when there is no room for it (under .3 of its size); the title and artist on the page stay Spotify's, so the logo stays too.
describe('the playing page with the cover hidden', () => {
  async function page(width: number, height: number, ended = false) {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width, height, scale: 2, fontScale: 1 });
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    if (ended) await act(() => h.s().endSet('user_stopped'));
    return { r, spy };
  }

  it.each([['playing', false], ['the set ended', true]] as const)('%s: one full logo, in the title row over OPEN SPOTIFY, half its height clear of the words and the pill', async (_n, ended) => {
    const { r, spy } = await page(360, 640, ended);
    try {
      expect(host(r.root, 'art-card')).toHaveLength(0);
      expect(host(r.root, 'spotify-logo')).toHaveLength(1);
      const row = one(r.root, 'title-row');
      const logo = one(row, 'spotify-logo');
      expect(style(logo).height).toBeGreaterThanOrEqual(LOGO_MIN_H);
      const column = hostParent(logo);
      expect(column.props.testID).toBe('title-mark');
      expect(one(column, 'spotify-open')).toBeTruthy();
      expect(style(column).gap).toBeGreaterThanOrEqual(clearOf(logo));
      expect(style(row).gap).toBeGreaterThanOrEqual(clearOf(logo));
    } finally { spy.mockRestore(); }
  });

  it('with the cover on the page the logo is on the card alone', async () => {
    const { r, spy } = await page(411, 1000);
    try {
      expect(host(one(r.root, 'art-card'), 'spotify-logo')).toHaveLength(1);
      expect(host(r.root, 'spotify-logo')).toHaveLength(1);
      expect(host(r.root, 'title-mark')).toHaveLength(0);
    } finally { spy.mockRestore(); }
  });
});

describe('the other places that draw the full logo', () => {
  it('the track sheet\'s chip: the plate\'s edge is clear of the logo on every side', async () => {
    const h = await harness();
    const r = await h.mount(<SpotifyMark uri={null} />);
    const clear = clearOf(one(r.root, 'spotify-logo'));
    const chip = style(one(r.root, 'spotify-chip'));
    expect(chip.padding).toBeGreaterThanOrEqual(clear);
  });

  it('the inline mark: the words are clear of the logo', async () => {
    const h = await harness();
    const r = await h.mount(<SpotifyMark uri={null} variant="inline" />);
    expect(style(one(r.root, 'spotify-mark')).gap).toBeGreaterThanOrEqual(clearOf(one(r.root, 'spotify-logo')));
  });

  it('the moment sheet\'s "what played": the header\'s words beside the logo and the list under it (a cover, a title of two lines) are clear of it', async () => {
    const h = await harness();
    const at = new Date(2026, 11, 22, 18, 5).toISOString();
    const summary = { momentId: 'a', kind: 'set' as const, createdAt: at, endedAt: null, taps: [{ x: 0.4, y: -0.4 }], contextKey: 'resting' as const, plan: null, answers: { fit: null, reasons: [], howNow: null } };
    const detail = { ...summary, trail: [], tracks: [{ id: 'abc123' }], tracksExpired: false };
    const props: MomentViewProps = { summary, view: 'ready', detail, playingFromIt: false, now: new Date(2026, 11, 23, 14, 20), onWhy: jest.fn(), onDelete: jest.fn() };
    const r = await h.mount(<MomentSheetView {...props} />);
    const logo = one(r.root, 'spotify-logo');
    const header = style(hostParent(logo));
    expect(header.gap).toBeGreaterThanOrEqual(clearOf(logo));
    expect(header.marginBottom).toBeGreaterThanOrEqual(clearOf(logo));
  });
});
