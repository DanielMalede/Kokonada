// The playing screen against the prototype (V.playing, prototype.html L535; reference render playing.json at 390 by 844):
// the order of its parts, the sizes of the card, the transport and the steering pill, drawn icons instead of text characters,
// the cover shown only when Spotify's own picture is there, and what each state replaces. Hebrew and English.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, byTestId, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';
import { minutesLeft, artOf, coverRadius } from '../PlayingParts';
import { LOGO_ROOM } from '../playingLayout';
import { SpotifyLogo } from '../SpotifyMark';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { space } from '../../../../app/theme/pebble';
import { pm } from '../../../pageMetrics';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const one = (root: any, id: string) => { const f = host(root, id); if (f.length !== 1) throw new Error(`expected one ${id}, found ${f.length}`); return f[0]; };
const style = (n: any) => StyleSheet.flatten(n.props.style) ?? {};
const order = (root: any, ids: string[]) => {
  const seen: string[] = [];
  root.findAll((n: any) => { if (typeof n.type === 'string' && ids.includes(n.props.testID) && !seen.includes(n.props.testID)) seen.push(n.props.testID); return false; });
  return seen;
};

/** The prototype's reference render is 390 by 844 at normal text; jest's own window is 750 wide at 200% (the large-text layout). */
const REF = { width: 390, height: 844, scale: 2, fontScale: 1 };
async function playing(lang: 'he' | 'en' = 'he', clock: { positionMs: number; durationMs: number } | null = null) {
  const h = await harness({ granted: true });
  h.player.clock = clock;
  if (lang === 'en') h.s().setLang('en');
  await h.toPlaying();
  const r = await h.mount(<PlayingScreen />);
  return { h, r };
}

