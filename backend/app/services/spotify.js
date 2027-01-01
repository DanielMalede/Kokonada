const axios = require('axios');
const { URLSearchParams } = require('url');
const { withRetry, parseRetryAfterMs } = require('../utils/retry');
const { toDiscoveryQuery } = require('./discovery/discoveryQuery');
const { planFor, genreQuotas, shapePool, distinctCount, artistKeyOf } = require('./discovery/varietyPlan');
const { pickArtUrl } = require('../utils/trackArt');
const User = require('../models/User');
const { getRedis } = require('../config/redis');

const BASE_AUTH = 'https://accounts.spotify.com';
const BASE_API  = 'https://api.spotify.com/v1';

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
  // is already in the library (Liked Songs).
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
// BE-592: `requiredScope` names the grant the call needs. When the stored grant holds it and
// Spotify's own reason does not name a scope, the 403 is the endpoint refusing this app (a removed
// or restricted endpoint, e.g. the February 2026 /playlists/{id}/tracks removal), not a missing
// grant, so it is typed `endpoint_rejected` and never tells the user to reconnect.
async function withFreshToken(user, fn, { requiredScope } = {}) {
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
      // dev-mode restriction) undiagnosable. Attach the raw body to the error (`spotifyError`) for server-side use; the message stays a fixed text, because the error handler sends a 4xx message to the client.
      const detail =
        err.response?.data?.error?.message ||
        (typeof err.response?.data?.error === 'string' ? err.response.data.error : '') ||
        '';
      const granted = String(user?.spotifyScopes || '').split(/\s+/).filter(Boolean);
      if (requiredScope && granted.includes(requiredScope) && !/scope/i.test(detail)) {
        throw Object.assign(
          // The message reaches the client (the error handler sends a 4xx message as is): a fixed text,
          // never Spotify's own. Their body stays on `spotifyError`, for server-side use only.
          new Error(`Spotify endpoint rejected ${err.op ?? 'the request'} (403) with ${requiredScope} granted`),
          { statusCode: 403, code: 'endpoint_rejected', spotifyError: err.response?.data ?? null, op: err.op ?? null },
        );
      }
      throw Object.assign(
        new Error('Spotify permission missing — reconnect Spotify to grant access'),
        { statusCode: 403, code: 'insufficient_scope', spotifyError: err.response?.data ?? null, op: err.op ?? null },
      );
    }
    throw err;
  }
}

// Fetch the user's Spotify profile (used to verify connection)
// MB-809: in Spotify's development mode only the people added to the app's dashboard may use it. Everyone else signs in and the
// code exchange works, and the FIRST API call answers 403 "User not registered in the Developer Dashboard" (older wording:
// "Check settings on developer.spotify.com/dashboard, the user may not be registered."). Spotify sends no code for it, so it is
// told by the status AND the wording together; the wording alone (another status) and a 403 that says anything else (a missing
// scope, a refused endpoint) are not it.
const NOT_REGISTERED_RE = /not\s+(?:be\s+)?registered|developer\s+dashboard/i;
function isNotRegisteredError(err) {
  if (err?.response?.status !== 403) return false;
  const e = err.response.data?.error;
  const message = typeof e === 'string' ? e : e?.message;
  return typeof message === 'string' && NOT_REGISTERED_RE.test(message);
}

