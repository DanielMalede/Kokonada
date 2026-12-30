// The parts of the playing screen, laid out from the prototype (V.playing, prototype.html L535; measured on the 390 by 844
// reference render, playing.json): the top row (back to the board, minutes left, the avatar), the dark Spotify card with the
// cover and the full logo, the title and artist beside OPEN SPOTIFY, the progress bar and its clock, the transport, the
// steering pill, the "why this music" row and "up next". Cards are on glass, icons are drawn, and the cover is Spotify's own
// picture: never recoloured, cropped, animated or covered (the logo sits outside the picture's square).
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ExpandGlyph, GlassButton, GlassPanel, Glyph, IconButton, Segmented, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space, radius } from '../../../app/theme/pebble';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { useAppActive } from '../../../design/pg/ink/useAppActive';
import { LINEAR } from '../../../design/pg/motion/motion';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { rgbaString } from '../../../design/pg/color/colour';
import { AvatarButton } from './PageAvatar';
import { isLinkable, SpotifyLogo } from './SpotifyMark';
import { useSpotifyLabel } from './spotifyLabel';
import { formatClock, progressOf } from './trackProgress';
import { pm } from '../../pageMetrics';
import { accentFill } from '../../accentFill';
import { CARD_LOGO_H, CARD_LOGO_RIGHT, CARD_LOGO_TOP, LOGO_ROOM, TITLE_LOGO_CLEAR, TITLE_LOGO_H, type CoverFit } from './playingLayout';

/** The empty square where a cover has not come: a faint wash of the white of the design system (never Spotify's picture). */
export const ART_PLACEHOLDER = rgbaString(PEBBLE.constant.white, 0.12);
const SPOTIFY_PLATE = PEBBLE.constant.spotifyPlate.hex;
const CARD_SHADOW = PEBBLE.elevation.shareCardShadow.color.hex;

type Track = { uri: string; title: string | null; artist: string | null; art?: string | null };

/** The cover's address: Spotify's own picture (https, i.scdn.co) when the track carries one, else nothing. Never another host. */
export const artOf = (t: Track | undefined): string | null => {
  const art = t?.art;
  return typeof art === 'string' && /^https:\/\/i\.scdn\.co\/\S+$/.test(art) ? art : null;
};

/** The song's name, or the words that say it is not held (MB-848): never an empty line. */
export const songName = (t: Track, tr: ReturnType<typeof useT>): string => t.title || tr('played.unnamed');
/** The song as TalkBack reads it: its name and its artist, when there is one. */
export const songLabel = (t: Track, tr: ReturnType<typeof useT>): string => [songName(t, tr), t.artist].filter(Boolean).join(' · ');

/** The minutes left in the set, an estimate: what is left of this track plus the tracks after it at the set's average length. */
export function minutesLeft(p: { index: number; count: number; msToTrackEnd: number; setLenMin: number | null }): number | null {
  if (p.index < 0 || p.count <= 0 || p.setLenMin === null) return null;
  const average = (p.setLenMin * 60_000) / p.count;
  const ms = Math.max(0, p.msToTrackEnd) + Math.max(0, p.count - p.index - 1) * average;
  return Math.max(1, Math.ceil(ms / 60_000));
}

export function TopBar({ showLeft }: { showLeft: boolean }) {
  const tr = useT();
  const a = useActions();
  const left = useApp(useShallow((s) => minutesLeft({ index: s.player.index, count: s.player.count, msToTrackEnd: s.player.msToTrackEnd, setLenMin: s.set.plan?.setLenMin ?? null })));
  return (
    <View testID="play-top" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
      <GlassButton testID="back-to-board" size="pill" icon="back" label={tr('play.toBoard')} onPress={() => a.go('session')} />
      {showLeft && left !== null ? <Txt v="notice" tone={2} testID="minutes-left">{tr('play.left', { m: left })}</Txt> : <View />}
      <AvatarButton />
    </View>
  );
}

/** The card: Spotify's near-black (#191414), 26dp corners, the full logo at its top corner and the cover in its own square. */
/** Spotify's rule for the cover's corner: 4dp on small and medium devices (under 600dp wide), 8dp on large ones. */
export const COVER_LARGE_MIN_WIDTH = 600;
export const coverRadius = (width: number): number => (width >= COVER_LARGE_MIN_WIDTH ? 8 : 4);

