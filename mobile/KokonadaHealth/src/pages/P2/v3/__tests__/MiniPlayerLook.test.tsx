// L2 F4 and F13 (prototype MINI :440, .art :66, .spico :180, .mini :64-65, MST :928, STOP :925): the mini player carries the track's
// cover (38, corner 4, drawn whole), Spotify's mark and a 24 play glyph; it stays after the set has ended, with the line "הסט הסתיים".
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts, byTestId, type R } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { PGGlyph } from '../../../../design/pg/components/PGGlyph';
import { ART_PLACEHOLDER } from '../../../P3/v3/PlayingParts';
import { MiniPlayer } from '../MiniPlayer';
import { SessionScreen } from '../SessionScreen';

const ART = 'https://i.scdn.co/image/ab67616d00001e02aaaa';
const COVER = 38; // .art :66
const COVER_CORNER = 4; // .art :66
const GLYPH = 24; // MINI :440: the 28 glyph replaced by 24
const SPOTIFY_MIN_H = 20; // Spotify's rule: the full logo is never under 70 wide, so never under 20 high

const host = (r: R, id: string) => r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const flat = (n: { props: { style?: unknown } }) => StyleSheet.flatten(n.props.style as never) as Record<string, unknown>;

async function mini(o: { art?: string | null; phase?: 'playing' | 'ended'; scale?: number; issue?: 'device' | null } = {}) {
  const h = await harness();
  await h.toPlaying();
  await act(() => h.store.setState((s) => ({
    set: { ...s.set, phase: o.phase ?? 'playing' },
    tracks: s.tracks.map((t) => ({ ...t, title: 'Slow Water', artist: 'Mira Lund', art: o.art === undefined ? ART : o.art })),
    playIssue: o.issue ?? null,
  } as never)));
  const at = h.s();
  const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={o.scale ?? 1}><MiniPlayer /></PGProvider>);
  await flush();
  await act(() => h.store.setState({ playIssue: o.issue ?? null } as never));
  return { h, r, at };
}

describe('the cover, the mark and the glyph', () => {
  it('the cover is 38 with a 4 corner, Spotify\'s own picture drawn whole', async () => {
    const { r } = await mini();
    const box = host(r, 'mini-art')[0];
    expect(flat(box)).toMatchObject({ width: COVER, height: COVER, borderRadius: COVER_CORNER, overflow: 'hidden' });
    const img = host(r, 'mini-art-image')[0];
    expect(img.props.source).toEqual({ uri: ART });
    expect(img.props.resizeMode).toBe('contain'); // never cropped
    expect(img.props.accessibilityIgnoresInvertColors).toBe(true);
  });
  it('no cover (or one that is not Spotify\'s): a calm placeholder, no picture at all', async () => {
    for (const art of [null, 'http://i.scdn.co/image/x', 'https://evil.example/x.png']) {
      const { r } = await mini({ art });
      expect(flat(host(r, 'mini-art')[0])).toMatchObject({ width: COVER, height: COVER, backgroundColor: ART_PLACEHOLDER });
      expect(host(r, 'mini-art-image')).toHaveLength(0);
    }
  });
  it('Spotify\'s mark stands beside the cover, never on it, whole and at least as high as its rule asks', async () => {
    const { r } = await mini();
    const logo = host(r, 'spotify-logo')[0];
    expect(logo).toBeDefined();
    expect(host(r, 'mini-art')[0].findAll((n) => n.props.testID === 'spotify-logo')).toHaveLength(0);
    expect(logo.props.resizeMode).toBe('contain');
    expect(flat(logo).height as number).toBeGreaterThanOrEqual(SPOTIFY_MIN_H);
    expect(flat(logo).tintColor).toBeUndefined(); // never recoloured
  });
  it('the order of the row: the cover, the mark, the words, the button', async () => {
    const { r } = await mini();
    const order = r.root.findAll((n) => ['mini-art', 'spotify-logo', 'mini-title', 'mini-play'].includes(n.props.testID) && typeof n.type === 'string').map((n) => n.props.testID);
    expect(order).toEqual(['mini-art', 'spotify-logo', 'mini-title', 'mini-play']);
  });
  it('the play and pause glyph is 24', async () => {
    for (const playing of [true, false]) {
      const { h, r } = await mini();
      await act(() => h.store.setState((s) => ({ player: { ...s.player, playing } } as never)));
      const glyph = byTestId(r.root, 'mini-play')[0].findAllByType(PGGlyph)[0];
      expect(glyph.props.sizeDp).toBe(GLYPH);
      expect(glyph.props.name).toBe(playing ? 'pause' : 'play');
    }
  });
  it('at 200% text the words keep the room: the cover leaves, the mark stays', async () => {
    const { r } = await mini({ scale: 2, issue: 'device' });
    expect(host(r, 'mini-art')).toHaveLength(0);
    expect(host(r, 'spotify-logo')).toHaveLength(1);
    expect(texts(r.root)).toContain('מנגנת במכשיר אחר · לנגן כאן');
  });
});

