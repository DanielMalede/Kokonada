const axios = require('axios');
const { URLSearchParams } = require('url');
const { withRetry } = require('../utils/retry');
const { toDiscoveryQuery } = require('./discovery/discoveryQuery');
const User = require('../models/User');
const { enabled } = require('../utils/envFlag');
const { artistGenreTaggingEnabled } = require('../utils/spotifyFlags');

const BASE_AUTH = 'https://accounts.spotify.com';
const BASE_API  = 'https://api.spotify.com/v1';

// Spotify Web API limits since the February 2026 change (developer.spotify.com, "Web API
// Changelog - February 2026"): GET /search takes `limit` 1-10 (was 1-50). GET /playlists/{id}/items
// allows up to 100 entries a page; 50 is used here.
const SEARCH_LIMIT_MAX = 10;
const PLAYLIST_ITEMS_PAGE_MAX = 50;
function clampSearchLimit(n) {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.min(SEARCH_LIMIT_MAX, Math.max(1, v)) : 1;
}

// Least privilege: only scopes the code actually uses. NOTE: re-granting a new
// scope requires each user to reconnect Spotify once — the affected endpoint
// detects the 403 (insufficient_scope) and prompts the reconnect.
// Dropped user-read-private / user-read-email: getProfile() only hits /me to verify the
// token works and DISCARDS the result, so the user's email/subscription details are never
// consumed — requesting those scopes would be over-asking with no functional use.
const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  // OPS-587 (DEC-194 item 137): user-top-read and user-read-recently-played are no longer asked
  // for. Their only reader was the taste-profile build, and the server builds no profile from
  // Spotify data (Spotify Developer Policy §III.13). A token granted before keeps them until the
  // next reconnect; nothing calls the endpoints they open.
  // Required for the Like path: GET /me/library/contains (areTracksSaved) reads whether a track
  // is already in Liked Songs.
  'user-library-read',
  // OPS-587 / BE-310: playlist-read-private and playlist-read-collaborative are no longer asked for
  // either. The user's own playlists (/me/playlists) were read only by the taste-profile build,
  // which reads no Spotify data now; getVibePlaylistTracks reads searched PUBLIC playlists, which
  // need neither scope. A token granted before keeps them until the next reconnect.
  // Required to save/remove "Liked Songs" (PUT/DELETE /me/library) for the Like
  // button. Another scope add → existing users must reconnect once; the save
  // endpoint detects the 403 and prompts a reconnect.
  'user-library-modify',
  // D-1 Option A (approved 2026-07-08): a single hidden app-managed "Kokonada Session"
  // playlist is the playback TRANSPORT for App Remote — playing it as a context gives
  // absolute queue parity (skipNext/skipToIndex operate on OUR order). This is NOT the
  // removed user-facing playlist Export (which stays deleted); the playlist is private,
  // invisible in-app, and rewritten in place each generation. Scope add → reconnect once.
  'playlist-modify-private',
  'streaming',
].join(' ');

function getAuthHeader() {
  const creds = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  return `Basic ${creds}`;
}

// Step 1: Build the URL the user is redirected to
function getAuthUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id:     process.env.SPOTIFY_CLIENT_ID,
    scope:         SCOPES,
    redirect_uri:  process.env.SPOTIFY_REDIRECT_URI,
    state,
    // Force the consent dialog on every connect/reconnect. When a new scope is
    // added (e.g. playlist-modify-*, user-library-modify), a stored token minted
    // before it lacks the scope and Export/Like 409. With show_dialog=false Spotify
    // silently reuses the old grant on reconnect and never re-grants — leaving the
    // user stuck "connected but failing". true re-prompts so the fresh token always
    // carries the full current scope set.
    show_dialog:   'true',
  });
  return `${BASE_AUTH}/authorize?${params}`;
}

