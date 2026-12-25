// The mini player on the board while a set plays (prototype MINI :440, .mini): the track and its artist on the glass, a tap goes
// back to the player, the 48 dp button pauses and plays. The cover (`art`) and the Spotify mark join it when the state carries a
// cover (pages-set -> state) and the brand asset is cleared (J11); until then the row starts with the words.
// When the music has stopped or plays elsewhere, a line says so in the artist's place (MST :928) and the button is "play" and goes on
// (STOP :925). At 200% text the line stands alone, whole; the title is in the label and a tap away. `onHeight`: what stands on the
// player rises when the text makes it taller.
import React, { useContext } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, Txt } from '../../../app/ui/primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { PGText } from '../../../design/pg/components/PGText';
import { sizeSp } from '../../../design/pg/type/typeScale';
import { usePG } from '../../../design/pg/theme/PGProvider';
import type { StrKey } from '../../../i18n/v3/t';
import type { ExtKind, PlayIssue } from '../../../state/v3/playNote';
import { isStopped } from '../../P3/v3/playNotes';
import { MINI_LINE, MINI_PAD_END, MINI_PAD_START } from './boardMetrics';
import { miniBottomOf } from './boardLayout';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';

const M = PEBBLE.layout.miniPlayer;
const TOUCH = PEBBLE.layout.touchTargetMin;

const TEXT_200 = 2;

/** The line of a state that has one; null: the artist. */
export function miniLineOf(issue: PlayIssue | null, ext: ExtKind | null): StrKey | null {
  switch (issue) {
    case 'device': return 'mini.device';
    case 'spclosed': return 'mini.spclosed';
    case 'fail': return 'mini.fail';
    case 'ext': return ext === 'long' ? null : `mini.ext.${ext ?? 'out'}`; // 'long': the set is over, and so is this player
    default: return null;
  }
}

export function MiniPlayer({ onHeight }: { onHeight?: (height: number) => void }) {
  const tr = useT();
  const a = useActions();
  const navBottom = useContext(SystemInsetsContext)?.bottom ?? 0;
  const { fontScale } = usePG();
  const { phase, track, playing, issue, ext } = useApp(useShallow((s) => ({
    phase: s.set.phase, track: s.player.index >= 0 ? s.tracks[s.player.index] ?? null : null, playing: s.player.playing && !isStopped(s.playIssue),
    issue: s.playIssue, ext: s.extKind,
  })));
  if (phase !== 'playing') return null;
  const title = track?.title ?? '';
  const line = miniLineOf(issue, ext);
  const words = line ? tr(line) : null;
  const alone = words !== null && fontScale >= TEXT_200;
  return (
    <GlassPanel usage="tiles" radius={PEBBLE.radius.miniPlayer} testID="mini"
      style={{ position: 'absolute', bottom: miniBottomOf(navBottom), start: M.insetXDp, end: M.insetXDp, minHeight: M.heightDp, justifyContent: 'center' }}>
      <View testID="mini-row" style={styles.row} onLayout={onHeight ? (e: LayoutChangeEvent) => onHeight(Math.round(e.nativeEvent.layout.height)) : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel={[title, words].filter(Boolean).join(', ') || tr('session.tab')} onPress={() => a.go('playing')} style={styles.words}>
          {alone ? null : <PGText testID="mini-title" step="label" weight={500} numberOfLines={1} style={styles.title}>{title}</PGText>}
          {words ? <Txt testID="mini-state" v="caption" tone={2} line={MINI_LINE}>{words}</Txt>
            : track?.artist ? <PGText step="caption" tone={2} numberOfLines={1} style={styles.artist}>{track.artist}</PGText> : null}
        </Pressable>
        <Pressable testID="mini-play" accessibilityRole="button" accessibilityLabel={tr(playing ? 'play.pause' : 'play.play')} onPress={() => { void (playing ? a.pause() : a.resume()); }} style={styles.button}>
          <Glyph name={playing ? 'pause' : 'play'} />
        </Pressable>
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: MINI_PAD_START, paddingEnd: MINI_PAD_END },
  title: { textAlign: 'left', lineHeight: sizeSp('label', 1) * MINI_LINE },
  artist: { textAlign: 'left', lineHeight: sizeSp('caption', 1) * MINI_LINE },
  words: { flex: 1, minHeight: TOUCH, justifyContent: 'center' },
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
