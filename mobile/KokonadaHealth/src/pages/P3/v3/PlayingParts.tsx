// The parts of the playing screen, laid out from the prototype (V.playing, prototype.html L535; measured on the 390 by 844
// reference render, playing.json): the top row (back to the board, minutes left, the avatar), the dark Spotify card with the
// cover and the full logo, the title and artist beside OPEN SPOTIFY, the progress bar and its clock, the transport, the
// steering pill, the "why this music" row and "up next". Cards are on glass, icons are drawn, and the cover is Spotify's own
// picture: never recoloured, cropped, animated or covered (the logo sits outside the picture's square).
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Txt, useUi } from '../../../app/ui/primitives';
import { moodColors, rgba } from '../../../app/theme/pebble';
import { moodAnchorOf } from '../../../state/v3/pebbleFace';
import { rgbaString } from '../../../design/pg/color/colour';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { PILL } from '../../../design/pg/components/metrics';
import { Glyph } from './glyphs';
import { AvatarButton } from './MiniPebble';
import { GlassCardButton, GlassPill, useControlBorder } from './pageGlass';
import { IconButton } from '../../../app/ui/primitives';
import { isLinkable, SpotifyLogo } from './SpotifyMark';
import { createTrackProgress, formatClock } from './trackProgress';

type Track = { uri: string; title: string | null; artist: string | null };

/** The cover's address, when the player port gives one: the playing track carries Spotify's own picture or nothing. */
export const artOf = (t: Track | undefined): string | null => {
  const art = (t as (Track & { art?: unknown }) | undefined)?.art;
  return typeof art === 'string' && art.length > 0 ? art : null;
};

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
  const { c } = useUi();
  const left = useApp(useShallow((s) => minutesLeft({ index: s.player.index, count: s.player.count, msToTrackEnd: s.player.msToTrackEnd, setLenMin: s.set.plan?.setLenMin ?? null })));
  return (
    <View testID="play-top" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
      <GlassPill testID="back-to-board" label={tr('play.toBoard')} onPress={() => a.go('session')} gap={2} padStart={10}
        before={<Glyph name="chevronStart" size={22} color={rgba(c.text1)} />} />
      {showLeft && left !== null ? <Txt v="notice" tone={2} testID="minutes-left">{tr('play.left', { m: left })}</Txt> : <View />}
      <AvatarButton />
    </View>
  );
}

/** The card: Spotify's near-black (#191414), 26dp corners, the full logo at its top corner and the cover in its own square. */
export function ArtCard({ track, ended }: { track: Track | undefined; ended: boolean }) {
  const art = artOf(track);
  return (
    <View testID="art-card" style={{
      alignSelf: 'stretch', marginHorizontal: 18, borderRadius: 26, backgroundColor: '#191414',
      paddingTop: ended ? 44 : 40, paddingHorizontal: ended ? 95 : 40, paddingBottom: ended ? 26 : 20,
      shadowColor: '#000000', shadowOpacity: 0.35, shadowOffset: { width: 0, height: 18 }, shadowRadius: 25, elevation: 12,
    }}>
      <View style={{ position: 'absolute', top: 12, right: 22 }}><SpotifyLogo on="dark" /></View>
      <View testID="art" style={{ aspectRatio: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: '#2d3237' }}>
        {art ? <Image testID="art-image" source={{ uri: art }} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : null}
      </View>
    </View>
  );
}

export function TitleRow({ track, onOpenFull }: { track: Track | undefined; onOpenFull: () => void }) {
  const a = useActions();
  const tr = useT();
  if (!track) return null;
  return (
    <View testID="title-row" style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Pressable testID="track-open" accessibilityRole="button" accessibilityLabel={`${track.title ?? ''} · ${track.artist ?? ''}`} onPress={onOpenFull} style={{ minHeight: 48, justifyContent: 'center' }}>
          <PGText step="voice.m" numberOfLines={2} style={{ textAlign: 'left' }}>{track.title ?? ''}</PGText>
        </Pressable>
        <Txt v="body" tone={2}>{track.artist ?? ''}</Txt>
      </View>
      {isLinkable(track.uri) ? <GlassPill testID="spotify-open" label={tr('play.openSpotify')} size={12} weight={600} letterSpacing={0.72} onPress={() => { void a.spotifyOpenApp(track.uri); }} /> : null}
    </View>
  );
}

