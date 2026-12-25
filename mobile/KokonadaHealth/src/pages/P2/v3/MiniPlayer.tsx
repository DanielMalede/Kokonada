// The mini player on the board while a set plays (prototype MINI :440, .mini): the track and its artist on the glass, a tap goes
// back to the player, the 48 dp button pauses and plays. The cover (`art`) and the Spotify mark join it when the state carries a
// cover (pages-set -> state) and the brand asset is cleared (J11); until then the row starts with the words.
import React, { useContext } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, Txt } from '../../../app/ui/primitives';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { MINI_PAD_END, MINI_PAD_START } from './boardMetrics';
import { miniBottomOf } from './boardLayout';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';

const M = PEBBLE.layout.miniPlayer;
const TOUCH = PEBBLE.layout.touchTargetMin;

export function MiniPlayer() {
  const tr = useT();
  const a = useActions();
  const navBottom = useContext(SystemInsetsContext)?.bottom ?? 0;
  const { phase, track, playing } = useApp(useShallow((s) => ({
    phase: s.set.phase, track: s.player.index >= 0 ? s.tracks[s.player.index] ?? null : null, playing: s.player.playing,
  })));
  if (phase !== 'playing') return null;
  const title = track?.title ?? '';
  return (
    <GlassPanel usage="tiles" radius={PEBBLE.radius.miniPlayer} testID="mini"
      style={{ position: 'absolute', bottom: miniBottomOf(navBottom), start: M.insetXDp, end: M.insetXDp, minHeight: M.heightDp, justifyContent: 'center' }}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={title || tr('session.tab')} onPress={() => a.go('playing')} style={styles.words}>
          <Txt medium>{title}</Txt>
          {track?.artist ? <Txt v="caption" tone={2}>{track.artist}</Txt> : null}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={tr(playing ? 'play.pause' : 'play.play')} onPress={() => { void (playing ? a.pause() : a.resume()); }} style={styles.button}>
          <Glyph name={playing ? 'pause' : 'play'} />
        </Pressable>
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingStart: MINI_PAD_START, paddingEnd: MINI_PAD_END },
  words: { flex: 1, minHeight: TOUCH, justifyContent: 'center' },
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
});
