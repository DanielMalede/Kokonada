'use strict';

const axios = require('axios');
const spotify = require('./spotify');

// D-1 Option A (approved 2026-07-08): the hidden per-user "Kokonada Session" playlist —
// the playback TRANSPORT for the Spotify App Remote. App Remote cannot set an ad-hoc
// queue (queue() is append-only, no clear/remove), so absolute queue parity requires a
// CONTEXT Spotify natively executes: this private playlist, rewritten in place on every
// generation, played via its context URI. It is NOT the removed user-facing Export —
// private, never surfaced in-app, one per user, reused forever.

const BASE_API = 'https://api.spotify.com/v1';
const PLAYLIST_NAME = 'Kokonada Session';
const PLAYLIST_DESCRIPTION = 'Your current Kokonada soundscape — managed automatically, updates with every generation.';
const MAX_URIS = 100; // Spotify PUT /items replace limit (we send 50)
// BE-592: the grant this writer needs. A 403 while it is granted is the endpoint refusing the app,
// not a missing permission (withFreshToken types it endpoint_rejected).
const WRITE_SCOPE = { requiredScope: 'playlist-modify-private' };
// SEC-R6-3: the same bound as the service's other Spotify calls. A call that never answers would hold the
// run's playlist_ready until the generation wall clock.
const CALL_TIMEOUT_MS = 8000;
// A create that times out may still have succeeded on Spotify's side (its id never reached us), and a
// retry would leave a second private playlist behind. Spotify has no idempotency key and finding the
// first one would need a playlist-read scope the app does not ask for, so the create is not retried for
// this long: the run falls back to plain track playback (the attach already fails open), which bounds the
// strays to one per user per window.
const CREATE_UNCERTAIN_MS = 30 * 60_000;
const _createUncertainUntil = new Map(); // user id -> deadline (in-process, by design)
function _resetCreateUncertain() { _createUncertainUntil.clear(); } // test hook
const isTimeout = (e) => e?.code === 'ECONNABORTED' || e?.code === 'ETIMEDOUT';

// Tag whichever step failed so a fail-open in the caller is diagnosable (which Spotify
// call 403'd — profile-read vs create vs replace all surface as the same typed error).
function tagOp(op, err) {
  if (err && !err.op) err.op = op;
  throw err;
}

async function createSessionPlaylist(user) {
  const key = String(user?._id ?? '');
  const until = _createUncertainUntil.get(key) ?? 0;
  if (Date.now() < until) {
    throw Object.assign(new Error('a session-playlist create timed out earlier; not retried yet'), { code: 'session_playlist_create_uncertain' });
  }
  _createUncertainUntil.delete(key);
  return spotify.withFreshToken(user, async (token) => {
    // POST /me/playlists is Spotify's current "Create Playlist" endpoint; it creates the
    // playlist for the authenticated user directly, so the prior GET /me (just to learn the
    // user id for the deprecated /users/{id}/playlists path) is no longer needed.
    const { data: playlist } = await axios
      .post(
        `${BASE_API}/me/playlists`,
        { name: PLAYLIST_NAME, public: false, description: PLAYLIST_DESCRIPTION },
        { headers: { Authorization: `Bearer ${token}` }, timeout: CALL_TIMEOUT_MS },
      )
      .catch((e) => {
        if (isTimeout(e)) _createUncertainUntil.set(key, Date.now() + CREATE_UNCERTAIN_MS);
        return tagOp('POST /me/playlists', e);
      });
    return playlist.id;
  }, WRITE_SCOPE);
}

async function replaceTracks(user, playlistId, uris) {
  return spotify.withFreshToken(user, async (token) => {
    // BE-592: Update Playlist Items is PUT /playlists/{id}/items since Spotify's February 2026
    // update; PUT /playlists/{id}/tracks was removed and answers 403.
    await axios
      .put(
        `${BASE_API}/playlists/${encodeURIComponent(playlistId)}/items`,
        { uris: uris.slice(0, MAX_URIS) },
        { headers: { Authorization: `Bearer ${token}` }, timeout: CALL_TIMEOUT_MS },
      )
      .catch((e) => tagOp('PUT /playlists/{id}/items', e));
  }, WRITE_SCOPE);
}

/**
 * Rewrite the user's session playlist with this generation's URIs, creating it on first
 * use and self-healing if the user deleted it (404 → recreate once). Persists the
 * playlist id on the User doc so every later generation is a single PUT.
 * @returns {{ playlistId: string, contextUri: string }}
 */
async function writeSessionPlaylist(user, uris) {
  if (!Array.isArray(uris) || uris.length === 0) throw new Error('no uris to write');

  let playlistId = user.spotifySessionPlaylistId || null;
  if (!playlistId) {
    playlistId = await createSessionPlaylist(user);
    user.spotifySessionPlaylistId = playlistId;
    await user.save();
  }

  try {
    await replaceTracks(user, playlistId, uris);
  } catch (err) {
    // The user deleted/unfollowed the hidden playlist — recreate once and retry.
    if (err.response?.status === 404) {
      playlistId = await createSessionPlaylist(user);
      user.spotifySessionPlaylistId = playlistId;
      await user.save();
      await replaceTracks(user, playlistId, uris);
    } else {
      throw err;
    }
  }

  return { playlistId, contextUri: `spotify:playlist:${playlistId}` };
}

/**
 * BE-417: the same playlist with another order, while it plays: one full replace of the one that is there. Never creates
 * one: the phone plays the playlist the build attached, so a new one would change nothing it hears.
 */
async function rewriteSessionPlaylist(user, uris) {
  if (!user.spotifySessionPlaylistId || !Array.isArray(uris) || uris.length === 0) return;
  await replaceTracks(user, user.spotifySessionPlaylistId, uris);
}

module.exports = { writeSessionPlaylist, rewriteSessionPlaylist, PLAYLIST_NAME, _resetCreateUncertain };