export function ArtCard({ track, ended, cardFit }: { track: Track | undefined; ended: boolean; /** The card's size on a phone's edges (playingLayout): three buttons, large text. Without it the card is whole. */ cardFit?: CoverFit }) {
  const art = artOf(track);
  const { width } = useWindowDimensions();
  const tr = useT();
  if (cardFit?.hidden) return null;
  const scaled = cardFit && cardFit.scale !== 1;
  return (
    // Left to right in both languages: the Spotify mark is at the card's right (L536 `right:22px`), and a right-to-left layout mirrors `right` otherwise.
    <View testID="art-card" style={{
      direction: 'ltr', alignSelf: scaled ? 'center' : 'stretch', marginHorizontal: pm.n18, borderRadius: pm.n26, backgroundColor: SPOTIFY_PLATE,
      ...(scaled ? { width: cardFit.cardWidth, paddingTop: cardFit.padTop, paddingHorizontal: cardFit.padH, paddingBottom: cardFit.padBottom } : {
        paddingTop: Math.max(ended ? pm.n44 : space.s40, LOGO_ROOM), paddingHorizontal: ended ? pm.n95 : space.s40, paddingBottom: ended ? pm.n26 : space.s20,
      }),
      shadowColor: CARD_SHADOW, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 18 }, shadowRadius: 25, elevation: 12,
    }}>
      <View style={{ position: 'absolute', top: CARD_LOGO_TOP, right: CARD_LOGO_RIGHT }}><SpotifyLogo on="dark" height={CARD_LOGO_H} /></View>
      <View testID="art" accessible accessibilityRole="image" accessibilityLabel={tr('play.art')} style={{ aspectRatio: 1, borderRadius: coverRadius(width), overflow: 'hidden', backgroundColor: ART_PLACEHOLDER }}>
        {art ? <Image testID="art-image" source={{ uri: art }} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : null}
      </View>
    </View>
  );
}

/** A song that comes by itself is said once, politely, for TalkBack: title and artist, never the clock or the bar (A11Y-12). The song the screen opens on is not
 *  announced (the screen is read from its top), and the same song twice is one announcement. */
export function useAnnounceSong(track: Track | undefined) {
  const seen = useRef<string | null>(track?.uri ?? null);
  const uri = track?.uri ?? null;
  const said = track ? [track.title, track.artist].filter((x): x is string => !!x).join(', ') : '';
  useEffect(() => {
    if (uri === seen.current) return;
    seen.current = uri;
    if (uri && said) AccessibilityInfo.announceForAccessibility(said);
  }, [uri, said]);
}

export function TitleRow({ track, onOpenFull, loading = false, mark = false }: { track: Track | undefined; onOpenFull: () => void; /** The song is loading: the artist line says so (prototype, L536). */ loading?: boolean; /** The cover is not on the page: Spotify's full logo stands here, over OPEN SPOTIFY. */ mark?: boolean }) {
  const a = useActions();
  const tr = useT();
  const openLabel = useSpotifyLabel('open');
  const { theme } = useUi();
  useAnnounceSong(track);
  if (!track) return null;
  const link = isLinkable(track.uri) ? <GlassButton testID="spotify-open" size="pill" caps label={openLabel} onPress={() => { void a.spotifyOpenApp(track.uri); }} /> : null;
  return (
    <View testID="title-row" style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: pm.n10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Pressable testID="track-open" accessibilityRole="button" accessibilityLabel={songLabel(track, tr)} onPress={onOpenFull} style={{ minHeight: 48, justifyContent: 'center' }}>
          <PGText step="voice.m" numberOfLines={2} style={{ textAlign: 'left' }}>{songName(track, tr)}</PGText>
        </Pressable>
        <Txt v="body" tone={2}>{track.artist ?? ''}{loading ? ` · ${tr('play.buffer')}` : ''}</Txt>
      </View>
      {mark ? (
        // The title and artist are Spotify's: its logo is on the page whether the cover is or not.
        <View testID="title-mark" style={{ alignItems: 'center', gap: TITLE_LOGO_CLEAR }}>
          <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={TITLE_LOGO_H} />
          {link}
        </View>
      ) : link}
    </View>
  );
}

/** The clock is read once a second; between two readings the bar glides on the UI thread. */
const CLOCK_MS = 1000;

/** The progress bar (5dp, the hairline's track, the colours the screen wears now, L700) and the clock under it, both read left to right. It
 *  runs on Spotify's own position and length (`playClock`); with neither there is no clock, and the bar stands empty. The bar follows the song
 *  every frame (L882): each second it is set to the song's place and sent, at an even pace, to where the song will be a second later. With
 *  reduced motion it steps once a second; paused, or with the app away, it stands. */