describe('after the set has ended (MST :928, STOP :925)', () => {
  it('the mini player stays, with "הסט הסתיים" in the artist\'s place, and the button is "play"', async () => {
    const { r } = await mini({ phase: 'ended' });
    expect(host(r, 'mini')).toHaveLength(1);
    expect(texts(r.root)).toContain('הסט הסתיים');
    expect(texts(r.root)).not.toContain('Mira Lund');
    expect(byTestId(r.root, 'mini-play')[0].props.accessibilityLabel).toBe('ניגון');
  });
  it('after a real end of the set (the store\'s endSet) the button is "play" and does not resume', async () => {
    const h = await harness();
    await h.toPlaying();
    await h.s().endSet('user_stopped');
    await flush();
    expect(h.s().set.phase).toBe('ended');
    const at = h.s();
    const resume = jest.spyOn(at, 'resume').mockResolvedValue(undefined);
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={1}><MiniPlayer /></PGProvider>);
    await flush();
    expect(host(r, 'mini')).toHaveLength(1);
    expect(byTestId(r.root, 'mini-play')[0].props.accessibilityLabel).toBe('ניגון');
    await act(() => byTestId(r.root, 'mini-play')[0].props.onPress());
    expect(resume).not.toHaveBeenCalled();
  });
  it('in English too', async () => {
    const h = await harness();
    await h.s().setLang('en');
    await h.toPlaying();
    await act(() => h.store.setState((s) => ({ set: { ...s.set, phase: 'ended' } } as never)));
    const r = await h.mount(<PGProvider theme="night" direction="ltr" fontScale={1}><MiniPlayer /></PGProvider>);
    await flush();
    expect(texts(r.root)).toContain('The set has ended');
  });
  it('a press on the words opens the playing screen, where the end card is', async () => {
    const { h, r } = await mini({ phase: 'ended' });
    await act(() => h.s().go('session'));
    const words = r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.includes('הסט הסתיים') && n.props.onPress)[0];
    await act(() => words.props.onPress());
    expect(h.s().screen).toBe('playing');
  });
  it('the button does not start a finished set again: it opens the playing screen as well', async () => {
    const { h, at, r } = await mini({ phase: 'ended' });
    const resume = jest.spyOn(at, 'resume').mockResolvedValue(undefined);
    await act(() => h.s().go('session'));
    await act(() => byTestId(r.root, 'mini-play')[0].props.onPress());
    expect(resume).not.toHaveBeenCalled();
    expect(h.s().screen).toBe('playing');
  });
  it('with no set at all nothing is drawn', async () => {
    const h = await harness();
    const r = await h.mount(<MiniPlayer />);
    expect(host(r, 'mini')).toHaveLength(0);
  });
  it('on the board the button stands over it, as with a set that plays', async () => {
    const footerBottom = async (phase: 'idle' | 'playing' | 'ended') => {
      const h = await harness();
      await h.toPlaying();
      await act(() => h.store.setState((s) => ({ set: { ...s.set, phase } } as never)));
      const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={1}><SessionScreen /></PGProvider>);
      await flush();
      return { mini: host(r, 'mini').length, bottom: flat(host(r, 'screen-footer')[0]).bottom };
    };
    const idle = await footerBottom('idle');
    const playing = await footerBottom('playing');
    const ended = await footerBottom('ended');
    expect(idle.mini).toBe(0);
    expect(ended.mini).toBe(1);
    expect(ended.bottom).toBe(playing.bottom);
    expect(ended.bottom).not.toBe(idle.bottom);
  });
});

// UI-1137 (Spotify's rule: the title and cover come with a link back): a press on the mark itself opens the song in Spotify, the rest of the row
// still opens the playing screen, and the play button is its own.
describe('the mark is the link back', () => {
  const URI = 'spotify:track:abc123';
  async function withUri(installed?: boolean) {
    const h = await harness({ installed });
    await h.toPlaying();
    await act(() => h.store.setState((s) => ({ tracks: s.tracks.map((t) => ({ ...t, uri: URI, title: 'Slow Water' })) } as never)));
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={1}><MiniPlayer /></PGProvider>);
    await flush();
    await act(() => h.s().go('session'));
    return { h, r };
  }
  const link = (r: R) => byTestId(r.root, 'mini-spotify')[0];

  it('opens the song in Spotify, and not the playing screen', async () => {
    const { h, r } = await withUri();
    expect(link(r).props.accessibilityRole).toBe('button');
    await act(() => link(r).props.onPress());
    expect(h.device.sp.opened).toEqual([URI]);
    expect(h.s().screen).toBe('session');
  });
  it('has its own name, apart from the row\'s and the play button\'s', async () => {
    const { r } = await withUri();
    expect(link(r).props.accessibilityLabel).toBe('OPEN SPOTIFY, Slow Water');
    const names = r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.onPress).map((n) => n.props.accessibilityLabel);
    expect(new Set(names).size).toBe(names.length);
  });
  it('is a target of its own height and does not take the row\'s width or the play button', async () => {
    const { r } = await withUri();
    const s = flat(link(r));
    expect(s.minHeight).toBeGreaterThanOrEqual(48);
    expect(s.flex).toBeUndefined();
    expect(byTestId(r.root, 'mini-play')).toHaveLength(1);
  });
  it('Spotify missing: it says GET SPOTIFY FREE', async () => {
    const { r } = await withUri(false);
    expect(link(r).props.accessibilityLabel).toBe('GET SPOTIFY FREE, Slow Water');
  });
  it('a song with no Spotify address: the mark is only a picture, no dead button', async () => {
    const h = await harness();
    await h.toPlaying();
    await act(() => h.store.setState((s) => ({ tracks: s.tracks.map((t) => ({ ...t, uri: 'not-a-spotify-item' })) } as never)));
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={1}><MiniPlayer /></PGProvider>);
    await flush();
    expect(byTestId(r.root, 'mini-spotify')).toHaveLength(0);
    expect(host(r, 'spotify-logo')).toHaveLength(1);
  });
});

