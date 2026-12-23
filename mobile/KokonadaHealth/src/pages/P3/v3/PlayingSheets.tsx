// P3 sheets: the whole track (SH.trackfull: full title and artist beside Spotify's attribution and link-back) and
// the queue (SH.upnext: the tracks after the current one, each opening in Spotify). The queue is rebuilt on every
// tuning, so it is read from the player, never kept. Both open with the prototype's head: a serif 24 title and the
// 48dp close icon at the end (L639, L943), on the sheet's glass.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Sheet, Txt } from '../../../app/ui/primitives';
import { SpotifyMark } from './SpotifyMark';
import { GlassGroup, GlassRow } from './pageGlass';

/** The sheet's head is the Sheet's own: the title in the voice and the 48dp close cross at the end (L639, L943); it does not scroll. */

export function TrackFullSheet() {
  const tr = useT();
  const a = useActions();
  const track = useApp((s) => (s.player.index >= 0 ? s.tracks[s.player.index] : undefined));
  return (
    <Sheet onClose={() => a.closeSheet()} title={track?.title ?? ''} closeLabel={tr('common.close')} testID="trackfull-sheet">
      <Txt v="body" tone={2}>{track?.artist ?? ''}</Txt>
      <SpotifyMark uri={track?.uri ?? null} />
    </Sheet>
  );
}

export function UpNextSheet() {
  const tr = useT();
  const a = useActions();
  const upcoming = useApp(useShallow((s) => s.tracks.slice(s.player.index + 1)));
  return (
    <Sheet onClose={() => a.closeSheet()} title={tr('upnext.title')} closeLabel={tr('common.close')} testID="upnext-sheet">
      {/* Each row carries its own link-back, so the mark here is the logo and the words only. */}
      <SpotifyMark uri={null} variant="inline" />
      {upcoming.length ? (
        <GlassGroup>
          {upcoming.map((t, i) => (
            <GlassRow key={`${t.uri}:${i}`} testID="upnext-row" accessibilityLabel={`${t.title ?? ''} · ${t.artist ?? ''}`}
              onPress={() => { void a.spotifyOpenApp(t.uri); }}
              lead={<View testID="upnext-art" style={{ width: 40, height: 40, borderRadius: 4, backgroundColor: '#2d3237' }} />}
              title={t.title ?? ''} sub={t.artist ?? ''}
              trail={<Txt v="caption" tone={2} style={{ fontWeight: '600', letterSpacing: 0.6 }}>{tr('upnext.playOn')}</Txt>} />
          ))}
        </GlassGroup>
      ) : <Txt v="body" tone={2}>{tr('upnext.empty')}</Txt>}
      <Txt v="caption" tone={2}>{tr('upnext.sub')}</Txt>
    </Sheet>
  );
}