// Step 2: Exchange authorization code for access + refresh tokens
async function exchangeCode(code) {
  const { data } = await axios.post(
    `${BASE_AUTH}/api/token`,
    new URLSearchParams({
      grant_type:   'authorization_code',
      code,
      redirect_uri: process.env.SPOTIFY_REDIRECT_URI,
    }),
    {
      headers: {
        Authorization: getAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 8000,
    }
  );
  return {
    accessToken:  data.access_token,
    refreshToken: data.refresh_token,
    expiresAt:    Date.now() + data.expires_in * 1000,
    // The space-separated scopes Spotify actually GRANTED. Captured so we can tell
    // (and show the client) whether the token has user-library-modify / playlist-modify-*
    // instead of only discovering it via a 403 on Like/Export. (audit #5)
    scope:        data.scope || '',
  };
}

// BE-053 (CMP-139) — what a failed token refresh means. Only `revoked` (a 400 `invalid_grant`: the
// user revoked the grant on Spotify's side, or Spotify expired it) can ever lead to a purge, and only
// after the re-check in services/privacy/spotifyRevocation.js. `client` is OUR credentials or request
// (one bad deploy would fail every user at once — it must never touch anyone's data); `transient` is
// Spotify's side or the network; `unknown` is a 400/401 we cannot read. Spotify answers
// `invalid_grant` with a 400 (RFC 6749 §5.2), so a 401 carrying it is not trusted as a revocation.
const CLIENT_ERRORS = new Set(['invalid_client', 'unauthorized_client', 'invalid_request']);

function classifyRefreshError(err) {
  const status = err?.response?.status;
  if (!status || status === 429 || status >= 500) return 'transient';
  const code = typeof err.response.data?.error === 'string' ? err.response.data.error : null;
  if (status === 400 && code === 'invalid_grant') return 'revoked';
  if (code && CLIENT_ERRORS.has(code)) return 'client';
  return 'unknown';
}

// Refresh an expired access token using the stored refresh token.
// A 400/401 from Spotify's token endpoint is not a transient error: the refresh
// token has been revoked/expired, or SPOTIFY_CLIENT_ID/SECRET are wrong. There
// is no automatic recovery — the user must reconnect Spotify. We log Spotify's
// real status + error body (e.g. `invalid_grant` vs `invalid_client`) so the
// true cause is visible, and surface a typed `reconnect_required` error instead
// of an opaque 400 the frontend can't act on. The error carries `reason` (the
// class above) for the server; errorHandler never puts it on the wire.
async function refreshAccessToken(refreshToken) {
  let data;
  try {
    ({ data } = await axios.post(
      `${BASE_AUTH}/api/token`,
      new URLSearchParams({
        grant_type:    'refresh_token',
        refresh_token: refreshToken,
      }),
      {
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 8000,
      }
    ));
  } catch (err) {
    const status = err.response?.status;
    console.error('[spotify] token refresh failed', {
      status,
      error: err.response?.data?.error ?? err.message,
      description: err.response?.data?.error_description,
    });
    if (status === 400 || status === 401) {
      throw Object.assign(
        new Error('Spotify session expired — reconnect Spotify'),
        { statusCode: 401, code: 'reconnect_required', reason: classifyRefreshError(err) },
      );
    }
    throw err; // network / 5xx — surface as a server error, not a reconnect prompt
  }
  return {
    accessToken:  data.access_token,
    refreshToken: data.refresh_token || refreshToken, // Spotify may or may not rotate it
    expiresAt:    Date.now() + data.expires_in * 1000,
  };
}

const notConnected = () => Object.assign(new Error('Spotify not connected'), { statusCode: 400, code: 'spotify_not_connected' });

// BE-053 F6: the backoff before each retry of a token write that threw (two retries). Spotify may
// rotate the refresh token on every refresh and retire the old one, so dropping the token it has just
// issued over ONE failed write turns the next refresh into an invalid_grant — a false revocation marker.
const DEFAULT_TOKEN_WRITE_BACKOFF_MS = Object.freeze([100, 400]);
let tokenWriteBackoffMs = DEFAULT_TOKEN_WRITE_BACKOFF_MS;
function _setTokenWriteBackoff(ms = DEFAULT_TOKEN_WRITE_BACKOFF_MS) { tokenWriteBackoffMs = ms; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// HX-2 H1/N3 — store a refreshed token ONLY over the token the refresh started from. The user doc
// a caller holds may have been read before a disconnect (a generation in flight); saving it would
// write the token back after the disconnect deleted it, and the daily sweep would then take the
// account for reconnected and drop the erasure it still owes. So the write is a compare-and-set on
// the prior blob, never `user.save()`. On a miss the stored token is re-read:
//   • gone  → the account was disconnected: nothing is written, spotify_not_connected;
//   • there → another refresh (or a reconnect) won the race: use what is stored, write nothing.
// The in-memory doc is left clean either way, so a later save for another reason cannot rewrite it.
async function persistRefreshedToken(user, priorBlob, refreshed) {
  if (!priorBlob) throw notConnected();
  user.setToken('spotifyToken', refreshed);
  // BE-053: a refresh that worked proves the grant is alive, so it clears a revocation marker in
  // the same write. The write is the same on every try: the refreshed token, over the prior blob.
  const write = () => User.updateOne(
    { _id: user._id, 'spotifyToken.blob': priorBlob },
    { $set: { spotifyToken: { blob: user.spotifyToken.blob }, spotifyRevocationSuspectedAt: null } },
  );
  let res;
  let attempts = 0;
  for (;;) {
    attempts += 1;
    try {
      res = await write();
      break;
    } catch (err) {
      if (attempts <= tokenWriteBackoffMs.length) {
        await sleep(tokenWriteBackoffMs[attempts - 1]);
        continue;
      }
      console.warn(`[spotify] token write retried: attempts=${attempts} stored=false`);
      // Every try failed: put the doc back as it was read, so a later save cannot store this token.
      user.spotifyToken = { blob: priorBlob };
      user.unmarkModified?.('spotifyToken');
      throw err;
    }
  }
  if (attempts > 1) console.warn(`[spotify] token write retried: attempts=${attempts} stored=true`);
  if (res?.matchedCount === 1) {
    user.unmarkModified?.('spotifyToken');
    return refreshed.accessToken;
  }
  const current = await User.findById(user._id).select('spotifyToken').lean();
  user.spotifyToken = current?.spotifyToken?.blob ? { blob: current.spotifyToken.blob } : null;
  user.unmarkModified?.('spotifyToken');
  const adopted = user.spotifyToken ? user.getToken('spotifyToken') : null;
  if (!adopted) throw notConnected();
  return adopted.accessToken;
}

// BE-053 (CMP-139) — a 400 `invalid_grant` is only a SUSPECTED revocation. The stored blob is read
// again first: if it is no longer the one this refresh started from, another refresh (which rotated
// the refresh token Spotify then retired) or a reconnect won the race, and its token is adopted — no
// marker. Otherwise spotifyRevocationSuspectedAt is set by compare-and-set over that same blob and a
// null marker, so a second failure keeps the first date and a reconnect landing in between is never
// marked. Nothing is deleted here: the re-check and the purge live in services/privacy/
// spotifyRevocation.js (kept out of this module, which many tests mock around). Returns the adopted
// access token, or null when the caller should throw its reconnect_required error.
// `markAt` (RA-11): the daily token-health run stamps its marks with the run's start, the clock its
// cutoffs use, so a mark made hours into a long pass never counts a day late. An in-app refresh passes
// none and keeps the real clock, which REVOCATION_DAY_GRACE_MS covers.
async function markRevocationSuspected(user, priorBlob, markAt) {
  const current = await User.findById(user._id).select('spotifyToken').lean();
  const storedBlob = current?.spotifyToken?.blob ?? null;
  if (!storedBlob) return null; // disconnected meanwhile: nothing to mark
  if (storedBlob !== priorBlob) {
    user.spotifyToken = { blob: storedBlob };
    user.unmarkModified?.('spotifyToken');
    return user.getToken('spotifyToken')?.accessToken ?? null;
  }
  try {
    await User.updateOne(
      { _id: user._id, 'spotifyToken.blob': priorBlob, spotifyRevocationSuspectedAt: null },
      { $set: { spotifyRevocationSuspectedAt: markAt || new Date() } },
    );
  } catch (err) {
    // The marker is best-effort: the next failed refresh (or the daily token-health run) sets it.
    console.error('[spotify] revocation marker write failed', { name: err?.name });
  }
  return null;
}

// Refresh the stored token and persist it; on a suspected revocation, mark (or adopt a racing token).
async function refreshStoredToken(user, { markAt } = {}) {
  const stored = user.getToken('spotifyToken');
  if (!stored) throw notConnected();
  const priorBlob = user.spotifyToken?.blob;
  let refreshed;
  try {
    refreshed = await refreshAccessToken(stored.refreshToken);
  } catch (err) {
    if (err.code === 'reconnect_required' && err.reason === 'revoked') {
      const adopted = await markRevocationSuspected(user, priorBlob, markAt);
      if (adopted) return adopted;
    }
    throw err;
  }
  return persistRefreshedToken(user, priorBlob, refreshed);
}

// Get a valid access token — refreshes automatically if within 5 min of expiry
async function getValidToken(user) {
  const stored = user.getToken('spotifyToken');
  if (!stored) throw notConnected();

  const bufferMs = 5 * 60 * 1000;
  if (Date.now() < stored.expiresAt - bufferMs) {
    return stored.accessToken;
  }

  return refreshStoredToken(user);
}

// Run a Spotify API call with the user's valid token. On a 401 (Spotify rejected
// the token despite our 5-min refresh buffer — clock skew, mid-flight expiry, or a
// revoke), force ONE refresh and retry so a save/play never silently fails on a
// stale token. A 403 means the token lacks a required scope (user authorized before
// playlist-modify-* was added) — surface a typed error so the caller can prompt a
// reconnect rather than 500-ing.
async function withFreshToken(user, fn) {
  const token = await getValidToken(user);
  try {
    return await fn(token);
  } catch (err) {
    const status = err.response?.status;
    if (status === 401) {
      return await fn(await refreshStoredToken(user));
    }
    if (status === 403) {
      // Preserve Spotify's OWN reason — a generic "permission missing" made a real 403 (e.g.
      // "You cannot create a playlist for another user", "Insufficient client scope", a
      // dev-mode restriction) undiagnosable. Surface it in the message + attach the raw body.
      const detail =
        err.response?.data?.error?.message ||
        (typeof err.response?.data?.error === 'string' ? err.response.data.error : '') ||
        '';
      throw Object.assign(
        new Error(`Spotify permission missing — reconnect Spotify to grant playlist access${detail ? ` [spotify: ${detail}]` : ''}`),
        { statusCode: 403, code: 'insufficient_scope', spotifyError: err.response?.data ?? null, op: err.op ?? null },
      );
    }
    throw err;
  }
}

// Fetch the user's Spotify profile (used to verify connection)
async function getProfile(accessToken) {
  const { data } = await axios.get(`${BASE_API}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 5000,
  });
  return { spotifyId: data.id, displayName: data.display_name, email: data.email };
}

// ── Listening-history endpoints (post-2024 profile foundation) ──────────────────
// /audio-features and /recommendations are dead for new apps (Spotify, Nov 2024),
// so taste is now inferred from what the user actually listens to: top tracks/
// artists, saved tracks, and recently-played — all still available to every app.

/**
 * The user's top tracks for a listening window.
 * @param {'short_term'|'medium_term'|'long_term'} timeRange
 * @returns {Promise<SpotifyTrack[]>}
 */
async function getTopTracks(accessToken, timeRange = 'medium_term', limit = 50) {
  const { data } = await withRetry(() =>
    axios.get(`${BASE_API}/me/top/tracks`, {
      headers: authHeader(accessToken),
      params:  { limit, time_range: timeRange },
      timeout: 10_000,
    })
  );
  return data.items ?? [];
}

/**
 * The user's top artists for a listening window. Each artist object carries the
 * `genres` array — the accurate genre signal that replaces dead audio-features.
 * @param {'short_term'|'medium_term'|'long_term'} timeRange
 * @returns {Promise<Array<{ id: string, name: string, genres: string[] }>>}
 */
async function getTopArtists(accessToken, timeRange = 'medium_term', limit = 50) {
  const { data } = await withRetry(() =>
    axios.get(`${BASE_API}/me/top/artists`, {
      headers: authHeader(accessToken),
      params:  { limit, time_range: timeRange },
      timeout: 10_000,
    })
  );
  return data.items ?? [];
}

/**
 * The user's recently-played tracks (real-time listening signal).
 * @returns {Promise<SpotifyTrack[]>}
 */
async function getRecentlyPlayed(accessToken, limit = 50) {
  const { data } = await withRetry(() =>
    axios.get(`${BASE_API}/me/player/recently-played`, {
      headers: authHeader(accessToken),
      params:  { limit },
      timeout: 10_000,
    })
  );
  // W4-010: `played_at` lives on the WRAPPER item, and unwrapping used to throw it away —
  // so the one endpoint that knows exactly when the user last heard a track contributed no
  // recency signal at all. Carried as `playedAt` on the track (additive; every existing
  // reader looks at id/name/artists/uri and is unaffected).
  return (data.items ?? [])
    .filter(i => i?.track)
    .map(i => (i.played_at ? { ...i.track, playedAt: i.played_at } : i.track));
}

/**
 * Resolves genres for a set of artist IDs. Spotify's February 2026 Web API change removed the
 * several-artists read (GET /artists?ids=), so each artist is read on its own (GET /artists/{id}),
 * at most MAX_ARTIST_LOOKUPS per call and ARTIST_LOOKUP_CONCURRENCY at a time, so one generation
 * never spends more than that on the rate budget. `genres` is marked deprecated in Spotify's
 * reference and can come back empty: an artist with none is simply untagged.
 * @param {string[]} ids
 * @returns {Promise<Record<string, string[]>>} map of artistId → genres
 */
// A 403 on the artist read (genre data not served to this app) is cached for an hour and
// short-circuits: every generation otherwise wastes round-trips (latency) AND burns the rate
// budget, which slows the discovery fetch enough to trip the client timeout.
// `artistGenresAvailable()` lets the generation pipeline skip the whole (then-useless)
// discovery-tagging layer.
let _artistGenres403Until = 0;
function artistGenresAvailable() { return Date.now() >= _artistGenres403Until; }
function _resetArtistGenresCache() { _artistGenres403Until = 0; } // test hook
// The generation pipeline trips this when a discovery fetch blows its time budget (a 429
// Retry-After storm, not a literal 403) — the SAME remedy applies: skip the Spotify
// discovery/tagging layer for a while so later generations stay fast instead of re-stalling.
// Survives only in-process; resets on restart, which is correct (the rate window recovers).
function markDiscoveryUnavailable(ttlMs = 3_600_000) { _artistGenres403Until = Date.now() + ttlMs; }

// One read per artist since February 2026. The cap covers a whole discovery fetch (the handler's
// DISCOVERY_FETCH_LIMIT is 60 tracks), so no candidate goes untagged because of the cap; callers
// put each track's primary artist first.
const MAX_ARTIST_LOOKUPS = 60;
const ARTIST_LOOKUP_CONCURRENCY = 4;
const SPOTIFY_ID_RE = /^[A-Za-z0-9_-]{1,64}$/; // base62 in production; '_' and '-' are URI-safe

async function getArtistsGenres(accessToken, ids) {
  if (!artistGenreTaggingEnabled()) return {}; // III.13: off unless the owner's switch is set
  const unique = [...new Set((ids || []).filter((id) => typeof id === 'string' && SPOTIFY_ID_RE.test(id)))]
    .slice(0, MAX_ARTIST_LOOKUPS);
  if (!unique.length) return {};
  if (!artistGenresAvailable()) return {}; // known-403 — skip the wasted call

  const map = {};
  let forbidden = false;
  let failed = 0;
  const readOne = async (id) => {
    if (forbidden) return;
    const { data } = await withRetry(() =>
      axios.get(`${BASE_API}/artists/${encodeURIComponent(id)}`, {
        headers: authHeader(accessToken),
        timeout: 10_000,
      })
    );
    if (data?.id) map[data.id] = Array.isArray(data.genres) ? data.genres : [];
  };

  // allSettled: one artist's failure (a 5xx, a timeout, a 404) leaves only that artist untagged;
  // a 403 anywhere marks the read unavailable for an hour, whatever else settled in its chunk.
  let lastError = null;
  for (let i = 0; i < unique.length && !forbidden; i += ARTIST_LOOKUP_CONCURRENCY) {
    const results = await Promise.allSettled(unique.slice(i, i + ARTIST_LOOKUP_CONCURRENCY).map(readOne));
    for (const r of results) {
      if (r.status !== 'rejected') continue;
      const status = r.reason?.response?.status;
      if (status === 403) forbidden = true;
      else if (status !== 404 && status !== 400) { failed += 1; lastError = r.reason; }
    }
  }
  if (forbidden) {
    _artistGenres403Until = Date.now() + 3_600_000; // cache unavailability for 1h
    return {};
  }
  // Every read failed for a reason other than a missing artist: surface it, as the batch read did.
  if (failed > 0 && Object.keys(map).length === 0 && failed === unique.length) throw lastError;
  if (failed > 0) console.warn(`[spotify] artist genre reads failed=${failed} of ${unique.length}`);
  return map;
}

// ── Deep-pagination helpers ───────────────────────────────────────────────────

function authHeader(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

// February 2026: a playlist's entries moved from /playlists/{id}/tracks to /playlists/{id}/items,
// and each entry's object from `track` to `item`. `track` is still read as a fallback, so a
// response in the older shape keeps working.
// Only tracks: an `/items` entry can also be an episode, which must never reach playback.
function playlistEntryTrack(entry) {
  const t = entry?.item ?? entry?.track ?? null;
  if (!t) return null;
  if (t.type && t.type !== 'track') return null;
  if (t.uri && !String(t.uri).startsWith('spotify:track:')) return null;
  return t;
}

/**
 * Fetches every Liked Song for the authenticated user, following all pages.
 * Handles HTTP 429 via withRetry.
 * @returns {Promise<SpotifyTrack[]>}
 */
async function paginateLikedSongs(accessToken) {
  const tracks = [];
  let url = `${BASE_API}/me/tracks?limit=50`;

  while (url) {
    const { data } = await withRetry(() =>
      axios.get(url, { headers: authHeader(accessToken), timeout: 10_000 })
    );
    for (const item of data.items) {
      // W4-010: `added_at` (when the user saved the song) rides on the wrapper item.
      if (item.track?.id) tracks.push(item.added_at ? { ...item.track, addedAt: item.added_at } : item.track);
    }
    url = data.next;
  }

  return tracks;
}

/**
 * Fetches tracks from all of the user's playlists, following all pages for
 * both the playlist list and each playlist's track list.
 * @returns {Promise<SpotifyTrack[]>}
 */
async function paginatePlaylistTracks(accessToken) {
  // Step 1 — collect all playlists
  const playlists = [];
  let plUrl = `${BASE_API}/me/playlists?limit=50`;

  while (plUrl) {
    const { data } = await withRetry(() =>
      axios.get(plUrl, { headers: authHeader(accessToken), timeout: 10_000 })
    );
    playlists.push(...data.items);
    plUrl = data.next;
  }

  // Step 2 — collect all tracks from each playlist
  const tracks = [];

  for (const pl of playlists) {
    let tUrl = `${BASE_API}/playlists/${encodeURIComponent(pl.id)}/items?limit=50`;
    while (tUrl) {
      const { data } = await withRetry(() =>
        axios.get(tUrl, { headers: authHeader(accessToken), timeout: 10_000 })
      );
      for (const entry of data.items ?? []) {
        const t = playlistEntryTrack(entry);
        // W4-010: `added_at` (when the user added the track to the playlist).
        if (t?.id) tracks.push(entry.added_at ? { ...t, addedAt: entry.added_at } : t);
      }
      tUrl = data.next;
    }
  }

  return tracks;
}

/**
 * Fetches audio features for an arbitrary number of track IDs, batching in
 * groups of 100 (the Spotify API hard limit per request).
 * @param {string[]} ids
 * @returns {Promise<SpotifyAudioFeature[]>}
 */
async function batchAudioFeatures(accessToken, ids) {
  if (!ids.length) return [];

  const BATCH = 100;
  const results = [];

  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    const { data } = await withRetry(() =>
      axios.get(`${BASE_API}/audio-features`, {
        headers: authHeader(accessToken),
        params:  { ids: batch.join(',') },
        timeout: 10_000,
      })
    );
    results.push(...data.audio_features.filter(Boolean));
  }

  return results;
}

/**
 * Fetches Spotify track recommendations for a DiscoveryQuery's genre seeds.
 * BE-231: no numeric audio target is sent. The generation core's targets are shaped by health
 * data (a heart-rate band, stored vitals, a sleep note), and the owner's ruling of 2026-10-28 is
 * that Spotify receives no value derived from medical information; the targets filter the
 * results locally, after they come back.
 *
 * @param {string} accessToken
 * @param {{ seed_genres, mood_keywords?, limit? }} query  a DiscoveryQuery's lists
 * @returns {Promise<SpotifyTrack[]>}
 */
async function getRecommendations(accessToken, { seed_genres, mood_keywords = [], limit = 10 }) {
  const validGenres = (seed_genres || []).slice(0, 5);
  if (!validGenres.length) return [];

  try {
    const { data } = await withRetry(() =>
      axios.get(`${BASE_API}/recommendations`, {
        headers: authHeader(accessToken),
        params: {
          seed_genres: validGenres.join(','),
          limit,
        },
        timeout: 8_000,
      })
    );
    return data.tracks ?? [];
  } catch (err) {
    const status = err.response?.status;
    // Spotify deprecated /recommendations (Nov 2024) — apps without prior access
    // get 404/403. Degrade to genre search so discovery still yields real,
    // playable tracks (no audio-target precision, but a working playlist). The
    // mood_keywords (from the LLM) bias the query so results actually match mood.
    if (status === 404 || status === 403) {
      // Expected post-Nov-2024 behaviour (the fallback handles it) — info, not warn.
      console.info(`[spotify] /recommendations unavailable (${status}) — falling back to search`);
      return searchTracksByGenres(accessToken, validGenres, limit, mood_keywords);
    }
    throw err;
  }
}

/**
 * Discovery fallback when /recommendations is unavailable: searches each seed
 * genre (optionally biased by mood keywords) and returns de-duplicated, playable
 * tracks (id + uri + name + artists), the same shape /recommendations returns, so
 * the pipeline is unchanged.
 */
async function searchTracksByGenres(accessToken, genres, limit = 10, keywords = []) {
  // Spotify's /search caps `limit` at 10 since February 2026 (it was 50) — requesting more
  // 400s the whole call.
  const SEARCH_MAX = SEARCH_LIMIT_MAX;
  const per = Math.min(SEARCH_MAX, Math.max(1, Math.ceil(limit / Math.max(genres.length, 1))));
  const collected = [];
  const kw = (keywords || []).filter(Boolean).slice(0, 2).join(' ');

  for (const genre of genres) {
    // Bias by mood keywords first (best mood fit), then plain genre as a fallback.
    // Accumulate across query forms up to `per` so a narrow mood query that
    // returns only a few tracks doesn't starve the genre's yield.
    const queries = kw
      ? [`genre:"${genre}" ${kw}`, `genre:"${genre}"`, `${genre} ${kw}`, genre]
      : [`genre:"${genre}"`, genre];
    let got = 0;
    for (const q of queries) {
      if (got >= per) break;
      try {
        const { data } = await withRetry(() =>
          axios.get(`${BASE_API}/search`, {
            headers: authHeader(accessToken),
            params:  { q, type: 'track', limit: per },
            timeout: 8_000,
          })
        );
        const items = data.tracks?.items ?? [];
        if (items.length) { collected.push(...items); got += items.length; }
      } catch { /* try the next query form / genre */ }
    }
  }

  const seen = new Set();
  const out = [];
  for (const t of collected) {
    if (!t?.id || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Cross-platform translation primitive: find the best Spotify track for a
 * (title, artist) pair — used to map a YouTube-sourced track to a PLAYABLE Spotify
 * URI (playback always happens on Spotify). Returns the top match shaped like the
 * rest of the pipeline (`{ id, uri, name, artist }`) or null when nothing matches.
 */
async function searchTrackUri(accessToken, { title, artist } = {}) {
  const t = (title || '').trim();
  if (!t) return null;
  const a = (artist || '').trim();
  // Most precise query first (field-scoped), then progressively looser free-text so a
  // slightly-off YouTube title/channel still resolves.
  const queries = a
    ? [`track:"${t}" artist:"${a}"`, `${t} ${a}`, t]
    : [`track:"${t}"`, t];
  for (const q of queries) {
    try {
      const { data } = await withRetry(() =>
        axios.get(`${BASE_API}/search`, {
          headers: authHeader(accessToken),
          params:  { q, type: 'track', limit: 1 },
          timeout: 8_000,
        })
      );
      const hit = data.tracks?.items?.[0];
      if (hit?.uri) {
        return { id: hit.id, uri: hit.uri, name: hit.name, artist: hit.artists?.[0]?.name ?? null };
      }
    } catch { /* try the next query form */ }
  }
  return null;
}

// ── Layer 1: vibe-playlist sourcing ──────────────────────────────────────────
// Spotify killed /audio-features + /recommendations, so genre is the only native
// sonic signal — and genre is too coarse (a "rock" track can be a 70 BPM ballad or
// a 180 BPM thrash anthem). Instead of filtering a genre-broad pool after the fact,
// we change the SOURCE: pull candidates from curated vibe playlists ("beast mode",
// "peaceful piano") whose human/algorithmic curation already encodes energy+tempo,
// independent of the genre tag. The pool is later STRICT-personalized to the user's
// taste (a Rock track in "Beast Mode" is dropped for an Afrobeat listener).

// How many playlists to pull per mood query. A few per query, across 2–4 queries,
// is plenty to over-fetch a deep candidate pool without hammering the API.
const VIBE_PLAYLISTS_PER_QUERY = Number(process.env.VIBE_PLAYLISTS_PER_QUERY) || 3;

/**
 * Searches Spotify for playlists matching each vibe query and returns de-duplicated
 * playlist ids. Per-query failures are swallowed so one bad query never sinks the
 * whole sourcing pass.
 * @returns {Promise<string[]>}
 */
async function searchVibePlaylists(accessToken, queries = [], { perQuery = VIBE_PLAYLISTS_PER_QUERY } = {}) {
  const ids = [];
  const seen = new Set();
  for (const q of queries) {
    if (!q) continue;
    try {
      const { data } = await withRetry(() =>
        axios.get(`${BASE_API}/search`, {
          headers: authHeader(accessToken),
          params:  { q, type: 'playlist', limit: clampSearchLimit(perQuery) },
          timeout: 8_000,
        })
      );
      for (const pl of data.playlists?.items ?? []) {
        if (pl?.id && !seen.has(pl.id)) { seen.add(pl.id); ids.push(pl.id); }
      }
    } catch { /* try the next query */ }
  }
  return ids;
}

/**
 * Fetches tracks from the given playlist ids, de-duplicated by track id and capped
 * at `limit`. Skips null items (local/removed tracks). Returns the raw Spotify track
 * shape (id + uri + name + artists) — identical to searchTracksByGenres — so the
 * downstream pipeline is unchanged.
 * @returns {Promise<SpotifyTrack[]>}
 */
// Since February 2026 Spotify returns a playlist's entries only for the user's OWN playlists;
// another owner's playlist comes back as metadata only (and the read lists playlist-read-private,
// which this app does not ask for). So sourcing from searched public playlists yields nothing:
// it is OFF unless VIBE_PLAYLIST_SOURCING=true, and the genre search fills the set.
async function getVibePlaylistTracks(accessToken, playlistIds = [], { limit = 50 } = {}) {
  const per  = Math.min(PLAYLIST_ITEMS_PAGE_MAX, Math.max(1, limit));
  const seen = new Set();
  const out  = [];
  for (const id of playlistIds) {
    if (out.length >= limit) break;
    try {
      const { data } = await withRetry(() =>
        axios.get(`${BASE_API}/playlists/${encodeURIComponent(id)}/items`, {
          headers: authHeader(accessToken),
          params:  { limit: per },
          timeout: 8_000,
        })
      );
      for (const entry of data.items ?? []) {
        const t = playlistEntryTrack(entry);
        if (!t?.id || seen.has(t.id)) continue;
        seen.add(t.id);
        out.push(t);
        if (out.length >= limit) break;
      }
    } catch { /* skip this playlist */ }
  }
  return out;
}

/**
 * Layer-1 discovery orchestrator. When VIBE_PLAYLIST_SOURCING is on (off by default) and a
 * mood attached `playlist_queries`, sources candidates from curated vibe playlists,
 * topping up with the genre search if they under-fill the limit. Otherwise (flag off,
 * or the HR branch with no mood) it degrades to the existing genre path — so any
 * failure is never worse than today's behavior.
 *
 * BE-231: takes a DiscoveryQuery, not the generation params, and runs it through the
 * allow-list again (toDiscoveryQuery) before anything is sent: only seed genres, mood
 * keywords and playlist queries leave, whatever the caller hands in. No query, or one
 * with no lists, sends no request and returns [].
 * @returns {Promise<SpotifyTrack[]>}
 */
async function fetchVibeDiscovery(accessToken, discoveryQuery, { limit = 10 } = {}) {
  const query       = toDiscoveryQuery(discoveryQuery);
  const queries     = query.playlist_queries;
  const sourcingOn  = enabled(process.env.VIBE_PLAYLIST_SOURCING); // off by default since Feb 2026
  const genreSearch = (n) => getRecommendations(accessToken, { seed_genres: query.seed_genres, mood_keywords: query.mood_keywords, limit: n });

  if (!sourcingOn || queries.length === 0) return genreSearch(limit);

  let pool = [];
  try {
    const ids = await searchVibePlaylists(accessToken, queries);
    if (ids.length) pool = await getVibePlaylistTracks(accessToken, ids, { limit });
  } catch (err) {
    console.warn(`[spotify] vibe-playlist sourcing failed — falling back to genre search: ${err.message}`);
  }

  if (pool.length >= limit) return pool.slice(0, limit);

  // Top up to `limit` with genre search, de-duped against the playlist pool. Request
  // the FULL limit (not just the shortfall): the genre search caps its own result
  // before we de-dup, so overlap with the playlist pool would otherwise starve the fill.
  const seen = new Set(pool.map((t) => t.id));
  let topUp = [];
  try {
    topUp = await genreSearch(limit);
  } catch (err) {
    console.warn(`[spotify] genre top-up failed: ${err.message}`);
  }
  for (const t of topUp || []) {
    if (pool.length >= limit) break;
    if (t?.id && !seen.has(t.id)) { seen.add(t.id); pool.push(t); }
  }
  return pool;
}

/**
 * Sends a play command to a Spotify device.
 * @param {string} accessToken
 * @param {string[]} uris  Spotify track URIs — e.g. ['spotify:track:abc123']
 * @param {string} [deviceId]  Device ID from the SDK 'ready' event. Omitted on
 *   mobile (no Web Playback SDK device) — Spotify then plays on the active device.
 */
async function playTracks(accessToken, uris, deviceId) {
  await axios.put(
    `${BASE_API}/me/player/play`,
    { uris },
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      params:  deviceId ? { device_id: deviceId } : {},
      timeout: 8_000,
    }
  );
}

/**
 * Returns the id of the user's active (or first available) Spotify device, or
 * null if none. Used to transfer playback on mobile, where there is no in-app
 * Web Playback SDK device.
 */
async function getActiveDevice(accessToken) {
  const { data } = await axios.get(`${BASE_API}/me/player/devices`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 5_000,
  });
  const devices = data.devices ?? [];
  const chosen = devices.find((d) => d.is_active) ?? devices[0] ?? null;
  return chosen ? chosen.id : null;
}

// February 2026: the per-type library endpoints (PUT/DELETE /me/tracks, GET /me/tracks/contains)
// were replaced by /me/library, which takes Spotify URIs in the `uris` query parameter, at most 40
// per request. Only track ids reach here; anything else is dropped before a request is built.
const LIBRARY_URIS_MAX = 40;

function trackIdsToUris(ids) {
  return (ids || [])
    .filter((id) => typeof id === 'string' && SPOTIFY_ID_RE.test(id))
    .map((id) => `spotify:track:${id}`);
}

/**
 * Saves track ids to the user's "Liked Songs" (PUT /me/library). Idempotent on
 * Spotify's side. Batched by 40. Requires the user-library-modify scope.
 */
async function saveTracks(accessToken, ids) {
  const uris = trackIdsToUris(ids);
  for (let i = 0; i < uris.length; i += LIBRARY_URIS_MAX) {
    const batch = uris.slice(i, i + LIBRARY_URIS_MAX);
    await axios.put(
      `${BASE_API}/me/library`,
      null,
      { headers: { Authorization: `Bearer ${accessToken}` }, params: { uris: batch.join(',') }, timeout: 8_000 },
    );
  }
}

/**
 * Removes track ids from the user's "Liked Songs" (DELETE /me/library). Batched by 40.
 * Requires user-library-modify.
 */
async function removeSavedTracks(accessToken, ids) {
  const uris = trackIdsToUris(ids);
  for (let i = 0; i < uris.length; i += LIBRARY_URIS_MAX) {
    const batch = uris.slice(i, i + LIBRARY_URIS_MAX);
    await axios.delete(
      `${BASE_API}/me/library`,
      { headers: { Authorization: `Bearer ${accessToken}` }, params: { uris: batch.join(',') }, timeout: 8_000 },
    );
  }
}

/**
 * Checks which of the given track ids are in the user's "Liked Songs"
 * (GET /me/library/contains). Returns an id→boolean map. Only reads the first 40.
 */
async function areTracksSaved(accessToken, ids) {
  const list = (ids || [])
    .filter((id) => typeof id === 'string' && SPOTIFY_ID_RE.test(id))
    .slice(0, LIBRARY_URIS_MAX);
  if (list.length === 0) return {};
  const { data } = await axios.get(`${BASE_API}/me/library/contains`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: { uris: trackIdsToUris(list).join(',') },
    timeout: 8_000,
  });
  const out = {};
  list.forEach((id, i) => { out[id] = Boolean(Array.isArray(data) ? data[i] : false); });
  return out;
}

module.exports = {
  getAuthUrl, exchangeCode, getValidToken, withFreshToken, getProfile, classifyRefreshError,
  refreshStoredToken, _setTokenWriteBackoff,
  getTopTracks, getTopArtists, getRecentlyPlayed, getArtistsGenres,
  artistGenresAvailable, artistGenreTaggingEnabled, _resetArtistGenresCache, markDiscoveryUnavailable,
  paginateLikedSongs, paginatePlaylistTracks, batchAudioFeatures, getRecommendations,
  searchVibePlaylists, getVibePlaylistTracks, fetchVibeDiscovery, searchTrackUri,
  playTracks, getActiveDevice,
  saveTracks, removeSavedTracks, areTracksSaved,
  SEARCH_LIMIT_MAX, PLAYLIST_ITEMS_PAGE_MAX, LIBRARY_URIS_MAX, MAX_ARTIST_LOOKUPS,
};