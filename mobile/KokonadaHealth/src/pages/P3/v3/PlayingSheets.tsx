// P3 sheets: the whole track (SH.trackfull: full title and artist beside Spotify's attribution and link-back) and
// the queue (SH.upnext: the tracks after the current one, each opening in Spotify). The queue is rebuilt on every
// tuning, so it is read from the player, never kept. Both open with the prototype's head: a serif 24 title and the
// 48dp close icon at the end (L639, L943), on the sheet's glass.
import React from 'react';
import { Image, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Row, RowGroup, Sheet, Txt } from '../../../app/ui/primitives';
import { ART_PLACEHOLDER, artOf, songLabel, songName } from './PlayingParts';
import { SPOTIFY_LIST_MAX, SpotifyMark } from './SpotifyMark';
import { useSpotifyLabel } from './spotifyLabel';
import { pm } from '../../pageMetrics';

/** The sheet's head is the Sheet's own: the title in the voice and the 48dp close cross at the end (L639, L943); it does not scroll. */

export function TrackFullSheet() {
  const tr = useT();
  const a = useActions();
  const track = useApp((s) => (s.player.index >= 0 ? s.tracks[s.player.index] : undefined));
  return (
    <Sheet onClose={() => a.closeSheet()} title={track ? songName(track, tr) : ''} closeLabel={tr('common.close')} testID="trackfull-sheet">
      <Txt v="body" tone={2}>{track?.artist ?? ''}</Txt>
      <SpotifyMark uri={track?.uri ?? null} />
    </Sheet>
  );
}

export function UpNextSheet() {
  const tr = useT();
  const a = useActions();
  const upcoming = useApp(useShallow((s) => s.tracks.slice(s.player.index + 1, s.player.index + 1 + SPOTIFY_LIST_MAX)));
  const playLabel = useSpotifyLabel('play');
  const openLabel = useSpotifyLabel('open');
  return (
    <Sheet onClose={() => a.closeSheet()} title={tr('upnext.title')} closeLabel={tr('common.close')} testID="upnext-sheet">
      {/* Each row carries its own link-back, so the mark here is the logo and the words only. */}
      <SpotifyMark uri={null} variant="inline" />
      {upcoming.length ? (
        <RowGroup>
          {upcoming.map((t, i) => (
            <Row cover key={`${t.uri}:${i}`} testID="upnext-row" accessibilityLabel={songLabel(t, tr)}
              onPress={() => { void a.spotifyOpenApp(t.uri); }}
              leading={<View testID="upnext-art" style={{ width: 40, height: 40, borderRadius: pm.n4, overflow: 'hidden', backgroundColor: ART_PLACEHOLDER }}>{artOf(t) ? <Image testID="upnext-art-image" source={{ uri: artOf(t) as string }} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : null}</View>}
              title={songName(t, tr)} sub={t.artist ?? ''}
              trailing={<Txt v="caption" tone={2} style={{ fontWeight: '600', letterSpacing: pm.n0p6 }}>{playLabel}</Txt>} />
          ))}
        </RowGroup>
      ) : <Txt v="body" tone={2}>{tr('upnext.empty')}</Txt>}
      {/* The list ends with the door to Spotify itself; at most 20 of Spotify's items are drawn (owner, 22 Dec). */}
      {upcoming.length ? <GlassButton testID="upnext-open-spotify" size="pill" caps label={openLabel} onPress={() => { void a.spotifyOpenDoor(); }} style={{ alignSelf: 'flex-start' }} /> : null}
      <Txt v="caption" tone={2}>{tr('upnext.sub')}</Txt>
    </Sheet>
  );
}