export function ProgressBar({ dim = false }: { dim?: boolean }) {
  const { c } = useUi();
  const tr = useT();
  const { palette, reducedMotion } = usePG();
  const active = useAppActive();
  const { playing, clock } = useApp(useShallow((s) => ({ playing: s.player.playing, clock: s.playClock })));
  const [now, setNow] = useState(() => Date.now());
  const p = progressOf(clock, playing, now);
  const fraction = useSharedValue(p?.fraction ?? 0);
  useEffect(() => {
    const placeAt = (ms: number) => progressOf(clock, playing, ms)?.fraction ?? 0;
    const read = () => {
      const at = Date.now();
      setNow(at);
      fraction.value = placeAt(at);
      if (!playing || !active || reducedMotion) return;
      const [x1, y1, x2, y2] = LINEAR;
      fraction.value = withTiming(placeAt(at + CLOCK_MS), { duration: CLOCK_MS, easing: Easing.bezier(x1, y1, x2, y2) });
    };
    read();
    if (!playing || !active) return undefined;
    const id = setInterval(read, CLOCK_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the shared value is one object for the bar's life
  }, [playing, clock, active, reducedMotion]);
  // A tenth of a percent is about one pixel of the bar: Reanimated passes over an equal style, so the screen is laid out again only when a pixel changes.
  const filled = useAnimatedStyle(() => ({ width: `${(fraction.value * 100).toFixed(1)}%` as `${number}%` }));
  return (
    <View testID="progress-wrap" style={dim ? { opacity: 0.5 } : undefined}>
      <View testID="progress" accessible accessibilityRole="progressbar" accessibilityValue={p ? { min: 0, max: Math.floor(p.durationMs / 1000), now: Math.floor(p.elapsedMs / 1000), text: tr('play.place', { at: formatClock(p.elapsedMs), of: formatClock(p.durationMs) }) } : undefined}
        style={{ direction: 'ltr', height: 5, borderRadius: radius.pill, backgroundColor: rgba(c.hairline), overflow: 'hidden', marginTop: space.s4 }}>
        <Animated.View testID="progress-fill" style={[{ height: 5, borderRadius: radius.pill, ...accentFill(palette) }, filled]} />
      </View>
      <View style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'space-between', marginTop: pm.n6, minHeight: 18 }}>
        {p ? <Txt v="caption" tone={2} testID="clock-elapsed">{formatClock(p.elapsedMs)}</Txt> : null}
        {p ? <Txt v="caption" tone={2} testID="clock-total">{formatClock(p.durationMs)}</Txt> : null}
      </View>
    </View>
  );
}
/** Previous, play or pause, next: left to right in both languages, like the media controls of the phone. */
export function Transport({ playing }: { playing: boolean }) {
  const tr = useT();
  const a = useActions();
  return (
    <View testID="transport-row" style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: pm.n34 }}>
      <IconButton testID="prev" icon="prev" glyphDp={26} accessibilityLabel={tr('play.prev')} onPress={() => { void a.previous(); }} />
      {playing
        ? <IconButton testID="pp" icon="pause" glassDp={72} glyphDp={28} accessibilityLabel={tr('play.pause')} onPress={() => { void a.pause(); }} />
        : <IconButton testID="pp" icon="play" glassDp={72} glyphDp={28} accessibilityLabel={tr('play.play')} onPress={() => { void a.resume(); }} />}
      <IconButton testID="next" icon="next" glyphDp={26} accessibilityLabel={tr('play.next')} onPress={() => { void a.next(); }} />
    </View>
  );
}

/** `later`: the press lands one song after the next (S-06). "לכוון מהשיר הבא": the shared steering pill (56dp, two halves); the one asked for shows its ring and "מהשיר הבא" under it. */
export function SteerPill({ waiting, later = false }: { waiting: -1 | 1 | null; later?: boolean }) {
  const tr = useT();
  const from = tr(later ? 'steer.fromLater' : 'steer.fromNext');
  const a = useActions();
  const items = [
    { id: 'softer', label: tr('steer.softer'), sub: waiting === -1 ? from : undefined },
    { id: 'livelier', label: tr('steer.livelier'), sub: waiting === 1 ? from : undefined },
  ];
  return (
    <Segmented kind="steer" testID="steer" accessibilityLabel={tr('steer.group')} items={items} value={waiting === -1 ? 'softer' : waiting === 1 ? 'livelier' : null}
      onChange={(id) => { void a.steer(id === 'softer' ? -1 : 1); }} />
  );
}

/** "למה המוזיקה הזו" / "מה היה בסט" (L540): a glass row of its own, one line: the reading of the set at the start in the second ink at 14, and the door to the
 *  receipt at the end in 500 at 14 with its arrow. 18 dp corners, 8 / 16 of padding, 48 high at least. A long sentence wraps inside the row; nothing is cut. */
export function WhyRow({ sentence, label, onPress }: { sentence: string; label: string; onPress: () => void }) {
  const { c } = useUi();
  return (
    <GlassPanel usage="tiles" radius={pm.n18}>
      <Pressable48 testID="why-row" accessibilityLabel={sentence ? `${label}. ${sentence}` : label} onPress={onPress} style={{ alignSelf: 'stretch' }}
        visualStyle={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8, paddingHorizontal: space.s16, paddingVertical: space.s8, minHeight: 48 }}>
        <PGText step="label" tone={2} testID="why-sentence" style={{ flex: 1, textAlign: 'left' }}>{sentence}</PGText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s4 }}>
          <PGText step="label" weight={500} testID="why-label">{label}</PGText>
          <View testID="why-row.chevron"><Glyph name="chevron" sizeDp={14} color={rgba(c.text1)} /></View>
        </View>
      </Pressable48>
    </GlassPanel>
  );
}

/** "הבא בתור ⌃": a quiet bar the width of the screen (390 x 48 in the prototype, L537), its words centred, 48dp high; its arrow turns over while the queue is open. */
export function UpNextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const open = useApp((s) => s.sheet?.kind === 'upnext');
  return (
    <Pressable48 testID="upnext-open" accessibilityLabel={label} onPress={onPress} style={{ alignSelf: 'stretch' }} visualStyle={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: pm.n6 }}>
      <PGText step="label" tone={1} weight={400}>{label}</PGText>
      <ExpandGlyph open={!open} sizeDp={14} />
    </Pressable48>
  );
}
