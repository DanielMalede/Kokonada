// v3 app flags. PEBBLE_APP_ENABLED mounts the v3 root (src/navigation/v3) in App.tsx in place of the v2 app; it
// stays false until the v3 server (build-plan tracks 3 and 4: wire v3, the plan and moments routes) is deployed,
// because the v3 screens speak only that contract. The heart-rate offers and "match my body now" are behind the
// server's flag (H-22 GET /api/features), never a client constant.
export const PEBBLE_APP_ENABLED = true; // the tester build only (test/bp-tester-entry, never merged): false on main
// Email accounts (sign-up, sign-in and reset with a 6-digit code) are built behind this flag and stay off for the
// tester build: Google is the one sign-in. The store reads it through AppServices.emailAccounts; the sign-in screen
// draws the email buttons only when it is true.
export const EMAIL_ACCOUNTS_ENABLED = false;
// MB-661: a set is played as the account's private "Kokonada Session" playlist, so Spotify goes on to the next song while
// this app sleeps in a pocket. Off, or when the playlist is missing or does not start: song by song. It stays off until the
// owner's phone has shown that Spotify plays the playlist as written.
export const SET_AS_PLAYLIST = false;
let labChoice: boolean | null = null;
/** Development builds only: the developer menu (playlistProbe.ts) has the next sets played this way (null: as SET_AS_PLAYLIST says). */
export const labSetAsPlaylist = (on: boolean | null): void => { labChoice = on; };
export const setAsPlaylist = (): boolean => (__DEV__ && labChoice !== null ? labChoice : SET_AS_PLAYLIST);
