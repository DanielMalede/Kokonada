// The Spotify attribution that rides beside every item whose metadata or cover is drawn from Spotify: the full
// Spotify logo, the words "content from Spotify" and a link-back to the exact item on screen (OPEN SPOTIFY, which
// opens the item through the device layer; the device layer chooses the app or Spotify's own page). Never
// inside recommendation copy: nothing here implies Spotify chose the music. With no linkable URI the logo and the
// words stay and there is no control (never a dead button). Compliance C1 and C2.
import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { Txt, useUi } from '../../../app/ui/primitives';
import { layout, radius, rgba, space, stroke } from '../../../app/theme/pebble';

const LOGO = {
  night: require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_White.png'),
  day: require('../../../../assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png'),
};
// The intrinsic proportions of the Full logo (3432 x 940); the height is a spacing step, the width follows.
const LOGO_H = space.s24;
const LOGO_W = Math.round(LOGO_H * (3432 / 940));

export function SpotifyMark({ uri }: { uri: string | null }) {
  const tr = useT();
  const a = useActions();
  const { theme, c } = useUi();
  const linkable = !!uri && /^spotify:(track|album|playlist):[A-Za-z0-9]+$/.test(uri);
  return (
    <View testID="spotify-mark" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }}>
      <Image source={LOGO[theme]} resizeMode="contain" accessibilityRole="image" accessibilityLabel={tr('trackfull.logo')} style={{ width: LOGO_W, height: LOGO_H }} />
      <Txt v="caption" tone={3}>{tr('play.fromSpotify')}</Txt>
      {linkable ? (
        <Pressable testID="spotify-linkback" accessibilityRole="button" accessibilityLabel={tr('play.openSpotify')} onPress={() => { void a.spotifyOpenApp(uri as string); }}
          style={{ marginStart: 'auto', minHeight: layout.touchTargetMin, minWidth: layout.touchTargetMin, justifyContent: 'center', paddingHorizontal: space.s12, borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: rgba(c.glassBorder) }}>
          <Txt v="caption" bold>{tr('play.openSpotify')}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
