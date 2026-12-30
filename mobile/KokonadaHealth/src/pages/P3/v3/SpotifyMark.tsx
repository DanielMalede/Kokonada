// The Spotify attribution that rides beside every item whose metadata or cover is drawn from Spotify: the full
// Spotify logo, the words "content from Spotify" and a link-back to the exact item on screen (OPEN SPOTIFY, which
// opens the item through the device layer; the device layer chooses the app or Spotify's own page). Never
// inside recommendation copy: nothing here implies Spotify chose the music. With no linkable URI the logo and the
// words stay and there is no control (never a dead button). Compliance C1 and C2.
// The logo is Spotify's own file, white on a dark ground and black on a light one, never recoloured or restyled; the
// prototype's dashed "full Spotify logo" box (L447) stands for it. In the track sheet it sits on Spotify's near-black chip
// (L943: #191414, 8dp corners, 8/10 padding) beside the OPEN SPOTIFY pill.
import React from 'react';
import { Image, View } from 'react-native';
import { useActions, useT } from '../../../app/AppContext';
import { GlassButton, Txt, useUi } from '../../../app/ui/primitives';
import { space } from '../../../app/theme/pebble';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { pm } from '../../pageMetrics';
import { useSpotifyLabel } from './spotifyLabel';

// The official files scaled down to the densities they are drawn at (assets/brand/spotify/screen/, nothing else changed): React
// Native decodes a bundled picture at its full size, and the official 3432 x 940 files held 13 MB each.
const LOGO = {
  night: require('../../../../assets/brand/spotify/screen/Spotify_Full_Logo_RGB_White.png'),
  day: require('../../../../assets/brand/spotify/screen/Spotify_Full_Logo_RGB_Black.png'),
};
/** Both logo files, for the app to have them decoded before a page asks (PictureCache). */
export const SPOTIFY_LOGOS = [LOGO.night, LOGO.day];
// Spotify's own icon (the 2024 icon pack), for a row that names Spotify: white by night, black by day.
const ICON = {
  night: require('../../../../assets/brand/spotify/screen/Spotify_Primary_Logo_RGB_White.png'),
  day: require('../../../../assets/brand/spotify/screen/Spotify_Primary_Logo_RGB_Black.png'),
};
export const SPOTIFY_ICONS = [ICON.night, ICON.day];
/** Spotify's rules: never under 21dp, with half its size clear on every side. */
const ICON_DP = space.s24;
/** The box it stands in, as wide as the other rows' tiles, with no edge and no fill: what it leaves around the icon and the row's
 *  gap to the words are the clear space. Decoration: the row says "Spotify". */
const ICON_BOX = 36;
export function SpotifyIconTile() {
  const { theme } = useUi();
  return (
    <View testID="spotify-icon-tile" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: ICON_BOX, height: ICON_BOX, alignItems: 'center', justifyContent: 'center' }}>
      <Image testID="spotify-icon" source={theme === 'night' ? ICON.night : ICON.day} resizeMode="contain" fadeDuration={0} style={{ width: ICON_DP, height: ICON_DP }} />
    </View>
  );
}

// The proportions of the official Full logo file (3432 x 940); the height is a spacing step, the width follows.
const LOGO_H = space.s24;
/** Spotify's rule: the full logo is never under 70dp wide, so never under 20dp high (20 x 3432/940 = 73). */
export const LOGO_MIN_H = space.s20;
/** The owner's ruling of 22 Dec: at most 20 items of Spotify's in one list until Spotify answers; a list ends with a row that opens Spotify. */
export const SPOTIFY_LIST_MAX = 20;

/** The URIs the link-back opens (the device layer chooses the app or Spotify's page); anything else gets no control. */
export const isLinkable = (uri: string | null | undefined): uri is string => !!uri && /^spotify:(track|album|playlist):[A-Za-z0-9]+$/.test(uri);

/** The full Spotify logo, as Spotify supplies it: white on a dark ground (`on: 'dark'`), black on a light one. Never recoloured. */
export function SpotifyLogo({ on, height = LOGO_H }: { on: 'dark' | 'light'; height?: number }) {
  const tr = useT();
  const h = Math.max(height, LOGO_MIN_H);
  return (
    <Image testID="spotify-logo" source={on === 'dark' ? LOGO.night : LOGO.day} resizeMode="contain" fadeDuration={0} accessibilityRole="image" accessibilityLabel={tr('trackfull.logo')}
      style={{ width: Math.round(h * (3432 / 940)), height: h }} />
  );
}

/**
 * `chip`: the logo on Spotify's near-black chip with the OPEN SPOTIFY pill at the other end, the words under them (the track
 * sheet). `inline`: the logo and the words in a row, no control (a list whose rows each carry their own link-back).
 */
export function SpotifyMark({ uri, variant = 'chip' }: { uri: string | null; variant?: 'chip' | 'inline' }) {
  const tr = useT();
  const a = useActions();
  const { theme } = useUi();
  const openLabel = useSpotifyLabel('open');
  const linkable = isLinkable(uri);
  if (variant === 'inline') {
    return (
      <View testID="spotify-mark" style={{ flexDirection: 'row', alignItems: 'center', gap: space.s8, flexShrink: 1 }}>
        <SpotifyLogo on={theme === 'night' ? 'dark' : 'light'} height={20} />
        <Txt v="caption" tone={3} style={{ flexShrink: 1 }}>{tr('play.fromSpotify')}</Txt>
      </View>
    );
  }
  return (
    <View testID="spotify-mark" style={{ gap: space.s8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View testID="spotify-chip" style={{ backgroundColor: PEBBLE.constant.spotifyPlate.hex, borderRadius: pm.n8, paddingVertical: space.s8, paddingHorizontal: pm.n10, flexDirection: 'row' }}>
          <SpotifyLogo on="dark" />
        </View>
        {linkable ? <GlassButton testID="spotify-linkback" size="pill" caps label={openLabel} onPress={() => { void a.spotifyOpenApp(uri); }} /> : null}
      </View>
      <Txt v="caption" tone={3}>{tr('play.fromSpotify')}</Txt>
    </View>
  );
}
