// The mini player on the board while a set plays (prototype MINI :440, .mini): the cover (38, corner 4, drawn whole; a calm placeholder
// when the track has none), Spotify's mark (the full logo at its smallest allowed height, never on the cover, never recoloured), the
// track and its artist on the glass; a tap goes back to the player, the 48 dp button pauses and plays (glyph 24).
// A press on the cover or the mark is a press on the row, as in the prototype (:65): it opens the playing screen, which holds the song's
// link-back to Spotify (TitleRow). This player carries the attribution (the mark and the cover) and no link of its own.
// After the set has ended it stays with "הסט הסתיים" in the artist's place (MST :928); its button is "play" (STOP :925) and, there being
// nothing left to resume, opens the playing screen, where the end card has the way on.
// When the music has stopped or plays elsewhere, a line says so in the artist's place (MST :928) and the button is "play" and goes on
// (STOP :925). At 200% text the line stands alone, whole; the title is in the label and a tap away. `onHeight`: what stands on the
// player rises when the text makes it taller.
import React, { useContext } from 'react';
import { Image, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, Txt, useUi } from '../../../app/ui/primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { PGText } from '../../../design/pg/components/PGText';
import { sizeSp } from '../../../design/pg/type/typeScale';
import { usePG } from '../../../design/pg/theme/PGProvider';
import type { StrKey } from '../../../i18n/v3/t';
import type { ExtKind, PlayIssue } from '../../../state/v3/playNote';
import { isStopped } from '../../P3/v3/playNotes';
import { ART_PLACEHOLDER, artOf, songName } from '../../P3/v3/PlayingParts';
import { LOGO_MIN_H, SpotifyLogo, isLinkable } from '../../P3/v3/SpotifyMark';
import { useSpotifyLabel } from '../../P3/v3/spotifyLabel';
import { MINI_ART, MINI_ART_RADIUS, MINI_GAP, MINI_GLYPH, MINI_LINE, MINI_PAD_END, MINI_PAD_START } from './boardMetrics';
import { miniBottomOf } from './boardLayout';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';

const M = PEBBLE.layout.miniPlayer;
const TOUCH = PEBBLE.layout.touchTargetMin;

const TEXT_200 = 2;

/** The player stands while the set plays and after it has ended (MINI :440 draws it whenever a set is, MST :928 says "ended"). */
export const miniStands = (phase: string): boolean => phase === 'playing' || phase === 'ended';

/** The line of a state that has one; null: the artist. */
export function miniLineOf(issue: PlayIssue | null, ext: ExtKind | null): StrKey | null {
  switch (issue) {
    case 'device': return 'mini.device';
    case 'spclosed': return 'mini.spclosed';
    case 'fail': return 'mini.fail';
    case 'ext': return ext === 'long' ? null : `mini.ext.${ext ?? 'out'}`; // 'long': the set is over (the ended phase says so itself)
    default: return null;
  }
}

export function MiniPlayer({ onHeight }: { onHeight?: (height: number) => void }) {
  const tr = useT();
  const a = useActions();
  const navBottom = useContext(SystemInsetsContext)?.bottom ?? 0;
  const { fontScale } = usePG();
  const { theme } = useUi();
  const openLabel = useSpotifyLabel('open');
  const { phase, track, playing: sounding, issue, ext } = useApp(useShallow((s) => ({
    phase: s.set.phase, track: s.player.index >= 0 ? s.tracks[s.player.index] ?? null : null, playing: s.player.playing && !isStopped(s.playIssue),
    issue: s.playIssue, ext: s.extKind,
  })));
  if (!miniStands(phase)) return null;
  const ended = phase === 'ended';
  // STOP :925: once the set has ended the button is "play" whatever the player last said (it may still report the last song as playing).
  const playing = sounding && !ended;
  const title = track ? songName(track, tr) : '';
  const line = ended ? 'mini.end' : miniLineOf(issue, ext);
  const words = line ? tr(line) : null;
  const alone = words !== null && fontScale >= TEXT_200;
  const art = artOf(track ?? undefined);
  const toPlaying = () => a.go('playing');
  return (
    <GlassPanel usage="tiles" radius={PEBBLE.radius.miniPlayer} testID="mini"
      style={{ position: 'absolute', bottom: miniBottomOf(navBottom), start: M.insetXDp, end: M.insetXDp, minHeight: M.heightDp, justifyContent: 'center' }}>
      <View testID="mini-row" style={styles.row} onLayout={onHeight ? (e: LayoutChangeEvent) => onHeight(Math.round(e.nativeEvent.layout.height)) : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel={[title, words].filter(Boolean).join(', ') || tr('session.tab')} onPress={toPlaying} style={styles.words}>
          {/* At 200% the words take the room whole (the cover is a picture of the same song, the title is in the label); Spotify's mark stays. */}
          {fontScale >= TEXT_200 ? null : (
            <View testID="mini-art" style={styles.art}>
              {art ? <Image testID="mini-art-image" source={{ uri: art }} resizeMode="contain" accessibilityIgnoresInvertColors style={styles.artImage} /> : null}
            </View>
          )}
          {/* Spotify's rule: the title and the cover come with a link back. The mark is it: a press on it opens the song in Spotify (as the
              playing screen's link does); the rest of the row opens the playing screen and the play button is its own. The look is the same. */}
          {track && isLinkable(track.uri) ? (
            <Pressable testID="mini-spotify" accessibilityRole="button" accessibilityLabel={[openLabel, title].filter(Boolean).join(', ')} onPress={() => { void a.spotifyOpenApp(track.uri); }} style={styles.mark}>
              <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={LOGO_MIN_H} />
            </Pressable>
          ) : <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={LOGO_MIN_H} />}
          <View style={styles.text}>
            {alone ? null : <PGText testID="mini-title" step="label" weight={500} numberOfLines={1} style={styles.title}>{title}</PGText>}
            {words ? <Txt testID="mini-state" v="caption" tone={2} line={MINI_LINE}>{words}</Txt>
              : track?.artist ? <PGText step="caption" tone={2} numberOfLines={1} style={styles.artist}>{track.artist}</PGText> : null}
          </View>
        </Pressable>
        <Pressable testID="mini-play" accessibilityRole="button" accessibilityLabel={tr(playing ? 'play.pause' : 'play.play')} onPress={() => { if (ended) toPlaying(); else void (playing ? a.pause() : a.resume()); }} style={styles.button}>
          <Glyph name={playing ? 'pause' : 'play'} sizeDp={MINI_GLYPH} />
        </Pressable>
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: MINI_PAD_START, paddingEnd: MINI_PAD_END },
  title: { textAlign: 'left', lineHeight: sizeSp('label', 1) * MINI_LINE },
  artist: { textAlign: 'left', lineHeight: sizeSp('caption', 1) * MINI_LINE },
  words: { flex: 1, minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: MINI_GAP },
  mark: { minHeight: TOUCH, justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, justifyContent: 'center' },
  art: { width: MINI_ART, height: MINI_ART, borderRadius: MINI_ART_RADIUS, overflow: 'hidden', backgroundColor: ART_PLACEHOLDER },
  artImage: { width: '100%', height: '100%' },
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