/** The progress bar (5dp, the hairline's track, the mood's accent) and the clock under it, both read left to right. */
export function ProgressBar() {
  const { c, theme } = useUi();
  const { index, playing, msToTrackEnd, taps } = useApp(useShallow((s) => ({ index: s.player.index, playing: s.player.playing, msToTrackEnd: s.player.msToTrackEnd, taps: s.taps })));
  const model = useRef(createTrackProgress()).current;
  const seen = useRef('');
  const key = `${index}|${playing}|${msToTrackEnd}`;
  if (seen.current !== key) { seen.current = key; model.update({ index, playing, msToTrackEnd }, Date.now()); }
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!playing) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [index, playing, msToTrackEnd]);
  const p = model.read(now);
  const accent = moodColors[theme][taps.length ? moodAnchorOf(taps) : 'balance'].a;
  return (
    <View>
      <View testID="progress" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: Math.floor(p.durationMs / 1000), now: Math.floor(p.elapsedMs / 1000) }}
        style={{ direction: 'ltr', height: 5, borderRadius: 99, backgroundColor: rgba(c.hairline), overflow: 'hidden', marginTop: 4 }}>
        <View testID="progress-fill" style={{ width: `${(p.fraction * 100).toFixed(1)}%`, height: 5, borderRadius: 99, backgroundColor: accent }} />
      </View>
      <View style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Txt v="caption" tone={2} testID="clock-elapsed">{formatClock(p.elapsedMs)}</Txt>
        <Txt v="caption" tone={2} testID="clock-total">{formatClock(p.durationMs)}</Txt>
      </View>
    </View>
  );
}

/** Previous, play or pause, next: left to right in both languages, like the media controls of the phone. */
export function Transport({ playing }: { playing: boolean }) {
  const tr = useT();
  const a = useActions();
  return (
    <View testID="transport-row" style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 34 }}>
      <IconButton testID="prev" icon="prev" glyphDp={26} accessibilityLabel={tr('play.prev')} onPress={() => { void a.previous(); }} />
      {playing
        ? <IconButton testID="pp" icon="pause" glassDp={72} glyphDp={28} accessibilityLabel={tr('play.pause')} onPress={() => { void a.pause(); }} />
        : <IconButton testID="pp" icon="play" glassDp={72} glyphDp={28} accessibilityLabel={tr('play.play')} onPress={() => { void a.resume(); }} />}
      <IconButton testID="next" icon="next" glyphDp={26} accessibilityLabel={tr('play.next')} onPress={() => { void a.next(); }} />
    </View>
  );
}

/** "לכוון מהשיר הבא": one glass pill of 56dp holding two halves; the one asked for shows the 1.5dp ring and "מהשיר הבא" under it. */
export function SteerPill({ waiting }: { waiting: -1 | 1 | null }) {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const env = usePG();
  const border = useControlBorder();
  const half = (dir: -1 | 1, label: string) => {
    const on = waiting === dir;
    return (
      <Pressable48 key={dir} testID={dir < 0 ? 'steer-softer' : 'steer-livelier'} accessibilityLabel={label} accessibilityState={{ selected: on }}
        onPress={() => { void a.steer(dir); }} style={{ flex: 1, alignSelf: 'stretch' }}
        visualStyle={{ flex: 1, minHeight: 48, borderRadius: PILL, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? rgbaString(env.t.selected.segmentFill) : 'transparent', borderWidth: on ? 1.5 : 0, borderColor: rgba(c.selectedRing) }}>
        <PGText step="label" weight={on ? 600 : 500} style={{ fontSize: 15, lineHeight: 16.5 }}>{label}</PGText>
        {on ? <PGText step="caption" tone={2} style={{ opacity: 0.8 }}>{tr('steer.fromNext')}</PGText> : null}
      </Pressable48>
    );
  };
  return (
    <GlassPanel usage="secondaryCta" radius={PILL} testID="steer" style={{ height: 56, padding: 4, flexDirection: 'row', gap: 4, borderColor: border }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={tr('steer.group')} style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
        {half(-1, tr('steer.softer'))}
        {half(1, tr('steer.livelier'))}
      </View>
    </GlassPanel>
  );
}

/** "למה המוזיקה הזו" / "מה היה בסט": the one-line reading of the set on the left, the door to the receipt on the right. */
export function WhyRow({ sentence, label, onPress }: { sentence: string; label: string; onPress: () => void }) {
  const { c } = useUi();
  return (
    <GlassCardButton testID="why-row" accessibilityLabel={label} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 16 }}>
      <Txt v="label" tone={2} style={{ flex: 1 }}>{sentence}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Txt v="label" style={{ fontWeight: '500' }}>{label}</Txt>
        <View style={{ opacity: 0.7 }}><Glyph name="chevronEnd" size={14} color={rgba(c.text1)} /></View>
      </View>
    </GlassCardButton>
  );
}

/** "הבא בתור ⌃": a quiet centred link, 48dp high. */
export function UpNextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useUi();
  return (
    <Pressable48 testID="upnext-open" accessibilityLabel={label} onPress={onPress} style={{ alignSelf: 'center' }} visualStyle={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <PGText step="label" tone={1} weight={400}>{label}</PGText>
      <View style={{ opacity: 0.84 }}><Glyph name="chevronUp" size={14} color={rgba(c.text1)} /></View>
    </Pressable48>
  );
}