describe('playing: the prototype\'s layout', () => {
  it.each(['he', 'en'] as const)('%s: top row, card, title, progress, transport, steering, why row, up next, in that order', async (lang) => {
    const { r } = await playing(lang);
    expect(order(r.root, ['play-top', 'art-card', 'title-row', 'progress', 'transport-row', 'steer', 'why-row', 'upnext-open'])).toEqual(
      ['play-top', 'art-card', 'title-row', 'progress', 'transport-row', 'steer', 'why-row', 'upnext-open']);
    expect(order(r.root, ['back-to-board', 'minutes-left', 'avatar'])).toEqual(['back-to-board', 'minutes-left', 'avatar']);
  });

  it('the card is Spotify\'s near-black with 26dp corners; the cover square is inside it and the logo is outside the square', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue(REF);
    try {
      const { r } = await playing();
      const card = style(one(r.root, 'art-card'));
      expect(card).toMatchObject({ backgroundColor: PEBBLE.constant.spotifyPlate.hex, borderRadius: pm.n26 });
      // L535: 40 over, 40 in, 20 under at the card's own size. With the AI notice (DEC-216) the room on 844 is less than that, so the card is
      // scaled whole (its paddings by one scale, the cover starting under the logo), never made bigger than its own size (playingLayout).
      const k = card.paddingHorizontal / space.s40;
      expect(k).toBeGreaterThan(0.3);
      expect(k).toBeLessThanOrEqual(1);
      expect(card.paddingBottom).toBeCloseTo(space.s20 * k, 5);
      expect(card.paddingTop).toBeCloseTo(Math.max(space.s40 * k, LOGO_ROOM), 5);
      // Spotify's rule for the cover's corner: 4dp under 600dp wide (this window is 390), 8dp from 600.
      expect(style(one(r.root, 'art'))).toMatchObject({ aspectRatio: 1, borderRadius: coverRadius(REF.width), overflow: 'hidden' });
      const art = one(r.root, 'art');
      expect(art.findAll((n: any) => n.props.testID === 'spotify-logo')).toHaveLength(0);
      expect(host(one(r.root, 'art-card'), 'spotify-logo')).toHaveLength(1);
    } finally { spy.mockRestore(); }
  });

  it('the cover\'s corner is Spotify\'s: 4dp under 600dp wide, 8dp from 600dp', async () => {
    expect([coverRadius(360), coverRadius(599)]).toEqual([4, 4]);
    expect([coverRadius(600), coverRadius(840)]).toEqual([8, 8]);
    const RN = require('react-native');
    const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    try {
      const { r } = await playing();
      expect(style(one(r.root, 'art')).borderRadius).toBe(4);
    } finally { spy.mockRestore(); }
  });

  it('Spotify\'s logo is never under 70dp wide, whatever height a screen asks for', async () => {
    const { h } = await playing();
    for (const height of [10, 18, 20, 24]) {
      const r = await h.mount(<SpotifyLogo on="dark" height={height} />);
      expect((style(one(r.root, 'spotify-logo')).width as number)).toBeGreaterThanOrEqual(70);
    }
  });

  it('with no cover the square is empty; with Spotify\'s picture it is drawn whole (contain), unaltered, with nothing over it', async () => {
    const { h, r } = await playing();
    expect(host(r.root, 'art-image')).toHaveLength(0);
    expect(artOf({ uri: 'spotify:track:t1', title: 'a', artist: 'b', art: null })).toBeNull();
    await act(() => h.store.setState({ tracks: h.s().tracks.map((t, i) => (i === 0 ? { ...t, art: 'https://i.scdn.co/image/abc' } : t)) as any }));
    const img = one(r.root, 'art-image');
    expect(img.props.source).toEqual({ uri: 'https://i.scdn.co/image/abc' });
    expect(img.props.resizeMode).toBe('contain');
    expect(style(img)).toMatchObject({ width: '100%', height: '100%' });
    expect(img.props.tintColor).toBeUndefined();
    expect(one(r.root, 'art').props.children).toBeTruthy();
    expect(React.Children.count(one(r.root, 'art').props.children)).toBe(1);
  });

  it('the transport is drawn: a 72dp glass play/pause between two 48dp skip buttons, no text characters', async () => {
    const { r } = await playing();
    const sized = (id: string, d: number) => byTestId(r.root, id)[0].findAll((n: any) => typeof n.type === 'string' && style(n).width === d && style(n).height === d).length > 0;
    expect(byTestId(r.root, 'prev')[0].props.accessibilityLabel).toBe('השיר הקודם');
    expect(byTestId(r.root, 'next')[0].props.accessibilityLabel).toBe('השיר הבא');
    expect(byTestId(r.root, 'pp')[0].props.accessibilityLabel).toBe('השהיה');
    expect(sized('pp', 72)).toBe(true); // the glass disc (prototype L539)
    expect(sized('pp', 28)).toBe(true); // the pause glyph
    expect(sized('prev', 26)).toBe(true);
    expect(sized('next', 26)).toBe(true);
    const all = r.root.findAllByType(Text).map((t: any) => [].concat(t.props.children).join(''));
    for (const ch of ['‹‹', '››', '▶', 'II', '⌃']) expect(all).not.toContain(ch);
    expect(style(one(r.root, 'transport-row'))).toMatchObject({ direction: 'ltr', gap: pm.n34 });
  });

  it('the steering is one 56dp pill with two halves; the one asked for shows "from the next track" under it', async () => {
    const { h, r } = await playing();
    expect(host(r.root, 'steer.softer')).toHaveLength(1);
    expect(host(r.root, 'steer.livelier')).toHaveLength(1);
    expect(texts(r.root)).not.toContain('מהשיר הבא');
    await act(() => h.s().steer(-1));
    await flush();
    expect(texts(r.root)).toContain('מהשיר הבא');
    expect(one(r.root, 'steer').props.accessibilityLabel).toBe('לכוון מהשיר הבא');
  });

  it('the clock is Spotify\'s own position and length, read left to right; the minutes left are said', async () => {
    const { r } = await playing('he', { positionMs: 60_000, durationMs: 180_000 });
    expect(texts(r.root)).toContain('נשארו 34 דק׳');
    expect(texts(r.root)).toContain('1:00');
    expect(texts(r.root)).toContain('3:00');
    expect(style(one(r.root, 'progress'))).toMatchObject({ direction: 'ltr', height: 5 });
    expect(style(one(r.root, 'progress-fill')).width).toMatch(/^3[34]\.\d%$/);
  });

  it('with no position or length from Spotify there is no clock and no fill, never a guess', async () => {
    const { r } = await playing('he', null);
    expect(host(r.root, 'clock-elapsed')).toHaveLength(0);
    expect(host(r.root, 'clock-total')).toHaveLength(0);
    expect(style(one(r.root, 'progress-fill')).width).toBe('0.0%');
    expect(host(r.root, 'progress')).toHaveLength(1);
  });

  it('while it plays the clock runs by itself from the last report; paused it stands still', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      const { h, r } = await playing('he', { positionMs: 60_000, durationMs: 180_000 });
      expect(texts(r.root)).toContain('1:00');
      await act(async () => { jest.advanceTimersByTime(5_000); });
      expect(texts(r.root)).toContain('1:05');
      await act(() => h.s().pause());
      await flush();
      const still = texts(r.root);
      await act(async () => { jest.advanceTimersByTime(5_000); });
      expect(texts(r.root)).toBe(still);
    } finally {
      jest.useRealTimers();
    }
  });

  it('the why row carries the sentence of the set and the door to the receipt', async () => {
    const { r } = await playing();
    const row = one(r.root, 'why-row');
    expect(row.props.accessibilityLabel).toBe('למה המוזיקה הזו. הסט נשאר קרוב לנקודה שסימנת.'); // A11Y-11: label, then the sentence
    expect(texts(r.root)).toContain('הסט נשאר קרוב לנקודה שסימנת.');
    expect(host(r.root, 'why-row.chevron')).toHaveLength(1);
    // L540: one line at 14 - the sentence in the second ink, the door in 500 - on 8 / 16 of padding, 48 high at least, 18 dp corners.
    expect(style(one(r.root, 'why-sentence')).fontSize).toBe(14);
    expect(style(one(r.root, 'why-label')).fontSize).toBe(14);
    expect(style(one(r.root, 'why-row'))).toMatchObject({ alignSelf: 'stretch' });
  });
});

