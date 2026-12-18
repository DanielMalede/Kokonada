// P3 sheets: the whole track (SH.trackfull: full title and artist beside Spotify's attribution and link-back) and
// the queue (SH.upnext: the tracks after the current one, each opening in Spotify). The queue is rebuilt on every
// tuning, so it is read from the player, never kept.
import React from 'react';
import { Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { QuietButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { SpotifyMark } from './SpotifyMark';
import { layout, rgba, spacing, stroke } from '../../../app/theme/pebble';

export function TrackFullSheet() {
  const tr = useT();
  const a = useActions();
  const track = useApp((s) => (s.player.index >= 0 ? s.tracks[s.player.index] : undefined));
  return (
    <Sheet onClose={() => a.closeSheet()} testID="trackfull-sheet">
      <Txt v="voiceM">{track?.title ?? ''}</Txt>
      <Txt v="body" tone={2}>{track?.artist ?? ''}</Txt>
      <SpotifyMark uri={track?.uri ?? null} />
      <QuietButton label={tr('common.close')} onPress={() => a.closeSheet()} />
    </Sheet>
  );
}

export function UpNextSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const upcoming = useApp(useShallow((s) => s.tracks.slice(s.player.index + 1)));
  return (
    <Sheet onClose={() => a.closeSheet()} testID="upnext-sheet">
      <Txt v="voiceS">{tr('upnext.title')}</Txt>
      <Txt v="label" tone={2}>{tr('upnext.sub')}</Txt>
      {upcoming.length ? (
        <View>
          {upcoming.map((t, i) => (
            <Pressable key={`${t.uri}:${i}`} testID="upnext-row" accessibilityRole="button" accessibilityLabel={`${t.title ?? ''} · ${t.artist ?? ''}`}
              onPress={() => { void a.spotifyOpenApp(t.uri); }}
              style={{ minHeight: spacing.row.minHeight, minWidth: layout.touchTargetMin, justifyContent: 'center', paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
              <Txt v="body">{t.title ?? ''}</Txt>
              <Txt v="caption" tone={2}>{t.artist ?? ''}</Txt>
            </Pressable>
          ))}
        </View>
      ) : <Txt v="body" tone={2}>{tr('upnext.empty')}</Txt>}
      {/* Each row carries its own link-back, so the mark here is the logo and the words only. */}
      <SpotifyMark uri={null} />
      <QuietButton label={tr('common.close')} onPress={() => a.closeSheet()} />
    </Sheet>
  );
}
