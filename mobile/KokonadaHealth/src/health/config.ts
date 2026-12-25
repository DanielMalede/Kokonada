// App configuration. Point BACKEND_URL at your own backend (must be https://).
// The tracked value is a placeholder under the reserved `.invalid` TLD (RFC 2606), so a build
// that still carries it fails at name resolution and never sends a stored token anywhere.
export const BACKEND_URL = 'https://your-backend.invalid';

// OAuth 2.0 *Web* client ID from Google Cloud Console. MUST equal the backend's
// GOOGLE_CLIENT_ID (it is the token audience the backend verifies). Not the Android
// client ID — the Android OAuth client is matched separately by package + SHA-1.
export const GOOGLE_WEB_CLIENT_ID = 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com';

// Spotify App Remote identity, read at import time by spotifyRemoteAdapter's native
// configure(). SPOTIFY_CLIENT_ID is your Spotify Developer Dashboard app id (public —
// it ships in the app binary; set it to enable Spotify playback). SPOTIFY_REDIRECT_URI
// is a Dashboard registration match key, not a browser redirect target: a fixed, public,
// non-secret constant that must match the uri registered on the Dashboard.
export const SPOTIFY_CLIENT_ID = 'YOUR_SPOTIFY_CLIENT_ID';
export const SPOTIFY_REDIRECT_URI = 'kokonadahealth://spotify-callback';

// 30 days (DEC-212, R-13). Thirty days is what Health Connect grants without
// READ_HEALTH_DATA_HISTORY, which the app no longer asks for; the two move together.
export const HISTORY_DAYS = 31;

export const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';
