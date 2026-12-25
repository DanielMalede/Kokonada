// One label for every row, door and link-back that leads to Spotify (compliance review, UI-1037): Spotify on the phone says what the press
// does ("PLAY ON SPOTIFY" on a song, "OPEN SPOTIFY" on the door or a link-back); Spotify missing says what it will do instead, "GET SPOTIFY
// FREE", as the board's strip does (`well.missing.btn`). Only a check that said "missing" changes it: unknown keeps the plain words, as the strip does.
import { useApp, useT } from '../../../app/AppContext';
import type { StrKey } from '../../../i18n/v3/t';

export type SpotifyLabelKind = 'play' | 'open';

export const spotifyLabelKey = (kind: SpotifyLabelKind, installed: boolean | null): StrKey =>
  installed === false ? 'well.missing.btn' : kind === 'play' ? 'upnext.playOn' : 'play.openSpotify';

/** The words, for the Spotify on this phone. */
export function useSpotifyLabel(kind: SpotifyLabelKind): string {
  const tr = useT();
  const installed = useApp((s) => s.device.spotifyInstalled);
  return tr(spotifyLabelKey(kind, installed));
}