async function getProfile(accessToken) {
  const { data } = await axios.get(`${BASE_API}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 5000,
  });
  return { spotifyId: data.id, displayName: data.display_name, email: data.email };
}

// ── Listening-history endpoints (post-2024 profile foundation) ──────────────────
// /audio-features and /recommendations are dead for new apps (Spotify, Nov 2024) and are not called (BE-831, BE-880),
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
 * Resolves genres for a set of artist IDs, batching in groups of 50 (the /artists
 * per-request limit). Used to tag library + discovery tracks with their artists'
 * genres so the mixer can match/filter on taste.
 * @param {string[]} ids
 * @returns {Promise<Record<string, string[]>>} map of artistId → genres
 */
// TWO STATES THAT LOOK ALIKE AND ARE NOT (RA-29):
//   * ARTIST TAGS UNAVAILABLE: /artists calls 403 (not served), or 429 (F-17: its own hold, below). Once we see that,
//     we cache it for an hour and stop asking: every generation otherwise wastes 1-2 round-trips and burns
//     the limited Dev-Mode rate budget. Untagged tracks are only a problem for a listener who has a taste
//     to filter by (playlistMixer.personalizeWhitelist passes everything when there is none), so the
//     generation pipeline skips discovery for missing tags ONLY in that case. `artistTagsAvailable()`.
//   * DISCOVERY PAUSED: Spotify asked for quiet (a 429, whose Retry-After sets the length) or a request
//     stalled past its budget. Nothing is sent to Spotify's search or tagging until it ends, whoever the
//     listener is. `discoveryPaused()`.
// `artistGenresAvailable()` is the old combined gate (tags available AND not paused), kept for the
// callers that mean "may I send a discovery request at all".
let _artistTagsDownUntil = 0;
let _discoveryPausedUntil = 0;
// A 429 on a Spotify search pauses EVERY search for the Retry-After it carried (a marker of its own,
// not the /artists one: translateToSpotify and searchTrackUri read it, and the /artists gate stays
// the discovery-tagging switch). It replaces the wait withRetry used to do, which is what throttled
// the cross-platform translation loop.
let _searchPausedUntil = 0;
function searchPaused() {
  _searchPausedUntil = clampedUntil(_searchPausedUntil);
  return Date.now() < _searchPausedUntil;
}
// RA-8: a pause is never longer than 24 h from now, so a backward clock step cannot park it for days.
const PAUSE_MAX_MS = 86_400_000;
function clampedUntil(until) { return Math.min(until, Date.now() + PAUSE_MAX_MS); }
function artistTagsAvailable() {
  _artistTagsDownUntil = clampedUntil(_artistTagsDownUntil);
  return Date.now() >= _artistTagsDownUntil;
}
function discoveryPaused() {
  _discoveryPausedUntil = clampedUntil(_discoveryPausedUntil);
  return Date.now() < _discoveryPausedUntil;
}
function artistGenresAvailable() { return artistTagsAvailable() && !discoveryPaused(); }
// BE-860: how long the two shared pauses still hold, in ms (0: off). `search` is on after a 429 alone; `discovery` after a 429 or a stall.
function sharedPauseMs() {
  const left = (on, until) => (on ? Math.max(0, until - Date.now()) : 0);
  return { search: left(searchPaused(), _searchPausedUntil), discovery: left(discoveryPaused(), _discoveryPausedUntil) };
}
// BE-747 (RA-210): a 429 on a track-title look (GET /tracks/{id}) is a pause of its OWN. It holds the title lookup for
// the Retry-After it carried and leaves search and discovery running for everyone; the title lookup, for its part,
// also waits out a pause that search or discovery set (one app, one Spotify budget).
let _titlesPausedUntil = 0;
function titlesPauseRemainingMs() {
  _titlesPausedUntil = clampedUntil(_titlesPausedUntil);
  const own = _titlesPausedUntil - Date.now();
  const shared = _searchPausedUntil - Date.now();
  return Math.max(0, own, shared);
}
function _resetArtistGenresCache() { _artistTagsDownUntil = 0; _discoveryPausedUntil = 0; _searchPausedUntil = 0; _titlesPausedUntil = 0; } // test hook
// The generation pipeline trips this when a discovery fetch blows its time budget (a 429
// Retry-After storm, not a literal 403) — the SAME remedy applies: skip the Spotify
// discovery/tagging layer for a while so later generations stay fast instead of re-stalling.
// Survives only in-process; resets on restart, which is correct (the rate window recovers).
// A later deadline is never replaced by an earlier one: a short Retry-After cannot shorten a longer pause.
function markDiscoveryUnavailable(ttlMs = 3_600_000) { _discoveryPausedUntil = Math.max(_discoveryPausedUntil, Date.now() + ttlMs); }
// The /artists 403: the tags (not discovery) are unavailable for the hour; never shortens a longer mark.
function markArtistTagsUnavailable(ttlMs = 3_600_000) { _artistTagsDownUntil = Math.max(_artistTagsDownUntil, Date.now() + ttlMs); }

// F-17: /artists has a quota of its own. Its 429 holds the tags alone (artistTagsAvailable), as the title look's does (BE-747), and the end
// time is kept in Redis, so that a restart or a second process does not ask before it. The key holds that time and lives until it.
const TAGS_PAUSE_KEY = 'spotify:pause:artist-tags';
async function loadTagsPause() {
  try {
    const until = Number(await getRedis()?.get(TAGS_PAUSE_KEY));
    if (until > Date.now()) markArtistTagsUnavailable(Math.min(until - Date.now(), PAUSE_MAX_MS));
  } catch { /* Redis away: this process's own pause answers */ }
}
// Kept without waiting: this process holds it already, and the songs wait for no store.
function holdArtistTags(ms) {
  markArtistTagsUnavailable(ms);
  try { Promise.resolve(getRedis()?.set(TAGS_PAUSE_KEY, String(Date.now() + ms), 'PX', Math.ceil(ms))).catch(() => {}); } catch { /* as above */ }
}
// F-17: every pause a 429 sets is one line: the endpoint's template, the seconds held, whether Spotify sent Retry-After. No id, no token.
function logPause(endpoint, ms, err) {
  console.warn(`[spotify] 429 on ${endpoint}: paused ${Math.ceil(ms / 1000)}s (Retry-After ${err.response.headers?.['retry-after'] === undefined ? 'no' : 'yes'})`);
}

// `until` (a build: the epoch ms its pass ends at): the tags are the pass's last request and the one the songs can do without, so they
// get what is left of it, and what is late is left out. No deadline: the request's own timeout.
async function getArtistsGenres(accessToken, ids, { until = null } = {}) {
  const unique = [...new Set((ids || []).filter(Boolean))];
  if (!unique.length) return {};
  if (!artistGenresAvailable()) return {}; // known-403 or paused — skip the wasted call
  const end = until === null ? null : until - P.DISCOVERY_AFTER_TAGS_MS;
  // The store's answer comes out of the same time: a silent Redis may not cost the pass its songs
  await (end === null ? loadTagsPause() : cutAfter(loadTagsPause(), end - Date.now()).catch(() => {}));
  if (!artistTagsAvailable()) return {};

  const BATCH = 50;
  const map = {};
  try {
    for (let i = 0; i < unique.length; i += BATCH) {
      const batch = unique.slice(i, i + BATCH);
      if (end !== null && Date.now() >= end) break;
      // No withRetry: a 429 holds the tags (below) and nothing asks again inside the hold.
      const ask = () =>
        axios.get(`${BASE_API}/artists`, {
          headers: authHeader(accessToken),
          params:  { ids: batch.join(',') },
          timeout: 10_000,
        });
      const { data } = await (end === null ? ask() : cutAfter(ask(), end - Date.now()));
      for (const a of data.artists ?? []) {
        if (a?.id) map[a.id] = a.genres ?? [];
      }
    }
  } catch (err) {
    if (err.response?.status === 403) {
      markArtistTagsUnavailable(3_600_000); // the tags, not discovery: cached for 1h, never shortening a longer mark
      return {};
    }
    // F-17: a 429 here is about /artists alone (SEC-R6-4 had it pause search and discovery too, and refused every later set).
    if (err.response?.status === 429) {
      const ms = retryAfterMs(err.response.headers); // Retry-After, or an hour
      logPause('GET /artists', ms, err);
      holdArtistTags(ms);
    }
    if (end !== null && Date.now() >= end) {
      console.warn('[spotify] GET /artists: no time left in the pass, served without tags');
      return map;
    }
    throw err;
  }
  return map;
}

// ── Deep-pagination helpers ───────────────────────────────────────────────────

function authHeader(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

// BE-590: a best-effort read that swallows a failure must not swallow it silently — a silent 400
// emptied every discovery set. A 4xx other than 429 (a 429 ends the discovery pass through abortOnRateLimit) is logged once per
// status and endpoint template for the life of the process: the status and the template only,
// never the query, an id, Spotify's message or the token.
const _loggedRejections = new Set();
function logRejectionOnce(err, endpoint) {
  const status = err?.response?.status;
  if (!(status >= 400 && status < 500) || status === 429) return;
  const key = `${status} ${endpoint}`;
  if (_loggedRejections.has(key)) return;
  _loggedRejections.add(key);
  console.warn(`[spotify] ${endpoint} rejected with ${status}`);
}
function _resetLoggedRejections() { _loggedRejections.clear(); } // test hook
// RA-7: the one test seam for all process state in this file (the /artists gate, the search pause,
// the logged-rejection set). Never called from app code.
function _resetProcessState() {
  _resetArtistGenresCache();
  _resetLoggedRejections();
}

// CMP-590-2: a 429 ends the whole discovery pass. A discovery call is best effort, and every call
// after a 429 spends the Development Mode quota (Developer Terms IV.2.4.2) on a request Spotify has
// told us to hold. The call is made without withRetry (waiting out a Retry-After is what stalled
// generations), and the first 429 marks discovery unavailable for the Retry-After it carried, then
// throws a typed error every loop above lets through. QUOTA_EXCEEDED carries Retry-After too.
const RATE_LIMIT_DEFAULT_MS = 3_600_000;
const RATE_LIMIT_MAX_MS = 86_400_000;
// RA-1: Retry-After is delay-seconds or an HTTP-date. A finite value of 0 or more is a value, with a
// 1 s floor; a date is Date.parse(h) - Date.now(); a missing or unreadable header is one hour. The
// result never exceeds 24 h.
function retryAfterMs(headers) {
  const ms = parseRetryAfterMs(headers); // utils/retry.js: the one reader (seconds or HTTP-date, 1 s floor)
  if (ms === null) return RATE_LIMIT_DEFAULT_MS;
  return Math.min(ms, RATE_LIMIT_MAX_MS);
}
// Sets the shared discovery and search pauses for a 429's Retry-After (an hour when it carries none).
function pauseOnRateLimit(err, endpoint) {
  const ms = retryAfterMs(err.response.headers);
  logPause(endpoint, ms, err);
  markDiscoveryUnavailable(ms);
  _searchPausedUntil = Math.max(_searchPausedUntil, Date.now() + ms);
  return ms;
}
function abortOnRateLimit(err, endpoint, partial) {
  if (err?.response?.status !== 429) return;
  const ms = pauseOnRateLimit(err, endpoint);
  throw Object.assign(new Error('Spotify rate limited — discovery paused'), { code: 'spotify_rate_limited', statusCode: 429, retryAfterMs: ms, partial });
}
const isRateLimitedAbort = (err) => err?.code === 'spotify_rate_limited';

// BE-590: GET /search takes at most 10 items a page since Spotify's February 2026 update (it was
// 50); a larger limit answers 400 "Invalid limit". More results come from paging with `offset`.
const SEARCH_PAGE_MAX = 10;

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
    // BE-591: /playlists/{id}/tracks was removed in February 2026; the entry's object moved to `item`.
    let tUrl = `${BASE_API}/playlists/${pl.id}/items?limit=100`;
    while (tUrl) {
      const { data } = await withRetry(() =>
        axios.get(tUrl, { headers: authHeader(accessToken), timeout: 10_000 })
      );
      for (const entry of data.items) {
        const t = entry?.item ?? entry?.track;
        // W4-010: `added_at` (when the user added the track to the playlist).
        if (t?.id) tracks.push(entry.added_at ? { ...t, addedAt: entry.added_at } : t);
      }
      tUrl = data.next;
    }
  }

  return tracks;
}

/**
 * The tracks of a DiscoveryQuery's genre seeds, by genre search (BE-880: Spotify's GET /recommendations is dead for new apps since
 * November 2024, so it is not asked; before this it cost one request per process to learn that).
 * BE-231: no numeric audio target is sent. The generation core's targets are shaped by health
 * data (a heart-rate band, stored vitals, a sleep note), and the owner's ruling of 2026-10-28 is
 * that Spotify receives no value derived from medical information; the targets filter the
 * results locally, after they come back.
 *
 * @param {string} accessToken
 * @param {{ seed_genres, mood_keywords?, limit? }} query  a DiscoveryQuery's lists
 * @returns {Promise<SpotifyTrack[]>}
 */
async function getRecommendations(accessToken, { seed_genres, mood_keywords = [], limit = 10, skip = null, signal = null, probe = null, quotas = null, maxPages = null }) {
  const validGenres = (seed_genres || []).slice(0, 5);
  if (!validGenres.length) return [];
  if (_aborted(signal)) return [];
  return searchTracksByGenres(accessToken, validGenres, limit, mood_keywords, { skip, signal, probe, ...(quotas ? { quotas, maxPages } : {}) });
}

/**
 * Genre discovery: searches each seed
 * genre (optionally biased by mood keywords) and returns de-duplicated, playable
 * tracks (id + uri + name + artists), the shape the pipeline reads.
 */
// `quotas` ("כמה גיוון", docs/contracts P-36) is the number of tracks each genre is asked for, in place of the equal share; `maxPages`
// caps the search pages of the whole pass. Absent, the pass is exactly what it always was.
async function searchTracksByGenres(accessToken, genres, limit = 10, keywords = [], { skip = null, signal = null, probe = null, quotas = null, maxPages = null } = {}) {
  const perAll = Math.max(1, Math.ceil(limit / Math.max(genres.length, 1)));
  // Page budget per genre: the pages `per` needs, plus one so a narrow mood query that runs dry
  // can fall through to the broad one. Keeps the call volume close to one call per 10 tracks.
  const pageBudgetAll = Math.ceil(perAll / SEARCH_PAGE_MAX) + 1;
  const collected = [];
  let sent = 0;
  const kw = (keywords || []).filter(Boolean).slice(0, 2).join(' ');

  for (const [gi, genre] of genres.entries()) {
    const per = quotas ? quotas[gi] ?? 0 : perAll;
    if (!(per > 0)) continue;
    const pageBudget = quotas ? Math.ceil(per / SEARCH_PAGE_MAX) + 1 : pageBudgetAll;
    // Bias by mood keywords first (best mood fit), then plain genre as a fallback.
    // Accumulate across query forms up to `per` so a narrow mood query that
    // returns only a few tracks doesn't starve the genre's yield.
    const queries = kw
      ? [`genre:"${genre}" ${kw}`, `genre:"${genre}"`, `${genre} ${kw}`, genre]
      : [`genre:"${genre}"`, genre];
    let got = 0;
    let pages = 0;
    for (const q of queries) {
      if (got >= per || pages >= pageBudget) break;
      let offset = 0;
      while (got < per && pages < pageBudget) {
        if (_aborted(signal)) return _dedupe(collected, limit); // RA-102: the pass was cut; keep what it has
        const pageLimit = Math.min(SEARCH_PAGE_MAX, per - got);
        if (maxPages && sent >= maxPages) return _dedupe(collected, limit);
        pages += 1;
        sent += 1;
        let items;
        try {
          const { data } = await probed(probe, () => axios.get(`${BASE_API}/search`, {
            headers: authHeader(accessToken),
            params:  offset ? { q, type: 'track', limit: pageLimit, offset } : { q, type: 'track', limit: pageLimit },
            timeout: 8_000,
          }));
          items = data.tracks?.items ?? [];
        } catch (err) {
          abortOnRateLimit(err, 'GET /search', collected);
          logRejectionOnce(err, 'GET /search');
          break; // try the next query form / genre
        }
        // RA-104: a track the caller already holds (`skip`, local) is not collected and does not count toward the
        // page target, so the pass pages on to fresh ones. Exhaustion is the RAW page: it ended short.
        for (const t of items) { if (!_skipped(skip, t)) { collected.push(t); got += 1; } }
        if (items.length < pageLimit) break; // this query form is exhausted
        offset += items.length;
      }
    }
  }

  return _dedupe(collected, limit);
}

function _dedupe(collected, limit) {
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
async function searchTrackUri(accessToken, { title, artist } = {}, { probe = null } = {}) {
  const t = (title || '').trim();
  if (!t) return null;
  const a = (artist || '').trim();
  // Most precise query first (field-scoped), then progressively looser free-text so a
  // slightly-off YouTube title/channel still resolves.
  const queries = a
    ? [`track:"${t}" artist:"${a}"`, `${t} ${a}`, t]
    : [`track:"${t}"`, t];
  for (const q of queries) {
    // A 429 holds every search until its Retry-After has passed. Checked before each form, not only
    // at entry: another call's 429 can land while this one's earlier form was in flight.
    if (searchPaused()) return null;
    try {
      const { data } = await probed(probe, () => axios.get(`${BASE_API}/search`, {
        headers: authHeader(accessToken),
        params:  { q, type: 'track', limit: 1 },
        timeout: 8_000,
      }));
      const hit = data.tracks?.items?.[0];
      if (hit?.uri) {
        // BE-717: the cover comes from this same answer (album.images); no further request, null when absent.
        const art = pickArtUrl(hit.album?.images);
        return { id: hit.id, uri: hit.uri, name: hit.name, artist: hit.artists?.[0]?.name ?? null, ...(art ? { art } : {}) };
      }
    } catch (err) {
      if (err?.response?.status === 429) {
        // The first 429 stops the remaining query forms; the pass reads as "no match", not as a throw.
        try { abortOnRateLimit(err, 'GET /search'); } catch (_e) { return null; }
      }
      logRejectionOnce(err, 'GET /search'); /* try the next query form */
    }
  }
  return null;
}

// BE-722: the one track by id (GET /tracks/{id}); the batch GET /tracks is gone for Development Mode apps since
// February 2026. Answers { id, title, artists, uri, art } with the cover through utils/trackArt.js only (no extra
// request: it is read from this answer), or null for a track Spotify no longer has (400 or 404). A 429 pauses the
// title lookup alone for its Retry-After (BE-747) and throws spotify_rate_limited, with no wait and no retry
// (the caller is a person looking at a sheet). Any other failure is thrown with the endpoint's template on `op`,
// never the id: the id is not in a log line, an error message or a returned error's text.
async function getTrackById(accessToken, id, { signal = null } = {}) {
  if (typeof id !== 'string' || !SPOTIFY_TRACK_ID_RE.test(id)) return null; // never an id in a URL path unchecked
  try {
    const { data } = await axios.get(`${BASE_API}/tracks/${id}`, { headers: authHeader(accessToken), timeout: 8_000, ...(signal ? { signal } : {}) });
    // RA-208: a track relinked to the user's market answers with the playable track's own id and `linked_from` naming the
    // id that was asked; that is still the asked track, and the entry keeps the asked id. Any other id is not this track.
    if (!data || typeof data !== 'object' || (data.id !== id && data.linked_from?.id !== id)) return null;
    const artists = (Array.isArray(data.artists) ? data.artists : []).map((a) => a?.name).filter((n) => typeof n === 'string' && n.length > 0);
    return {
      id,
      title: typeof data.name === 'string' && data.name.length > 0 ? data.name : null,
      artists,
      uri: `spotify:track:${id}`,
      art: pickArtUrl(data.album?.images),
    };
  } catch (err) {
    const status = err?.response?.status;
    if (status === 429) {
      const ms = retryAfterMs(err.response.headers);
      _titlesPausedUntil = Math.max(_titlesPausedUntil, Date.now() + ms);
      logPause('GET /tracks/{id}', ms, err);
      throw Object.assign(new Error('Spotify rate limited — track titles paused'), { code: 'spotify_rate_limited', statusCode: 429, retryAfterMs: ms });
    }
    if (status === 400 || status === 404) return null;
    logRejectionOnce(err, 'GET /tracks/{id}');
    throw Object.assign(err, { op: 'GET /tracks/{id}' });
  }
}

/** Milliseconds a 429 still holds the title lookup (its own pause or the shared search one; 0 when none). */
// (defined with the pauses above: titlesPauseRemainingMs)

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
// A set's limit per artist, and the split by it (services/selection/artistSpread.js).
const { ARTIST_CAP_SET, splitByCap } = require('./selection/artistSpread');
// The most reads a pass adds when what it read is mostly a few artists.
const THIN_EXTRA_READS = 2;
const P = require('./set/params');

// `work`, waited for `ms` at most. What it does after the cut is dropped.
async function cutAfter(work, ms) {
  let timer;
  work.catch(() => {}); // it may still fail after the cut
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('request cut')), ms); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}

// The reads past a pass's own share widen a pool already in hand, so they may never cost it: they share one short deadline and the
// first that fails ends them. Such a read is not stamped on the caller's probe, so its failure or its cut is neither a stall nor a
// failed request of the build. A 429 is a 429: the caller's abortOnRateLimit reads it like any other.
// `until` is the epoch ms at which the pass's own time ends (null: not known): the reads are started only while the whole of their
// deadline and the tagging after it still fit in it. `off`: none at all, as for a refresh (`skip`, BE-661).
function extraReads({ until = null, off = false } = {}) {
  let deadline = null;
  let ended = false;
  // `after`: what else has to fit behind these reads (the genre top-up, where one will follow).
  const room = (after) => until === null || until - Date.now() >= P.DISCOVERY_EXTRA_READ_MS + P.DISCOVERY_TAGGING_MARGIN_MS + after;
  const open = (after = 0) => !off && !ended && (deadline === null ? room(after) : Date.now() < deadline);
  async function run(call) {
    deadline ??= Date.now() + P.DISCOVERY_EXTRA_READ_MS;
    const left = Math.max(1, deadline - Date.now()); // the request's own timeout ends its socket; the race ends the wait
    try { return await cutAfter(call(left), left); } catch (err) { ended = true; throw err; }
  }
  return { open, run };
}

/**
 * Searches Spotify for playlists matching each vibe query and returns de-duplicated
 * playlist ids. Per-query failures are swallowed so one bad query never sinks the
 * whole sourcing pass.
 * @returns {Promise<string[]>}
 */
async function searchVibePlaylists(accessToken, queries = [], { perQuery = VIBE_PLAYLISTS_PER_QUERY, signal = null, probe = null } = {}) {
  const ids = [];
  const seen = new Set();
  for (const q of queries) {
    if (!q) continue;
    if (_aborted(signal)) break; // RA-102
    try {
      const { data } = await probed(probe, () => axios.get(`${BASE_API}/search`, {
        headers: authHeader(accessToken),
        params:  { q, type: 'playlist', limit: Math.min(SEARCH_PAGE_MAX, Math.max(1, perQuery)) },
        timeout: 8_000,
      }));
      for (const pl of data.playlists?.items ?? []) {
        // CMP-590-1: Get Playlist Items answers 404 for a Spotify-owned (editorial) playlist, so a
        // read of one is a call that always fails.
        if (pl?.owner?.id === 'spotify') continue;
        if (pl?.id && !seen.has(pl.id)) { seen.add(pl.id); ids.push(pl.id); }
      }
    } catch (err) { abortOnRateLimit(err, 'GET /search'); logRejectionOnce(err, 'GET /search'); /* try the next query */ }
  }
  return ids;
}

// RA-102: the caller's AbortSignal (the pass was cut). Checked before every request; never sent.
function _aborted(signal) { return !!signal?.aborted; }

// BE-750 (RA-206): the caller's request probe `{ start(), end(err) }`, `err` null for an answer (BE-860). Every discovery request is bracketed by it, so the
// caller's "a Spotify request has been pending for N s" is about ONE request: healthy answers that add up past a call's
// timeout are not a silent request. Never sent; null is no stamping.
async function probed(probe, call) {
  if (probe?.start) probe.start();
  let failure = null;
  try { return await call(); } catch (err) { failure = err; throw err; } finally { if (probe?.end) probe.end(failure); }
}

// RA-103: a playlist item can be an episode. `type` and `uri` are read only when present (older fixtures carry neither).
function _isTrack(t) {
  if (t.type !== undefined && t.type !== 'track') return false;
  if (typeof t.uri === 'string' && !t.uri.startsWith('spotify:track:')) return false;
  return true;
}

// BE-661: the caller's local skip predicate; one that throws keeps the track.
function _skipped(skip, track) {
  if (typeof skip !== 'function') return false;
  try { return skip(track) === true; } catch { return false; }
}

/**
 * Fetches tracks from the given playlist ids, de-duplicated by track id and capped
 * at `limit`. Skips null items (local/removed tracks). Returns the raw Spotify track
 * shape (id + uri + name + artists) — identical to searchTracksByGenres — so the
 * downstream pipeline is unchanged.
 * `skip` (BE-661) is a LOCAL predicate over a raw track: a track it names is not collected, so the pass goes on
 * into the next playlists and fills `limit` with tracks the caller does not already hold. It is never sent, and a
 * predicate that throws keeps the track (a local filter cannot cost the pass).
 * `artistCap`: the list is thin when fewer than `enough(limit)` of its tracks are within the cap. The whole
 * page of each read is collected; a thin answer reads up to THIN_EXTRA_READS more of the given playlists, and one that
 * would be thin after the cut to `limit` has an artist's tracks past the cap moved behind the others first. Otherwise
 * the answer is the first `limit` tracks, as without a cap. A read past `limit`, and every read of a call marked `extra`, is
 * one of the pass's `extras` (see extraReads).
 * @returns {Promise<SpotifyTrack[]>}
 */
async function getVibePlaylistTracks(accessToken, playlistIds = [], { limit = 50, skip = null, signal = null, probe = null, artistCap = null, extras = null, extra = false } = {}) {
  const per  = artistCap ? 100 : Math.min(100, Math.max(1, limit)); // Spotify caps playlist-track page at 100
  const seen = new Set();
  const out  = [];
  const bonus = extras ?? extraReads({ off: !!skip });
  let past = 0;
  for (const id of playlistIds) {
    if (_aborted(signal)) break; // RA-102
    const beyond = out.length >= limit;
    if (beyond) {
      if (!artistCap || past >= THIN_EXTRA_READS || underCap(out, artistCap) >= enough(limit)) break;
      past += 1;
    }
    if ((beyond || extra) && !bonus.open()) break;
    try {
      // BE-591: Get Playlist Items is /playlists/{id}/items since February 2026 (/tracks answers 403).
      const read = (within = 8_000) => axios.get(`${BASE_API}/playlists/${id}/items`, {
        headers: authHeader(accessToken),
        params:  { limit: per },
        timeout: within,
      });
      const { data } = await (beyond || extra ? bonus.run(read) : probed(probe, () => read()));
      for (const item of data.items ?? []) {
        const t = item?.item ?? item?.track; // BE-591: the entry's object moved from `track` to `item`
        if (!t?.id || seen.has(t.id)) continue;
        if (!_isTrack(t)) continue; // RA-103: an episode or a local file is not a track the sink can play
        seen.add(t.id);
        if (_skipped(skip, t)) continue;
        out.push(t);
        if (!artistCap && out.length >= limit) break;
      }
    } catch (err) { abortOnRateLimit(err, 'GET /playlists/{id}/items', out); logRejectionOnce(err, 'GET /playlists/{id}/items'); /* skip this playlist */ }
  }
  if (!artistCap) return out;
  const head = out.slice(0, limit);
  return underCap(head, artistCap) >= Math.min(head.length, enough(limit)) ? head : capFirst(out, artistCap).slice(0, limit);
}

// How many of the tracks are inside the cap, and the list with those in front. A list is thin for the cap when
// that leaves fewer than it needs although there are more tracks: it is the artists that are few, not the songs.
// `enough` is what a list of `n` places needs: five in six, so a set of 50 from a pool of 60 has its songs within the cap.
const enough = (n) => Math.ceil((n * 5) / 6);
const underCap = (list, cap) => splitByCap(list, cap, artistKeyOf).within.length;
const capFirst = (list, cap) => { const { within, over } = splitByCap(list, cap, artistKeyOf); return [...within, ...over]; };
const isThin = (list, places) => { const under = underCap(list, ARTIST_CAP_SET); return under < enough(places) && under < distinctCount([list]); };

/**
 * Layer-1 discovery orchestrator. When VIBE_PLAYLIST_SOURCING is on (default) and a
 * mood attached `playlist_queries`, sources candidates from curated vibe playlists,
 * topping up with the genre search if they under-fill the limit. Otherwise (flag off,
 * or the HR branch with no mood) it degrades to the existing genre path — so any
 * failure is never worse than today's behavior.
 *
 * BE-231: takes a DiscoveryQuery, not the generation params, and runs it through the
 * allow-list again (toDiscoveryQuery) before anything is sent: only seed genres, mood
 * keywords and playlist queries leave, whatever the caller hands in. No query, or one
 * with no lists, sends no request and returns [].
 *
 * BE-661: `skip` is a local predicate (see getVibePlaylistTracks) the generation's one discovery refresh
 * uses to leave out tracks the serve window already holds. It changes what is kept, never what is requested.
 * @returns {Promise<SpotifyTrack[]>}
 */
// RA-5: `base` then `extra`, de-duplicated by track id and capped at `limit`. A 429 mid-pass hands
// back what it had gathered; the caller serves that, not nothing. BE-661: a `skip` predicate leaves out
// the tracks the caller already holds (the serve window), whichever half they came in.
function mergeTracks(base, extra, limit, skip = null) {
  const seen = new Set();
  const out = [];
  for (const t of [...(base || []), ...(extra || [])]) {
    if (out.length >= limit) break;
    if (!t?.id || seen.has(t.id)) continue;
    seen.add(t.id);
    if (_skipped(skip, t)) continue;
    out.push(t);
  }
  return out;
}

// "כמה גיוון" (docs/contracts P-36): a step other than middle changes WHICH playlist searches and reads are made and how the
// answers are ordered and dropped, inside today's request budget (see services/discovery/varietyPlan.js). No step adds an endpoint
// or a field: every request is one this function already makes, with the query's own lists. Null and middle never reach here.
// BE-815: the two moods of a sloped set, the start's (the query's own words) and the end's. The end is asked for only when the start
// brought songs, so its songs never open a set; its songs carry its side and level, in process only. Its words go through the allow-list.
async function readSlope(accessToken, query, plan, slope, { limit, skip, signal, probe, deadlineAt }) {
  const starts = [];
  const ends = [];
  const extras = extraReads({ until: deadlineAt, off: !!skip });
  const read = async (into, playlist, extra = false) => {
    if (_aborted(signal)) return;
    try { into.push(await getVibePlaylistTracks(accessToken, [playlist], { limit, skip, signal, probe, artistCap: ARTIST_CAP_SET, extras, extra })); } catch (err) { if (isRateLimitedAbort(err)) into.push(err.partial ?? []); throw err; }
  };
  const search = async (words) => (_aborted(signal) ? [] : searchVibePlaylists(accessToken, words, { signal, probe }));
  let limited = false;
  try {
    let found = [];
    let endFound = [];
    let requests = 0;
    for (const words of query.playlist_queries.slice(0, 1 + plan.retries)) if (!found.length) { found = await search([words]); requests += 1; }
    for (const playlist of found.slice(0, plan.reads - 1)) { await read(starts, playlist); requests += 1; }
    if (distinctCount(starts) > 0) {
      endFound = await search(toDiscoveryQuery({ playlist_queries: [slope.query] }).playlist_queries);
      requests += 1;
      if (endFound[0]) { await read(ends, endFound[0]); requests += 1; }
    }
    // A mood whose playlist is mostly one artist cannot fill its half of the pool; what the ceiling still has
    // (one request at most, none at the widest step) reads that mood's next playlist, the thinner mood first.
    const thin = [[starts, found[plan.reads - 1]], [ends, endFound[1]]]
      .filter(([lists, next]) => next && isThin(lists.flat(), Math.ceil(limit / 2)))
      .sort(([a], [b]) => underCap(a.flat(), ARTIST_CAP_SET) - underCap(b.flat(), ARTIST_CAP_SET));
    const spare = Math.min(query.playlist_queries.length + 1, P.DISCOVERY_REQUEST_CEILING) - requests;
    // Under a pool's worth of songs the genre top-up follows: an extra read is started only if that fits behind it (the planned steps likewise).
    const topUp = distinctCount([...starts, ...ends]) < limit ? P.DISCOVERY_TOPUP_MS : 0;
    for (const [lists, next] of thin.slice(0, Math.max(0, spare))) if (extras.open(topUp)) await read(lists, next, true);
  } catch (err) {
    limited = isRateLimitedAbort(err); // CMP-590-2: a 429 ends the pass, the genre top-up included
    if (!limited) console.warn(`[spotify] vibe-playlist sourcing failed — falling back to genre search: ${err.message}`);
  }
  const start = shapePool(starts, plan, Infinity);
  const known = new Set(start.map((t) => t.id));
  // Capped over both of the end's reads, so the second read's artists stand before the first one's extras in the cut below
  const end = capFirst(ends.flat(), plan.cap).filter((t) => !known.has(t.id)).map((t) => ({ ...t, side: slope.side, level: slope.level }));
  return { lists: end.length ? [start, end] : [start], limited };
}

async function fetchVibeDiscoveryPlanned(accessToken, query, step, { limit, skip, signal, probe = null, slope = null, deadlineAt = null }) {
  const plan = { ...step, cap: Math.min(step.cap, ARTIST_CAP_SET) }; // No step gives an artist more than a set does
  const sourcingOn = process.env.VIBE_PLAYLIST_SOURCING !== 'false';
  let lists = [];
  if (sourcingOn && slope) {
    const got = await readSlope(accessToken, query, plan, slope, { limit, skip, signal, probe, deadlineAt });
    if (got.limited) return shapePool(got.lists, plan, limit);
    lists = got.lists;
  } else if (sourcingOn && plan.reads > 0) {
    try {
      // One search per query the plan keeps, each query's playlists kept apart: a spread plan reads the first playlist of
      // each query in turn (two hands), a plain one reads them in order.
      const groups = [];
      for (const q of query.playlist_queries.slice(0, plan.searches)) groups.push(await searchVibePlaylists(accessToken, [q], { signal, probe }));
      const order = [];
      for (let i = 0; groups.some((g) => i < g.length); i++) for (const g of groups) if (i < g.length) order.push(g[i]);
      const ids = [...new Set(plan.spread ? order : groups.flat())];
      // While what was read is thin for the cap, more of the playlists already found are read, inside the ceiling.
      const spare = Math.min(THIN_EXTRA_READS, Math.max(0, Math.min(query.playlist_queries.length + 1, P.DISCOVERY_REQUEST_CEILING) - groups.length - plan.reads));
      const extras = extraReads({ until: deadlineAt, off: !!skip });
      // Every read asks for the full page (one request either way); the spread takes the share, in turn.
      for (let i = 0; i < ids.length && !_aborted(signal); i++) {
        const extra = i >= plan.reads;
        if (extra && (i >= plan.reads + spare || !extras.open(distinctCount(lists) < limit ? P.DISCOVERY_TOPUP_MS : 0) || !isThin(lists.flat(), limit))) break;
        lists.push(await getVibePlaylistTracks(accessToken, [ids[i]], { limit, skip, signal, probe, artistCap: ARTIST_CAP_SET, extras, extra }));
      }
    } catch (err) {
      // CMP-590-2: a 429 ends the pass, the genre top-up included.
      if (isRateLimitedAbort(err)) return shapePool([...lists, err.partial ?? []], plan, limit);
      console.warn(`[spotify] vibe-playlist sourcing failed — falling back to genre search: ${err.message}`);
    }
  }
  const pool = shapePool(lists, plan, limit);
  // Full is judged before the artist cap: a pool the cap trimmed is still a full playlist (RA-303).
  if (distinctCount(lists) >= limit || _aborted(signal)) return pool;

  // The top-up spends the same six pages of ten whatever the number of genres, and never more than nine search pages.
  let topUp = [];
  try {
    topUp = await getRecommendations(accessToken, {
      seed_genres: query.seed_genres, mood_keywords: query.mood_keywords, limit, skip, signal, probe,
      ...(plan.seeds === null ? {} : { quotas: genreQuotas(Math.min(query.seed_genres.length, 5), limit), maxPages: 9 }), // middle's own top-up is today's
    });
  } catch (err) {
    if (isRateLimitedAbort(err)) topUp = err.partial; // RA-5: keep what the 429 interrupted
    else console.warn(`[spotify] genre top-up failed: ${err.message}`);
  }
  return shapePool([pool, topUp], { ...plan, spread: false }, limit);
}

async function fetchVibeDiscovery(accessToken, discoveryQuery, { limit = 10, skip = null, signal = null, probe = null, variety = null, slope = null, deadlineAt = null } = {}) {
  const query       = toDiscoveryQuery(discoveryQuery);
  const sloped      = slope && query.playlist_queries.length > 0 ? slope : null;
  const plan        = planFor(variety, query, { slope: !!sloped });
  if (plan && !_aborted(signal)) return fetchVibeDiscoveryPlanned(accessToken, query, plan, { limit, skip, signal, probe, slope: sloped, deadlineAt });
  const queries     = query.playlist_queries;
  const sourcingOn  = process.env.VIBE_PLAYLIST_SOURCING !== 'false';
  const genreSearch = (n) => getRecommendations(accessToken, { seed_genres: query.seed_genres, mood_keywords: query.mood_keywords, limit: n, skip, signal, probe });
  if (_aborted(signal)) return [];
  if (!sourcingOn || queries.length === 0) {
    // CMP-590-2: a 429 ends the pass; discovery is already marked unavailable.
    return genreSearch(limit)
      .then((found) => (Array.isArray(found) ? found.filter((t) => !_skipped(skip, t)) : found))
      .catch((err) => { if (isRateLimitedAbort(err)) return mergeTracks([], err.partial, limit, skip); throw err; });
  }

  let pool = [];
  try {
    // P-36: five searches and reads in all. Two are kept for the reads, so the last words are searched only when the first find
    // no playlist (with one found, a fourth search would only take the second read's place). A refresh (`skip`, BE-661) is not
    // held to it: it exists to read past the songs already served, and searches and reads as it did.
    const first = skip ? queries.length : P.DISCOVERY_REQUEST_CEILING - 2;
    let ids = [];
    let searches = 0;
    for (const words of [queries.slice(0, first), queries.slice(first)]) {
      if (ids.length || !words.length) break;
      searches += words.length;
      ids = await searchVibePlaylists(accessToken, words, { signal, probe });
    }
    if (!skip) ids = ids.slice(0, Math.max(0, P.DISCOVERY_REQUEST_CEILING - searches));
    if (ids.length) pool = await getVibePlaylistTracks(accessToken, ids, { limit, skip, signal, probe, artistCap: ARTIST_CAP_SET, extras: extraReads({ until: deadlineAt, off: !!skip }) });
  } catch (err) {
    // CMP-590-2: a 429 ends the pass, the genre top-up included.
    if (isRateLimitedAbort(err)) return capFirst(mergeTracks(pool, err.partial, Infinity, skip), ARTIST_CAP_SET).slice(0, limit);
    console.warn(`[spotify] vibe-playlist sourcing failed — falling back to genre search: ${err.message}`);
  }

  if (pool.length >= limit || _aborted(signal)) return pool.slice(0, limit);

  // Top up to `limit` with genre search, de-duped against the playlist pool. Request
  // the FULL limit (not just the shortfall): the genre search caps its own result
  // before we de-dup, so overlap with the playlist pool would otherwise starve the fill.
  let topUp = [];
  try {
    topUp = await genreSearch(limit);
  } catch (err) {
    if (isRateLimitedAbort(err)) topUp = err.partial; // RA-5: keep what the 429 interrupted
    else console.warn(`[spotify] genre top-up failed: ${err.message}`);
  }
  return capFirst(mergeTracks(pool, topUp, Infinity, skip), ARTIST_CAP_SET).slice(0, limit);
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

// BE-593: the Like path lives on /me/library. Spotify's February 2026 update removed PUT /me/tracks,
// DELETE /me/tracks and GET /me/tracks/contains (each now answers 403) and replaced them with
// PUT /me/library, DELETE /me/library and GET /me/library/contains
// (developer.spotify.com/documentation/web-api/references/changes/february-2026 and
// .../reference/save-library-items, remove-library-items, check-library-contains). The three take
// no body: `uris` is a comma-separated query parameter of Spotify URIs, at most 40 per request.
// Saving and removing a track need user-library-modify, the contains check needs user-library-read.
// The callers pass these as withFreshToken's options, so a 403 with the scope granted is the
// endpoint refusing the app (endpoint_rejected), never a reconnect prompt.
const LIBRARY_WRITE_SCOPE = { requiredScope: 'user-library-modify' };
const LIBRARY_READ_SCOPE = { requiredScope: 'user-library-read' };
const LIBRARY_URIS_PER_REQUEST = 40;
// A heart-state read asks about the tracks on screen; 200 ids is five requests at most.
const LIBRARY_CHECK_MAX_IDS = 200;
// A Spotify track id is exactly 22 base-62 characters (utils/spotifyUri.js holds the same rule).
const SPOTIFY_TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;

// Bare track ids and `spotify:track:` URIs in; track URIs out, de-duplicated, in order. Anything
// else is dropped, so a comma or another URI type in a client-supplied id never reaches the query
// (an artist or user URI on this endpoint would follow, not save).
function toTrackUris(ids) {
  const out = new Map();
  for (const raw of Array.isArray(ids) ? ids : []) {
    if (typeof raw !== 'string') continue;
    const id = raw.startsWith('spotify:track:') ? raw.slice('spotify:track:'.length) : raw;
    if (SPOTIFY_TRACK_ID_RE.test(id)) out.set(id, `spotify:track:${id}`);
  }
  return [...out.entries()].map(([id, uri]) => ({ id, uri }));
}

// Names the failing endpoint (its template, never the ids or the token) so a 403 is diagnosable.
function tagLibraryOp(op) {
  return (err) => { if (err && !err.op) err.op = op; throw err; };
}

/**
 * Saves tracks to the user's library (PUT /me/library). Idempotent on Spotify's side. Batched by 40
 * URIs. Needs user-library-modify; pass LIBRARY_WRITE_SCOPE to withFreshToken.
 */
async function saveTracks(accessToken, ids) {
  const uris = toTrackUris(ids).map((t) => t.uri);
  for (let i = 0; i < uris.length; i += LIBRARY_URIS_PER_REQUEST) {
    await axios.put(
      `${BASE_API}/me/library`,
      undefined,
      { headers: { Authorization: `Bearer ${accessToken}` }, params: { uris: uris.slice(i, i + LIBRARY_URIS_PER_REQUEST).join(',') }, timeout: 8_000 },
    ).catch(tagLibraryOp('PUT /me/library'));
  }
}

/**
 * Removes tracks from the user's library (DELETE /me/library); the URIs go in the query, not a
 * body. Batched by 40. Needs user-library-modify; pass LIBRARY_WRITE_SCOPE to withFreshToken.
 */
async function removeSavedTracks(accessToken, ids) {
  const uris = toTrackUris(ids).map((t) => t.uri);
  for (let i = 0; i < uris.length; i += LIBRARY_URIS_PER_REQUEST) {
    await axios.delete(
      `${BASE_API}/me/library`,
      { headers: { Authorization: `Bearer ${accessToken}` }, params: { uris: uris.slice(i, i + LIBRARY_URIS_PER_REQUEST).join(',') }, timeout: 8_000 },
    ).catch(tagLibraryOp('DELETE /me/library'));
  }
}

/**
 * Checks which tracks are in the user's library (GET /me/library/contains). Returns an id->boolean
 * map. Batched by 40, at most 200 ids per call. Needs user-library-read; pass LIBRARY_READ_SCOPE.
 */
async function areTracksSaved(accessToken, ids) {
  const tracks = toTrackUris(ids).slice(0, LIBRARY_CHECK_MAX_IDS);
  const out = {};
  for (let i = 0; i < tracks.length; i += LIBRARY_URIS_PER_REQUEST) {
    const batch = tracks.slice(i, i + LIBRARY_URIS_PER_REQUEST);
    const { data } = await axios.get(`${BASE_API}/me/library/contains`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { uris: batch.map((t) => t.uri).join(',') },
      timeout: 8_000,
    }).catch(tagLibraryOp('GET /me/library/contains'));
    batch.forEach((t, j) => { out[t.id] = Boolean(Array.isArray(data) ? data[j] : false); });
  }
  return out;
}

module.exports = {
  getAuthUrl, exchangeCode, getValidToken, withFreshToken, getProfile, isNotRegisteredError, classifyRefreshError,
  refreshStoredToken, _setTokenWriteBackoff,
  getTopTracks, getTopArtists, getRecentlyPlayed, getArtistsGenres,
  artistGenresAvailable, artistTagsAvailable, discoveryPaused, sharedPauseMs, _resetArtistGenresCache, markDiscoveryUnavailable,
  paginateLikedSongs, paginatePlaylistTracks, getRecommendations,
  searchVibePlaylists, getVibePlaylistTracks, fetchVibeDiscovery, searchTrackUri, _resetLoggedRejections, _resetProcessState,
  playTracks, getActiveDevice, searchPaused, titlesPauseRemainingMs, getTrackById,
  saveTracks, removeSavedTracks, areTracksSaved, LIBRARY_WRITE_SCOPE, LIBRARY_READ_SCOPE,
  LIBRARY_MAX_IDS_PER_WRITE: LIBRARY_URIS_PER_REQUEST,
};