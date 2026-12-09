import { SpotifyRemote } from '@kokonada/spotify-remote';
import { NEEDS_SIGN_IN, type RemoteConnectOptions, type SpotifyRemoteLike } from './spotifyController';
import { SPOTIFY_CLIENT_ID, SPOTIFY_REDIRECT_URI } from '../../health/config';

// Configure the native module once with app identity (dashboard-registered client +
// redirect). App Remote authorizes on-device; there is no access token — connect()
// takes none and the token passed by the controller is intentionally ignored.
//
// Guard this import-time side effect: the native configure() is @NonNull on both args,
// so a missing value (undefined / null / empty string) red-boxes the app at LAUNCH,
// before any UI renders. Degrade instead — warn once naming what's missing and skip the
// native call; Spotify playback stays unavailable until identity is configured, but the
// app still starts. Never throws.
const missingSpotifyConfig = [
  SPOTIFY_CLIENT_ID ? null : 'SPOTIFY_CLIENT_ID',
  SPOTIFY_REDIRECT_URI ? null : 'SPOTIFY_REDIRECT_URI',
].filter(Boolean);
if (missingSpotifyConfig.length === 0) {
  SpotifyRemote.configure(SPOTIFY_CLIENT_ID, SPOTIFY_REDIRECT_URI);
} else {
  console.warn(
    `[spotifyRemoteAdapter] Skipping SpotifyRemote.configure — missing ${missingSpotifyConfig.join(', ')} ` +
      'in src/health/config.ts. Spotify playback will be unavailable until it is configured.',
  );
}

// Native code for the SDK's AuthenticationFailedException (no usable grant for this signing key).
export const AUTH_FAILED = 'AUTH_FAILED';

// Terminal for the process: the Auth SDK's authorize() was rejected with AUTHENTICATION_SERVICE_UNAVAILABLE,
// i.e. Spotify does not recognise this app + signing key (a dashboard registration matter, not something a
// retry or another login screen can fix). Device evidence: every play reopened the login Activity and failed
// in ~0.6 s. Latched until an explicit interactive reconnect (signIn).
export const SPOTIFY_APP_NOT_REGISTERED = 'SPOTIFY_APP_NOT_REGISTERED';
let appNotRegistered = false;
const notRegisteredError = () =>
  Object.assign(new Error('Spotify does not recognise this app — playback is unavailable'), { code: SPOTIFY_APP_NOT_REGISTERED });

// Track event unsubscribers so removeAllListeners can detach them.
let offDisconnect: (() => void) | null = null;
let offPlayerState: (() => void) | null = null;