describe('playing: what each state replaces', () => {
  it('offline: the progress gives way to the note and the steering to its one line', async () => {
    const { h, r } = await playing();
    await act(() => h.s().setOnline(false));
    expect(host(r.root, 'progress')).toHaveLength(0);
    expect(texts(r.root)).toContain('אין חיבור. השיר שכבר נטען ממשיך, והסט הבא ייבנה כשהחיבור יחזור.');
    expect(host(r.root, 'steer')).toHaveLength(0);
    expect(texts(r.root)).toContain('אין חיבור. אפשר לכוון כשהחיבור יחזור.');
  });

  it('server down: the steering says so; the music line stays', async () => {
    const { h, r } = await playing();
    await act(() => h.s().setServerDown(true));
    expect(host(r.root, 'steer')).toHaveLength(0);
    expect(texts(r.root)).toContain('השרת לא עונה. אפשר לכוון כשהוא יחזור.');
    expect(host(r.root, 'progress')).toHaveLength(1);
  });

  it('an offer takes the place of the steering, the why row and up next', async () => {
    const h = await harness({ hrOffers: true, granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(() => h.srv.issueOffer(h.s().set.setId!, 'softer'));
    await flush();
    expect(host(r.root, 'offer-card')).toHaveLength(1);
    expect(host(r.root, 'steer')).toHaveLength(0);
    expect(host(r.root, 'why-row')).toHaveLength(0);
    expect(host(r.root, 'upnext-open')).toHaveLength(0);
  });

  it('the end of the set: a smaller card, the track still named, no transport, the why row says what was in the set', async () => {
    const spy = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue(REF);
    try {
      const { h, r } = await playing();
      await act(() => h.s().endSet('user_stopped'));
      const card = style(one(r.root, 'art-card'));
      // L535 `.pend`: 44 over, 95 in, 26 under at the card's own size; the room on 844 holds nearly all of it (one scale for the three).
      const k = card.paddingHorizontal / pm.n95;
      expect(k).toBeGreaterThan(0.85);
      expect(k).toBeLessThanOrEqual(1);
      expect(card.paddingBottom).toBeCloseTo(pm.n26 * k, 5);
      expect(card.paddingTop).toBeCloseTo(Math.max(pm.n44 * k, LOGO_ROOM), 5);
      expect(host(r.root, 'transport-row')).toHaveLength(0);
      expect(host(r.root, 'progress')).toHaveLength(0);
      expect(host(r.root, 'upnext-open')).toHaveLength(0);
      expect(texts(r.root)).toContain('Song 1');
      expect(one(r.root, 'why-row').props.accessibilityLabel).toContain('מה היה בסט');
      expect(host(r.root, 'minutes-left')).toHaveLength(0);
    } finally { spy.mockRestore(); }
  });

  it('English: the same parts with the prototype\'s English', async () => {
    const { r } = await playing('en');
    const all = texts(r.root);
    for (const s of ['Board', 'Softer', 'Livelier', 'OPEN SPOTIFY', 'Up next', 'The set stays close to the point you marked.', '34 min left']) expect(all).toContain(s);
    const said = one(r.root, 'why-row').props.accessibilityLabel as string;
    expect(said.startsWith('Why this music')).toBe(true);
    expect(said).toContain('The set stays close to the point you marked.'); // A11Y-11: the sentence is read with the label
  });
});

describe('minutesLeft', () => {
  it('what is left of the track plus the tracks after it at the set\'s average length, rounded up, never under one', () => {
    expect(minutesLeft({ index: 0, count: 5, msToTrackEnd: 120_000, setLenMin: 40 })).toBe(34);
    expect(minutesLeft({ index: 4, count: 5, msToTrackEnd: 1_000, setLenMin: 40 })).toBe(1);
    expect(minutesLeft({ index: -1, count: 5, msToTrackEnd: 0, setLenMin: 40 })).toBeNull();
    expect(minutesLeft({ index: 0, count: 0, msToTrackEnd: 0, setLenMin: 40 })).toBeNull();
    expect(minutesLeft({ index: 0, count: 5, msToTrackEnd: 0, setLenMin: null })).toBeNull();
  });
});