export const spotifyRemoteAdapter: SpotifyRemoteLike = {
  connect: async (_token: string, options?: RemoteConnectOptions) => {
    // Latch: fail fast, touching neither the native connect nor the login Activity. Only an explicit
    // interactive request (the sign-in action) lifts it and tries once more.
    if (appNotRegistered) {
      if (options?.interactive !== true) throw notRegisteredError();
      appNotRegistered = false;
    }
    // AUTHORIZE-ONCE (D-1): a silent connect first — the native handshake authenticates
    // against Spotify's cached grant with NO UI. Only an authorization-required failure runs
    // the one-time authorize() Activity. The old unconditional authorize() launched Spotify's
    // login Activity on EVERY connect — that was the foreground steal the device QA caught.
    //
    // Two SDK failures mean "no on-device grant yet" and BOTH need authorize():
    //   • NotLoggedInException      → code NOT_LOGGED_IN
    //   • UserNotAuthorizedException → "Explicit user authorization is required…" (device QA
    //     hit this; the native layer now also maps it to NOT_LOGGED_IN, but we match the code
    //     AND the message so a stale native build still recovers instead of dead-ending).
    //   • AuthenticationFailedException → code AUTH_FAILED, message "AUTHENTICATION_SERVICE_UNAVAILABLE"
    //     (row #104): a fresh install signed with a NEW key has no grant either. A stale native build
    //     reports it as CONNECTION_FAILED, so the message is matched too. If the connect STILL fails
    //     with it after the one authorize(), it surfaces as code AUTH_FAILED (open Spotify, sign in) —
    //     never a loop.
    try {
      await SpotifyRemote.connect();
    } catch (err: any) {
      const code = String(err?.code ?? '');
      const msg = String(err?.message ?? '');
      const authFailed = code === AUTH_FAILED || /AUTHENTICATION_SERVICE_UNAVAILABLE/i.test(msg);
      const needsAuth =
        authFailed ||
        code === 'NOT_LOGGED_IN' ||
        code === 'USER_NOT_AUTHORIZED' ||
        /NOT_LOGGED_IN|authorization is required|not logged in/i.test(`${code} ${msg}`);
      // (C-P3-1, RA-53) A non-interactive connect never opens the login Activity: it reports that only
      // the sign-in action can connect. Absent options keep v1's behaviour (authorize here).
      if (needsAuth && options?.interactive === false) {
        throw Object.assign(new Error('Spotify sign-in is required'), { code: NEEDS_SIGN_IN });
      }
      if (needsAuth) {
        try {
          await SpotifyRemote.authorize();
        } catch (authErr: any) {
          if (/AUTHENTICATION_SERVICE_UNAVAILABLE/i.test(String(authErr?.message ?? ''))) {
            appNotRegistered = true;
            throw notRegisteredError();
          }
          throw authErr;
        }
        try {
          await SpotifyRemote.connect();
        } catch (second: any) {
          const secondMsg = String(second?.message ?? '');
          if (authFailed && (second?.code === AUTH_FAILED || /AUTHENTICATION_SERVICE_UNAVAILABLE/i.test(secondMsg))) {
            throw Object.assign(new Error('Spotify did not authorize this app — open Spotify and sign in'), { code: AUTH_FAILED });
          }
          throw second;
        }
      } else {
        throw err;
      }
    }
  },
  disconnect: async () => { await SpotifyRemote.disconnect(); },
  isConnectedAsync: () => SpotifyRemote.isConnected(),
  playUri: async (uri: string) => { await SpotifyRemote.playUri(uri); },
  // D-1 context playback: start the session-playlist context at a position, deterministic
  // (shuffle/repeat forced off, best-effort — a failure must not kill playback).
  playContext: async (contextUri: string, index: number) => {
    await SpotifyRemote.playUri(contextUri);
    if (index > 0) await SpotifyRemote.skipToIndex(contextUri, index);
    try { await SpotifyRemote.setShuffle(false); await SpotifyRemote.setRepeat(0); } catch { /* cosmetic */ }
  },
  skipToIndex: async (contextUri: string, index: number) => { await SpotifyRemote.skipToIndex(contextUri, index); },
  skipNext: async () => { await SpotifyRemote.skipNext(); },
  skipPrevious: async () => { await SpotifyRemote.skipPrevious(); },
  pause: async () => { await SpotifyRemote.pause(); },
  resume: async () => { await SpotifyRemote.resume(); },
  getPlayerState: async () => {
    const s = await SpotifyRemote.getPlayerState();
    return { isPaused: !!s?.isPaused, track: s?.trackUri ? { uri: s.trackUri } : undefined };
  },
  // Resolve the current track's cover art client-side (App Remote imagesApi → local
  // file:// path) — mirrors how the web read art off the Playback SDK, no Web API 403.
  getTrackImage: async (imageUri: string) => SpotifyRemote.getTrackImage(imageUri),
  addListener: (event: string, cb: (...args: any[]) => void) => {
    if (event === 'remoteDisconnected') offDisconnect = SpotifyRemote.onRemoteDisconnected(cb);
    // D-1: native PlayerState stream (auto-advance / pause / in-Spotify jumps).
    if (event === 'playerStateChanged') offPlayerState = SpotifyRemote.onPlayerStateChanged(cb);
  },
  removeAllListeners: () => {
    offDisconnect?.(); offDisconnect = null;
    offPlayerState?.(); offPlayerState = null;
  },
};

// Readiness gate replacing the old token fetch: App Remote can only connect when the
// Spotify app is installed. Returns a non-null sentinel so the controller's getToken
// gate passes; null (not installed / error) makes the controller stay disconnected.
export async function getSpotifyReadiness(): Promise<string | null> {
  try {
    return (await SpotifyRemote.isSpotifyInstalled()) ? 'ready' : null;
  } catch {
    return null;
  }
}
