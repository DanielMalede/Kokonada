const crypto      = require('crypto');
const { getIo } = require('../sockets');
const { handleBiometricReading } = require('../sockets/biometricHandler');
const spotify     = require('../services/spotify');
const youtube     = require('../services/youtube');
const garmin      = require('../services/wearable/garmin');
const appleHealth = require('../services/wearable/appleHealth');
const healthStore = require('../services/wearable/healthStore');
const { ingestV2Batch } = require('../services/wearable/healthStoreV2');
const { parseHealthBatchRequest, withinGrant } = require('../services/wearable/healthBatchContract');
const garminIngest = require('../services/wearable/garminIngest');
// garminUserId is encrypted (T3.3) — resolve the webhook's plaintext gid via its blind index.
const { resolveGarminUser } = require('../services/wearable/garminUserLookup');
// W4-D10: the ingest receipt log names the metrics a batch touched, never their values.
const { summarizeMetricKeys } = require('../utils/biometricAudit');
const { userLogId } = require('../services/privacy/logId');
const { PROFILE_SCALAR_METRICS } = require('../services/medicalProfileService');
const { isPhysiologicalHR, HR_MIN, HR_MAX } = require('../services/wearable/hrRange');
const suunto      = require('../services/wearable/suunto');
const User        = require('../models/User');
const MusicProfile = require('../models/MusicProfile');
const { buildProfile } = require('../services/musicProfileService');
const featureService = require('../services/features/featureService');
const { sanitizeSpotifyTrackUris } = require('../utils/spotifyUri');
const { resolveMusicProvider, resolvePlaybackProvider, resolveDataProviders } = require('../utils/providerSelect');
const { signConnectToken, signOauthState, verifyOauthState } = require('../utils/jwt');
const timingSafe = require('../utils/timingSafeEqual');
const { spendOnce, isRevoked } = require('../utils/tokenDenylist');
// Art.9 consent gate for the device-token-authed watch/hr path (audit H-9 follow-up).
const { getConsentStatus, HEALTH_CONSENT_PURPOSE } = require('../services/privacy/consent');
// H3a: the inline gates below (routes with no req.user for requireConsent) decide with the ONE
// shared definition of a current grant instead of hand-copied granted-and-not-stale checks.
const { isCurrentGrant, denialReason } = require('../services/privacy/healthConsentGate');
// Per-provider GDPR erasure — the LIVE disconnect route reuses this (clears credentials AND
// purges the provider's biometric/medical footprint AND best-effort deregisters). (T3.2)
const { eraseWearableProvider } = require('../services/privacy/wearableErasure');
const { purgeSpotifyData, spotifyUnlinkFields, settleSpotifyBeforeLink } = require('../services/privacy/spotifyErasure');
const { getRedis } = require('../config/redis');
const { YOUTUBE_CONNECT_ENABLED } = require('../config/youtubeSeal');

// BE-001 — THERE IS NO WEB DESTINATION ANY MORE. Every OAuth callback lands in the app.
//
// This used to carry a `frontendRedirect` to `${FRONTEND_URL}/integrations?…` and default to it
// whenever a signed state was unreadable or tampered. With the web surface deleted that default
// was a live P0, and its failure mode was the dangerous kind: with FRONTEND_URL unset, Express
// received the literal string `undefined/integrations?…` and sent it as a RELATIVE Location,
// resolved against the Railway origin — a 404 with no exception, no log line and nothing red.
// The defect was never where it pointed. It was that the failure was SILENT.
//
// The replacement is a CONSTANT deep link. It is never derived from the request: a
// request-derived redirect target is how open redirects are born, and the tampered-state path is
// exactly where an attacker would reach for one. The scheme is validated against a bare
// RFC-3986 grammar below, so a misconfigured APP_DEEPLINK_SCHEME cannot smuggle a host in.
//
// `FRONTEND_URL` NOW HAS ZERO READERS ANYWHERE IN THE BACKEND (BE-003 moved the last five, which
// were Garmin's). Nothing reads it, nothing requires it, and it is gone from .env.example. If a
// future change reaches for a web redirect again, it is adding a surface back — not restoring one.
const DEEP_LINK_SCHEME_RE = /^[a-z][a-z0-9+.-]*$/i;
const APP_SCHEME = () => {
  const raw = process.env.APP_DEEPLINK_SCHEME || 'kokonada';
  if (!DEEP_LINK_SCHEME_RE.test(raw)) {
    // Refuse rather than emit a redirect we cannot vouch for. Observable by construction.
    throw new Error(`APP_DEEPLINK_SCHEME is not a bare URI scheme: ${JSON.stringify(raw)}`);
  }
  return raw;
};
const appDeepLink = (query) => `${APP_SCHEME()}://integrations?${query}`;

// An unreadable or tampered state has no trustworthy destination, so it gets none: 400 with a
// plain body AND A LOGGED LINE. The whole point of BE-001 is that this stops being silent.
const failUnreadableState = (res, reason) => {
  console.warn(`[oauth] unroutable callback — ${reason}; refusing to redirect`);
  return res.status(400).json({ error: 'oauth_state_unreadable' });
};

const _returnTarget = (state) => {
  try { return verifyOauthState(state)?.returnTo === 'app' ? 'app' : 'web'; }
  catch { return null; } // unreadable/tampered — NOT a destination, see failUnreadableState
};
// `target` is retained in the signature because callers still distinguish a readable state from
// an unreadable one; both readable outcomes now go to the same constant deep link.
const oauthRedirect = (res, target, query) =>
  target === null
    ? failUnreadableState(res, 'signed state did not verify')
    : res.redirect(appDeepLink(query));
const failTo = (res, target, code) => oauthRedirect(res, target, `error=${encodeURIComponent(code)}`);

// Recover the authenticated user that a public OAuth callback belongs to, from
// the signed `state` minted at connect. Verifies signature, purpose, provider,
// and single-use (jti) status, then loads the live user. Returns null on any
// failure so the caller can redirect gracefully.
async function userFromOauthState(state, provider) {
  let payload;
  try { payload = verifyOauthState(state); } catch { return null; }
  if (payload.purpose !== 'oauth-state' || payload.provider !== provider) return null;
  if (payload.jti && (await isRevoked(payload.jti))) return null; // replay guard
  const user = await User.findById(payload.uid);
  if (!user || user.deletedAt) return null;
  return { user, payload };
}

// The state's one use, so a captured callback URL can't be replayed (audit F1): true for the first callback only, and a throw when
// Redis cannot mark it (BE-923). Taken once the provider has answered, before anything is erased or stored: a failed exchange
// leaves the state good, and nothing is linked on a use nobody could mark.
async function spendState(payload) {
  const ttl = payload.exp ? payload.exp - Math.floor(Date.now() / 1000) : 600;
  return spendOnce(payload.jti, ttl);
}

// POST /api/integrations/connect-token
// Mints a short-lived single-use token the web client appends as ?ct= to the
// top-level OAuth connect navigation (which cannot send an auth header). Replaces
// putting the long-lived session JWT in the URL. (audit F1)
exports.connectToken = (req, res) => {
  res.json({ connectToken: signConnectToken(req.user._id.toString()) });
};

// ── Spotify ───────────────────────────────────────────────────────────────────

// GET /api/integrations/spotify/connect  (auth required — req.user is set)
// Mints a signed `state` carrying the userId, then redirects to Spotify's OAuth
// page. No state cookie: identity round-trips through the provider in the signed
// state, so the public callback needs no cookie. Mobile clients open this in a
// WebView / in-app browser.
exports.spotifyConnect = (req, res) => {
  // returnTo=app (mobile) is remembered in the signed state so the callback deep-links back
  // into the native app instead of the website. Whitelisted to 'app' — nothing else is honored.
  const extra = req.query?.returnTo === 'app' ? { returnTo: 'app' } : {};
  const state = signOauthState(req.user._id.toString(), 'spotify', extra);
  res.redirect(spotify.getAuthUrl(state));
};

// The fields the callback reads, fresh, to decide the purge before link (BE-053 / BE-064).
const SETTLE_MARKERS = 'spotifyRevocationSuspectedAt spotifyErasurePendingAt';

// GET /api/integrations/spotify/callback  (PUBLIC — no auth middleware)
// Spotify redirects the browser here as a top-level navigation with no usable
// credential; the user is recovered from the signed `state`.
exports.spotifyCallback = async (req, res) => {
  const { code, state, error } = req.query;
  // Learn the return target (native app vs website) from the signed state so BOTH success and
  // every failure land back where the user started. An unreadable state has no destination (BE-001).
  const target = _returnTarget(state);
  try {
    if (error) return failTo(res, target, `spotify_${error}`);

    const recovered = await userFromOauthState(state, 'spotify');
    if (!recovered) return failTo(res, target, 'spotify_state');
    const { payload } = recovered;
    let { user } = recovered;

    const tokens = await spotify.exchangeCode(code);
    // Verify the token works before persisting. MB-809: a person who is not on a development-mode app's list gets a 403 here, on
    // the first call after a working login; that is its own closed code (the phone opens its "not on the list" sheet), no token is
    // stored and nothing is settled for a link that never happened. One fixed line is logged: no Spotify text, no personal data.
    try {
      await spotify.getProfile(tokens.accessToken);
    } catch (e) {
      if (!spotify.isNotRegisteredError(e)) throw e;
      console.warn('[spotify] connect refused: the account is not on the developer-mode list');
      return failTo(res, target, 'spotify_not_listed');
    }

    if (!(await spendState(payload))) return failTo(res, target, 'spotify_state'); // single-use
    // BE-053 / BE-064 — purge before link: a revocation marker or an owed erasure is finished BEFORE
    // the new token is stored. A purge that throws lands in the catch below: no token, spotify_failed.
    // Decided on a FRESH read of the markers, made here — after the code exchange and getProfile, right before the token
    // is stored — so a mark the daily run sets during the exchange is settled too (the architect and SEC365-3 at 4df7b53).
    // The settle writes the store directly, so the doc is then read again: a stale copy would not write back the fields
    // the unlink cleared (assigning musicProvider its old value is not a modification).
    const markers = await User.findById(user._id, SETTLE_MARKERS);
    if (markers?.spotifyRevocationSuspectedAt || markers?.spotifyErasurePendingAt) {
      await settleSpotifyBeforeLink(user._id);
      user = await User.findById(user._id);
      if (!user) return failTo(res, target, 'spotify_failed');
    }

    // Encrypt and persist tokens — never store plain text
    user.musicProvider = 'spotify';
    user.setToken('spotifyToken', tokens);
    user.spotifyRevocationSuspectedAt = null; // a fresh grant: nothing left to suspect
    user.spotifyRevocationErasedAt = null; // MB-375: the Profile notice ends with the new link
    // RA-5: written even when the doc already reads null. The daily run can mark the OLD grant while the
    // code exchange is in flight; null over an in-memory null is no modification, and the marker would
    // otherwise stay on the new link.
    user.markModified?.('spotifyRevocationSuspectedAt');
    user.markModified?.('spotifyRevocationErasedAt');
    // Record the GRANTED scopes so /status can tell the client whether Like/Export
    // will work. Log them so a missing-scope reconnect is diagnosable (audit #5).
    user.spotifyScopes = tokens.scope || '';
    user.spotifyLinkedAt = new Date(); // BE-865: H-67's clientAt is compared with it
    console.info(`[spotify] connected — granted scopes: ${tokens.scope || '(none reported)'}`);
    await user.save();
    // The state's one use was taken above, before the settle and the save.

    // Non-blocking: analyze full library and upsert MusicProfile in the background
    setImmediate(async () => {
      const uid = user._id.toString();
      try {
        // Stream build progress to the user's socket room so the dashboard can show a
        // live "Analyzing your library… %" banner (#2). Best-effort — never blocks.
        await buildProfile(uid, user, (pct, label) => {
          getIo()?.to(`user:${uid}`).emit('profile_progress', { pct, label });
        });
      } catch (e) {
        console.error('[musicProfile] Spotify build failed:', e.message);
        getIo()?.to(`user:${uid}`).emit('profile_progress', { pct: 100, label: 'Setup failed', error: true });
      }
    });

    // Land the user back where they started: the native app (mobile) or the website.
    oauthRedirect(res, target, 'music=spotify');
  } catch (err) {
    console.error('[Spotify Callback Catch]', {
      status:  err?.response?.status,
      data:    err?.response?.data,
      message: err?.message,
      stack:   err?.stack,
    });
    return failTo(res, target, 'spotify_failed');
  }
};

// BE-865: the phone's time of the press, from `?clientAt=` (a DELETE body is not always forwarded) or the body: an ISO instant, or
// nothing. Anything the server cannot read is "none": there is nothing to compare, and the disconnect is the person's.
const ISO_INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
// BE-888 (RA-A23): `agoMs` is the age of the press on the PHONE's own stopwatch, whole milliseconds from 0 to 30 days, in the query or the
// body. It needs no shared clock, so a phone whose clock runs behind cannot read its press as older than a link. The press is the
// server's now minus agoMs; when both agoMs and clientAt come, agoMs wins. Unlike an unreadable clientAt (ignored), a bad agoMs is
// refused: the phone sent the newer field and said something that is not a duration.
const MAX_AGO_MS = 30 * 24 * 3600e3;
function agoMsOf(req) {
  const inQuery = req.query?.agoMs !== undefined;
  const raw = inQuery ? req.query.agoMs : req.body?.agoMs;
  if (raw === undefined) return { ms: null };
  let n;
  // H-67: a query value is always text of digits; a body value is a JSON number, so the text "12" in a body is not one.
  if (inQuery && typeof raw === 'string' && /^\d+$/.test(raw)) n = Number(raw);
  else if (!inQuery && typeof raw === 'number') n = raw;
  return Number.isInteger(n) && n >= 0 && n <= MAX_AGO_MS ? { ms: n } : { bad: true };
}

function pressedAt(req, ago = agoMsOf(req)) {
  if (ago.ms !== null && !ago.bad) return Date.now() - ago.ms;
  const raw = req.query?.clientAt ?? req.body?.clientAt;
  if (typeof raw !== 'string' || !ISO_INSTANT_RE.test(raw)) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? Math.min(ms, Date.now()) : null; // a clock ahead of ours is "now"
}

// DELETE /api/integrations/spotify/disconnect
// Spotify Developer Terms V.8: stop using the account, then delete what was derived from it —
// synchronously, before answering (HX-2 M5; the purge lives in services/privacy/spotifyErasure).
// The intent is recorded FIRST and in one write — the token goes and the owed purge is marked — so a
// purge that fails still completes within 5 days: the response errors, and the daily sessionTrim
// run finishes it (M6). This handler runs only on the user's own Disconnect, never on a Spotify
// 400/401. A grant revoked on Spotify's side is erased by another path: a 400 invalid_grant marks the
// account, and the daily token-health run confirms it on a re-check and then makes this same unlink
// write and purge (BE-053, services/privacy/spotifyRevocation.js).
// Global cross-user corpus/embedding/feature caches are eliminated separately by the one-time
// Spotify purge (scripts/purgeSpotifyCorpus.js), not per-user erasure.
exports.spotifyDisconnect = async (req, res, next) => {
  try {
    const userId = req.user._id;
    // BE-865: pressed (offline) before a link another phone made later: that newer link is not this press's to remove.
    // Nothing is unlinked and nothing is purged; the phone treats the owed request as done and asks the status again.
    const ago = agoMsOf(req);
    if (ago.bad) return res.status(400).json({ error: 'invalid_ago_ms' });
    const pressed = pressedAt(req, ago);
    const linkedAt = req.user.spotifyLinkedAt ? new Date(req.user.spotifyLinkedAt).getTime() : null;
    if (pressed !== null && linkedAt !== null && pressed < linkedAt) {
      return res.json({ message: 'Spotify link kept: it was made after the disconnect was pressed', superseded: true });
    }
    // The same unlink write a confirmed revocation makes (BE-053), so both end in the same state.
    if (pressed !== null) {
      // BE-885: the comparison above was made on the user loaded at the start; a link another phone makes before this write
      // would be removed with the old one. So the condition is the write's own filter: the link is not newer than the press
      // (a link with no time, made before BE-865, passes). A write that matched nothing because of it is the same "superseded".
      const unlink = await User.updateOne(
        { _id: userId, $or: [{ spotifyLinkedAt: null }, { spotifyLinkedAt: { $lte: new Date(pressed) } }] },
        { $set: spotifyUnlinkFields() },
      );
      if ((unlink?.matchedCount ?? 0) === 0 && await User.exists({ _id: userId, spotifyLinkedAt: { $gt: new Date(pressed) } })) {
        return res.json({ message: 'Spotify link kept: it was made after the disconnect was pressed', superseded: true });
      }
    } else {
      Object.assign(req.user, spotifyUnlinkFields());
      await req.user.save();
    }
    await purgeSpotifyData(userId);
    res.json({ message: 'Spotify disconnected' });
  } catch (err) {
    next(err);
  }
};

// GET /api/integrations/spotify/status
// `connected` = a token exists. `canSave` = the token also carries user-library-modify
// so the client can enable the Like button and prompt a reconnect ONCE up front
// instead of failing on every click (audit #5).
exports.spotifyStatus = (req, res) => {
  const connected = !!req.user.spotifyToken?.blob;
  const scopes    = req.user.spotifyScopes || '';
  const hasLibraryWrite = scopes.includes('user-library-modify');
  res.json({ connected, hasLibraryWrite, canSave: hasLibraryWrite });
};

// The auth middleware loads req.user with the encrypted token blobs stripped
// (`.select('-spotifyToken -youtubeMusicToken -wearableToken')`) so they never
// ride along on the request object. Any handler that must READ or REFRESH a
// provider token — or report which provider is actually connected — has to
// re-load the full document, or getToken()/resolveMusicProvider see no token and
// wrongly report "not connected" (the silent token + playback 400 bug).
function loadUserWithTokens(req) {
  return User.findById(req.user._id);
}

// GET /api/integrations/spotify/token
// Returns a valid (auto-refreshed) decrypted Spotify access token for the Web Playback SDK.
exports.getSpotifyToken = async (req, res, next) => {
  try {
    const user = await loadUserWithTokens(req);
    const accessToken = await spotify.getValidToken(user);
    res.json({ access_token: accessToken });
  } catch (err) {
    // Differentiate so the frontend can act: a revoked/expired refresh token
    // (reconnect_required) prompts a Spotify reconnect; a never-connected user
    // (spotify_not_connected) is a benign state the SDK init should ignore.
    if (err.code === 'reconnect_required') {
      return res.status(401).json({ error: err.message, code: 'reconnect_required' });
    }
    if (err.code === 'spotify_not_connected') {
      return res.status(400).json({ error: err.message, code: 'spotify_not_connected' });
    }
    next(err);
  }
};

// POST /api/integrations/spotify/play
// Body: { uris: string[], deviceId?: string }
// Plays the given URIs. deviceId is the desktop Web Playback SDK device when
// present; on mobile (no SDK device) it is omitted and we transfer playback to
// the user's active Spotify device. 409 { reason: 'no_active_device' } tells the
// frontend to prompt the user to open Spotify.
exports.playSpotifyTracks = async (req, res, next) => {
  try {
    const { uris, deviceId } = req.body;
    if (!Array.isArray(uris) || uris.length === 0) {
      return res.status(400).json({ error: 'uris must be a non-empty array' });
    }

    // Defense in depth: never forward malformed/cross-provider URIs to Spotify.
    // A single bad URI makes Spotify 400 the whole batch, so we drop them here
    // and only fail when nothing playable remains.
    const playable = sanitizeSpotifyTrackUris(uris);
    if (playable.length === 0) {
      return res.status(422).json({ error: 'No playable Spotify track URIs', code: 'no_playable_tracks' });
    }

    const user = await loadUserWithTokens(req);
    await spotify.withFreshToken(user, async (token) => {
      let target = deviceId;
      if (!target) {
        target = await spotify.getActiveDevice(token);
        if (!target) {
          res.status(409).json({ reason: 'no_active_device' });
          return;
        }
      }
      await spotify.playTracks(token, playable, target);
      res.status(204).end();
    });
  } catch (err) {
    next(err);
  }
};

// Like button (Bug 7). PUT/DELETE/GET /api/integrations/spotify/saved-tracks.
// A 409 { reason: 'reconnect_required' } means the stored token predates the
// user-library-modify scope, so the frontend prompts a Spotify reconnect. A 403 with the scope
// granted is Spotify refusing the endpoint (BE-593): typed endpoint_rejected, it goes to next().
// PUT body: { ids: string[] } — save to Liked Songs.
exports.saveSpotifyTracks = async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.filter(Boolean) : [];
    if (ids.length === 0) return res.status(400).json({ error: 'ids must be a non-empty array' });
    if (ids.length > spotify.LIBRARY_MAX_IDS_PER_WRITE) return res.status(400).json({ error: `at most ${spotify.LIBRARY_MAX_IDS_PER_WRITE} ids per request` });
    const user = await loadUserWithTokens(req);
    await spotify.withFreshToken(user, (token) => spotify.saveTracks(token, ids), spotify.LIBRARY_WRITE_SCOPE);
    res.status(204).end();
  } catch (err) {
    if (err.code === 'insufficient_scope') return res.status(409).json({ reason: 'reconnect_required', error: err.message });
    next(err);
  }
};

// DELETE body: { ids: string[] } — remove from Liked Songs.
exports.removeSpotifyTracks = async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.filter(Boolean) : [];
    if (ids.length === 0) return res.status(400).json({ error: 'ids must be a non-empty array' });
    if (ids.length > spotify.LIBRARY_MAX_IDS_PER_WRITE) return res.status(400).json({ error: `at most ${spotify.LIBRARY_MAX_IDS_PER_WRITE} ids per request` });
    const user = await loadUserWithTokens(req);
    await spotify.withFreshToken(user, (token) => spotify.removeSavedTracks(token, ids), spotify.LIBRARY_WRITE_SCOPE);
    res.status(204).end();
  } catch (err) {
    if (err.code === 'insufficient_scope') return res.status(409).json({ reason: 'reconnect_required', error: err.message });
    next(err);
  }
};

// GET ?ids=a,b — returns { saved: { id: boolean } } so the UI can show the heart state.
exports.getSpotifyTracksSaved = async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) return res.json({ saved: {} });
    const user = await loadUserWithTokens(req);
    const saved = await spotify.withFreshToken(user, (token) => spotify.areTracksSaved(token, ids), spotify.LIBRARY_READ_SCOPE);
    res.json({ saved });
  } catch (err) {
    if (err.code === 'insufficient_scope') return res.status(409).json({ reason: 'reconnect_required', error: err.message });
    next(err);
  }
};

// ── YouTube ───────────────────────────────────────────────────────────────────
//
// DEC-122: connecting YouTube is sealed in code (config/youtubeSeal.js). While the seal stands,
// connect and callback answer `youtube_unavailable` whatever the deploy's variables say — the
// service falls back to the GOOGLE_* sign-in credentials, so configuration alone never kept it
// closed. The code behind the seal is dormant and goes at P3 (ARCH-012).
const YOUTUBE_SEALED_QUERY = 'error=youtube_unavailable';
const logYoutubeSealed = () => console.warn('[youtube] connect refused: sealed');

// GET /api/integrations/youtube/connect  (auth required)
exports.youtubeConnect = (req, res) => {
  // Before isConfigured(): a refusal must not depend on what the deploy happens to carry.
  if (!YOUTUBE_CONNECT_ENABLED) {
    logYoutubeSealed();
    return res.redirect(appDeepLink(YOUTUBE_SEALED_QUERY));
  }
  if (!youtube.isConfigured()) {
    console.error('[youtube] connect blocked: set YOUTUBE_REDIRECT_URI and a YOUTUBE_/GOOGLE_ client id+secret');
    // No state exists yet, so read the return target straight off the raw query param.
    return failTo(res, req.query?.returnTo === 'app' ? 'app' : 'web', 'youtube_unconfigured');
  }
  const { codeVerifier, codeChallenge } = youtube.generatePKCE();
  // Store the PKCE verifier inside the signed state so the public callback can
  // retrieve it without any server-side session. The JWT signature prevents tampering.
  // returnTo=app (mobile) rides alongside so the callback deep-links back into the native
  // app instead of the website. Whitelisted to 'app' — nothing else is honored.
  const extra = { cv: codeVerifier };
  if (req.query?.returnTo === 'app') extra.returnTo = 'app';
  const state = signOauthState(req.user._id.toString(), 'youtube', extra);
  res.redirect(youtube.getAuthUrl(state, codeChallenge));
};

// GET /api/integrations/youtube/callback  (PUBLIC — no auth middleware)
exports.youtubeCallback = async (req, res) => {
  const { code, state, error } = req.query;
  // Learn the return target (native app vs website) from the signed state so BOTH success and
  // every failure land back where the user started. An unreadable state has no destination (BE-001).
  const target = _returnTarget(state);
  // DEC-122: refused once the return target is known and before anything else — no state lookup,
  // no code exchange, no token. An unreadable state still gets BE-001's logged 400 through failTo.
  if (!YOUTUBE_CONNECT_ENABLED) {
    logYoutubeSealed();
    return failTo(res, target, 'youtube_unavailable');
  }
  try {
    if (error) return failTo(res, target, `youtube_${error}`);

    const recovered = await userFromOauthState(state, 'youtube');
    if (!recovered) return failTo(res, target, 'youtube_state');
    const { user, payload } = recovered;

    const tokens  = await youtube.exchangeCode(code, payload.cv);
    await youtube.getChannel(tokens.accessToken); // verify token works before persisting

    if (!(await spendState(payload))) return failTo(res, target, 'youtube_state'); // single-use
    user.musicProvider = 'youtube';
    user.setToken('youtubeMusicToken', tokens);
    await user.save();

    // Non-blocking: analyze full library and upsert MusicProfile in the background
    setImmediate(async () => {
      try {
        await buildProfile(user._id.toString(), user);
      } catch (e) {
        console.error('[musicProfile] YouTube build failed:', e.message);
      }
    });

    // Land the user back where they started: the native app (mobile) or the website.
    oauthRedirect(res, target, 'music=youtube');
  } catch (err) {
    console.error('[YouTube Callback Catch]', {
      status:  err?.response?.status,
      data:    err?.response?.data,
      message: err?.message,
      stack:   err?.stack,
    });
    return failTo(res, target, 'youtube_failed');
  }
};

// DELETE /api/integrations/youtube/disconnect
// DEC-122 (HX-3 T3): a sealed no-op. Connecting YouTube is sealed in code, so no account can come
// to hold a link, and a stored one may never be dropped without revoking it at Google (YouTube
// Developer Policies III.D.2.3.1; BE-022) — no revoke is built while the seal stands. So:
//   • no link → 200 and nothing changes;
//   • a link  → 409 youtube_link_present, and the link is KEPT for the DEC-122 contingency's
//               revoke-and-purge. One fixed line is logged: no user id, no token, no body.
// Neither branch writes to Mongo or Redis, rebuilds the profile or touches musicProvider. This
// replaced a handler that dropped the grant unrevoked, and that let any signed-in user empty their
// own library (no Spotify) or force a synchronous Spotify rebuild (with Spotify).
exports.youtubeDisconnect = async (req, res, next) => {
  try {
    // auth() strips the token blobs from req.user, so "linked" is read from the full document —
    // by the same definition GET /integrations/status reports to the app.
    const user = await loadUserWithTokens(req);
    if (resolveDataProviders(user).includes('youtube')) {
      console.error('[youtube] disconnect refused: link present (sealed)');
      return res.status(409).json({ error: 'youtube_link_present' });
    }
    res.json({ message: 'YouTube disconnected' });
  } catch (err) {
    next(err);
  }
};

exports.youtubeStatus = (req, res) => {
  const connected = !!req.user.youtubeMusicToken?.blob;
  res.json({ connected });
};

// ── Garmin (OAuth 2.0 + PKCE) ─────────────────────────────────────────────────

// GET /api/integrations/garmin/connect  (auth required)
// PKCE: generate verifier+challenge, carry the verifier inside the signed `state`
// so the PUBLIC callback recovers it with no server-side session (same pattern as
// YouTube). OAuth 1.0a (request-token cookie/Redis dance) was retired by Garmin.
exports.garminConnect = (req, res) => {
  if (!garmin.isConfigured()) {
    console.error('[garmin] connect blocked: set GARMIN_CONSUMER_KEY/SECRET and GARMIN_REDIRECT_URI');
    // No OAuth state exists yet at connect time, so there is nothing to read — the destination
    // is the constant deep link, which is where the app that started this navigation is waiting.
    return res.redirect(appDeepLink('error=garmin_unconfigured'));
  }
  const { codeVerifier, codeChallenge } = garmin.generatePKCE();
  const state = signOauthState(req.user._id.toString(), 'garmin', { cv: codeVerifier });
  res.redirect(garmin.getAuthUrl(state, codeChallenge));
};

// GET /api/integrations/garmin/callback  (PUBLIC — no auth middleware)
// Garmin redirects here with ?code&state. Recover the user + PKCE verifier from the
// signed state, exchange the code for tokens, verify, store, then kick off backfill.
exports.garminCallback = async (req, res) => {
  const { code, state, error } = req.query;
  // BE-003 — Garmin was the ONLY provider whose callback had no app branch on any path: every
  // outcome, success and failure alike, went to the web. It now routes through the same helpers
  // as Spotify and YouTube, so a readable state deep-links and an unreadable one gets the logged
  // 400 rather than a redirect nobody can vouch for.
  //
  // `target` is resolved BEFORE the try, matching spotifyCallback and youtubeCallback, because
  // the catch block below also needs it — declaring it inside the try would leave the error path
  // unable to see it, which is the one path most likely to be exercised in anger.
  //
  // Deliberately NOT threading `returnTo` through garminConnect the way Spotify does: since
  // BE-001 every readable state resolves to the same constant deep link, so a returnTo flag
  // would be a parameter that provably changes nothing — plumbing nothing sets, which this repo
  // has rejected before (H10). `target` here means readable-vs-unreadable, nothing more.
  const target = _returnTarget(state);
  try {
    if (error) return failTo(res, target, `garmin_${error}`);

    const recovered = await userFromOauthState(state, 'garmin');
    if (!recovered) return failTo(res, target, 'garmin_state');
    const { user, payload } = recovered;

    const tokens = await garmin.exchangeCode(code, payload.cv);
    const { garminUserId } = await garmin.getUserId(tokens.accessToken); // verify token works

    if (!(await spendState(payload))) return failTo(res, target, 'garmin_state'); // single-use
    // Store the OAuth2 token set (access + refresh + expiry). garminUserId is also
    // kept in plaintext so the server-to-server webhook can route pushes.
    user.wearableProvider = 'garmin';
    user.garminUserId = garminUserId;
    user.setToken('wearableToken', { ...tokens, garminUserId });
    await user.save();

    // Art.9 consent gate (audit H-9 follow-up): the backfill makes Garmin push 30 days of resting heart
    // rate (dailies only: DEC-211, R-10) to our webhook, so it must NOT be requested for a user without a
    // current consent grant. The webhook itself also drops unconsented data (defense in depth), but
    // we don't even ask for it here. If/when the user consents, a later sync re-establishes the grant.
    const consent = await getConsentStatus(user._id, HEALTH_CONSENT_PURPOSE);
    if (isCurrentGrant(consent)) {
      // Kick off the resting-heart-rate backfill (async, best-effort) — Garmin then pushes the
      // daily summaries to our webhook. (garmin.requestRestingHrBackfill)
      setImmediate(async () => {
        try { await garmin.requestRestingHrBackfill(tokens.accessToken); }
        catch (e) { console.error('[garmin] backfill kickoff failed:', e.message); }
      });
    } else {
      console.info(`[garmin] backfill skipped — no current Art.9 consent for user ${userLogId(user._id)}`);
    }

    oauthRedirect(res, target, 'biometric=garmin');
  } catch (err) {
    console.error('[Garmin Callback Catch]', {
      status:  err?.response?.status,
      data:    err?.response?.data,
      message: err?.message,
      stack:   err?.stack,
    });
    return failTo(res, target, 'garmin_failed');
  }
};

// DELETE /api/integrations/garmin/disconnect  (auth required)
// GDPR-grade disconnect: this is the LIVE "Disconnect Garmin" button's path. It must do the
// full per-provider erasure — clear the Garmin credentials, PURGE Garmin's biometric/medical
// footprint, and best-effort deregister with Garmin — not merely null the fields. Delegating to
// eraseWearableProvider keeps this route honest with docs/PRIVACY_DECLARATIONS.md; the local
// data purge always completes even if the (flag-gated) Garmin deregistration call fails.
exports.garminDisconnect = async (req, res, next) => {
  try {
    await eraseWearableProvider(req.user, 'garmin');
    res.json({ message: 'Garmin disconnected' });
  } catch (err) { next(err); }
};

// POST /api/integrations/garmin/webhook  (PUBLIC — Garmin Health API server-to-server push)
// Garmin posts { <summaryType>: [ { userId, ...summary }, ... ], ... }. There is no
// per-request auth header from Garmin, so the route is guarded by an unguessable
// secret (GARMIN_WEBHOOK_SECRET) and we only ingest summaries whose Garmin userId
// maps to a known user. Summaries are grouped per user, then handed to garminIngest.
//
// Auth is FAIL-CLOSED and UNCONDITIONAL: an unset secret always rejects (503),
// never gated on NODE_ENV (Railway may not set it, and a fail-open there would be
// catastrophic — local dev MUST set GARMIN_WEBHOOK_SECRET). Garmin cannot attach
// custom headers to its push POSTs, so the ?secret= query param is the PERMANENT
// live transport; the x-garmin-webhook-secret header is optional hardening for a
// trusted reverse proxy, and an absent OR empty header falls through to the query
// so a stray proxy header can't block real Garmin traffic. Comparison is constant
// time (timingSafeEqualStr — SHA-256 digest + timingSafeEqual) and summary.userId
// is validated as a string before any DB lookup so a NoSQL operator ({"$gt":""})
// can't poison another user's biometrics. (audit T2.1 / F1 / F2 / F3 / compliance C1)
exports.garminWebhook = async (req, res, next) => {
  try {
    const configured = process.env.GARMIN_WEBHOOK_SECRET;
    if (!configured) {
      return res.status(503).json({ error: 'garmin webhook not configured' });
    }
    const headerSecret = req.headers?.['x-garmin-webhook-secret'];
    const provided = (headerSecret == null || headerSecret === '')
      ? req.query?.secret
      : headerSecret;
    if (!timingSafe.timingSafeEqualStr(typeof provided === 'string' ? provided : '', configured)) {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const byGarminUser = new Map(); // garminUserId -> [{ type, summary }]
    for (const [type, list] of Object.entries(req.body || {})) {
      if (!Array.isArray(list)) continue;
      for (const summary of list) {
        const gid = summary?.userId;
        // Only a plain string is a valid Garmin userId — reject objects/operators
        // ({"$gt":""}) before they can reach User.findOne. (audit T2.1d)
        if (typeof gid !== 'string' || !gid) continue;
        if (!byGarminUser.has(gid)) byGarminUser.set(gid, []);
        byGarminUser.get(gid).push({ type, summary });
      }
    }

    let users = 0;
    let skipped = 0;
    for (const [gid, items] of byGarminUser) {
      const user = await resolveGarminUser(gid); // garminUserId is encrypted → resolve via blind index (T3.3)
      if (!user) continue;
      // Art.9 consent hard gate (audit H-9 follow-up): this lane carries special-category data
      // (SpO2 / respiration / body-battery beyond HR) and, as a server-to-server push, has no
      // req.user for the requireConsent middleware — so the SAME consent service is checked inline
      // on the resolved user. An unconsented or stale-consent user's summaries are DROPPED, never
      // persisted, mirroring the requireConsent 403 on the session-authed ingest routes.
      const consent = await getConsentStatus(user._id, HEALTH_CONSENT_PURPOSE);
      if (!isCurrentGrant(consent)) { skipped += 1; continue; }
      await garminIngest.ingestSummaries(user._id, items);
      users += 1;
    }
    if (skipped > 0) console.info(`[garmin] webhook dropped ${skipped} user(s) without current Art.9 consent`);

    res.status(200).json({ received: true, users });
  } catch (err) { next(err); }
};

// ── Apple HealthKit (mobile push bridge) ─────────────────────────────────────

// Mobile app pushes HealthKit samples here after reading them locally
exports.appleHealthPush = async (req, res, next) => {
  try {
    const { samples } = req.body;
    const result = await appleHealth.ingestBatch(req.user._id, samples);

    // Mark as connected on first successful push
    if (req.user.wearableProvider !== 'apple_health') {
      await activatePushWearable(req.user, 'apple_health');
    }

    res.json(result);
  } catch (err) { next(err); }
};

async function activatePushWearable(user, provider) {
  const previousProvider = user.wearableProvider ?? null;
  const previousVersion = Number(user.wearableConnectionVersion ?? 0);
  if (previousProvider === provider) return previousVersion;

  const connected = await User.findOneAndUpdate(
    { _id: user._id, wearableProvider: previousProvider },
    {
      $set: { wearableProvider: provider },
      $inc: { wearableConnectionVersion: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!connected) {
    throw Object.assign(new Error('wearable_connection_changed'), {
      code: 'wearable_connection_changed',
      statusCode: 409,
    });
  }

  user.wearableProvider = provider;
  user.wearableConnectionVersion = Number(
    connected.wearableConnectionVersion ?? previousVersion + 1,
  );
  return user.wearableConnectionVersion;
}

// ── Health store batch (HealthKit / Health Connect medical-profile backfill) ─────

// POST /api/integrations/health/batch  (auth required — JWT)
// The React Native companion app reads Garmin-synced data from the on-device OS
// health store and pushes batches of multi-metric samples here for the medical
// profile. heartRate lands in BiometricLog; resting HR / HRV / sleep stages are
// aggregated onto the user's MedicalProfile. Used for both the initial backfill and
// the ongoing background delta sync. (Health Connect on this client no longer reads
// SpO2/respiration — PR #152 scope-minimized those to their real, non-zero readers;
// those categories now arrive only via the Garmin server-to-server lane.)
exports.healthBatchIngest = async (req, res, next) => {
  // Always-on receipt log (#90): pairs with the mobile [koko] healthSync logs so ONE Sync
  // shows the full path — did the batch reach the server, and did it persist? The device
  // reads the data fine; the gap was an invisible upload boundary.
  const n = Array.isArray(req.body?.samples) ? req.body.samples.length : 'none';
  console.warn(`[healthBatch] recv platform=${req.body?.platform} samples=${n} user=${userLogId(req.user?._id)}`);
  try {
    const batch = parseHealthBatchRequest(req.body);
    const provider = batch.platform === 'healthkit' ? 'apple_health' : 'health_connect';

    // HealthKit profile reconciliation is provider-scoped. Activate the validated provider before
    // the synchronous v2 projection so the first successful batch can rebuild its profile too.
    const connectionVersion = batch.version === 2 && batch.platform === 'healthkit'
      ? await activatePushWearable(req.user, provider)
      : null;

    // SEC-BP-3: both doors store only the types the grant names; the contract above still validated every sample.
    const samples = withinGrant(batch.samples);
    const result = batch.version === 2
      ? await ingestV2Batch(req.user._id, batch.platform, samples, { connectionVersion })
      : await healthStore.ingestBatch(req.user._id, batch.platform, samples);
    // W4-D08: `rejected` is a count plus (path, validator-kind) pairs — never a submitted value.
    // W4-D10: this line used to serialise the whole `profileMetrics` object, i.e. write the median
    // resting HR / HRV / SpO2 / respiration and the night's sleep minutes to stdout on EVERY
    // successful batch — Art.9 special-category numbers, which §0.2.2 forbids in any log. The
    // receipt's job (#90: "did it reach the server, did it persist?") needs how many baselines
    // moved and which metrics they were, not what they said. Values stay in `res.json` below,
    // where they go to the authenticated owner over TLS rather than to the log stream.
    if (batch.version === 2) {
      console.warn(
        `[healthBatch] ok accepted=${result.accepted} created=${result.created} replayed=${result.replayed} `
        + `deleted=${result.deleted} projected=${result.projected}`,
      );
    } else {
      const pm = summarizeMetricKeys(result.profileMetrics, PROFILE_SCALAR_METRICS);
      console.warn(
        `[healthBatch] ok accepted=${result.accepted} inserted=${result.inserted} `
        + `rejected=${result.rejected?.count || 0} profileMetrics=${pm.count} profileMetricKeys=${pm.keys}`
        + (pm.unknown ? ` unknownProfileKeys=${pm.unknown}` : ''),
      );
    }

    // Mark the wearable provider on first push so the web UI reflects the connection.
    if (req.user.wearableProvider !== provider) {
      await User.findByIdAndUpdate(req.user._id, { wearableProvider: provider });
    }

    res.json(batch.version === 2
      ? { ...result, schemaVersion: 2, batchId: batch.batchId }
      : result);
  } catch (err) {
    if (err?.code && Number.isInteger(err.statusCode)) {
      const error = err.code === 'invalid_health_platform' && req.body?.schemaVersion == null
        ? 'platform must be "healthkit" or "health_connect"'
        : err.code;
      return res.status(err.statusCode).json({ error });
    }
    if (req.body?.schemaVersion === 2) console.warn('[healthBatch] FAILED v2');
    else console.warn(`[healthBatch] FAILED user=${userLogId(req.user?._id)}: ${err.message}`);
    next(err);
  }
};

// ── Suunto (webhooks) ─────────────────────────────────────────────────────────

// Suunto pushes workout data here; body must be raw Buffer for HMAC verification
// H3a (DT-S5 S-A, BE-010 addendum): handleWebhook writes BiometricLog, and this was the one ingest
// path with no Art.9 gate — with SUUNTO_WEBHOOK_SECRET unset outside production, any signed-in
// client could write heart rate here. Gated inline, before any parsing or write.
exports.suuntoWebhook = async (req, res, next) => {
  try {
    const reason = denialReason(await getConsentStatus(req.user._id, HEALTH_CONSENT_PURPOSE));
    if (reason) return res.status(403).json({ error: reason });
    const signature = req.headers['x-suunto-signature'];
    const result = await suunto.handleWebhook(req.user._id, req.rawBody, signature);
    res.json(result);
  } catch (err) { next(err); }
};

exports.wearableStatus = (req, res) => {
  res.json({
    provider:  req.user.wearableProvider || null,
    connected: !!req.user.wearableToken?.blob || req.user.wearableProvider === 'apple_health',
  });
};

// ── Garmin watch (sideloaded app — opaque device-token HR streaming) ─────────

const sha256Hex = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Shared by issueWatchToken and the pairing exchange below (audit L-15: only the
// UI-EXPOSURE mechanism changes — the actual mint logic is unchanged). Mutates
// `user` in place; caller is responsible for `await user.save()`.
function mintWatchToken(user) {
  const token = `whr_${crypto.randomBytes(32).toString('base64url')}`;
  user.watchToken = { hash: sha256Hex(token), createdAt: new Date(), lastSeenAt: null };
  user.wearableProvider = 'garmin';
  return token;
}

// POST /api/integrations/watch/token  (auth required)
// Mints a long-lived opaque device token for the watch app. Stores only the
// hash; returns the plaintext once. Re-issuing overwrites the hash, which
// instantly revokes any previously issued token. Retained for non-browser/API
// callers; the web UI itself now uses the pairing-code flow below (audit L-15)
// so the long-lived token is never rendered in the browser DOM or clipboard.
exports.issueWatchToken = async (req, res, next) => {
  try {
    const token = mintWatchToken(req.user);
    await req.user.save();
    res.status(201).json({ token });
  } catch (err) { next(err); }
};

// DELETE /api/integrations/watch/token  (auth required)
exports.revokeWatchToken = async (req, res, next) => {
  try {
    req.user.watchToken = null;
    req.user.wearableProvider = null;
    await req.user.save();
    res.json({ message: 'Watch disconnected' });
  } catch (err) { next(err); }
};

// GET /api/integrations/watch/status  (auth required)
// Powers the frontend connection badge. lastSeenAt is updated on each successful
// HR ingest (see watchHrIngest); it is null until the first ping.
exports.watchStatus = (req, res) => {
  res.json({
    connected:  !!req.user.watchToken?.hash,
    lastSeenAt: req.user.watchToken?.lastSeenAt ?? null,
  });
};

// POST /api/integrations/watch/hr  (PUBLIC — device-token auth, not session)
// The sideloaded watch app POSTs live HR here ~every 5 minutes. We authenticate
// by hashing the Bearer token, look up the user's live browser socket, and feed
// the reading into the biometric pipeline in immediate mode (each ping trusted as
// the new sustained HR; recalibration fires on a band/activity change — see
// _shouldRecalibrate in biometricHandler).
exports.watchHrIngest = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing watch token' });
    }
    const hash = sha256Hex(header.slice(7));
    const user = await User.findOne({ 'watchToken.hash': hash, deletedAt: null }).select('_id');
    if (!user) return res.status(401).json({ error: 'Invalid watch token' });

    // Art.9 consent hard gate (audit H-9 follow-up, resilience-audit finding): this route
    // authenticates by device token, so it has no req.user for the session-authed requireConsent
    // middleware to key on — checked inline instead, on the SAME already-resolved user._id,
    // against the SAME consent service every other special-category ingestion path uses. Runs
    // BEFORE any body validation/processing (fail fast, no partial work on an unconsented user).
    // H3a: decided by the shared isCurrentGrant; the reason is spelled out here (not denialReason)
    // so the pinned route test can keep asserting this handler's own consent_required literal.
    const consentStatus = await getConsentStatus(user._id, HEALTH_CONSENT_PURPOSE);
    if (!isCurrentGrant(consentStatus)) {
      return res.status(403).json({ error: consentStatus?.granted === true ? 'consent_stale' : 'consent_required' });
    }

    const { heartRate, activityType, ts } = req.body || {};
    // ONE physiological range for the whole system (D9). This route used to accept
    // 30-230 while the handler it feeds requires 30-220, so a 221-230 reading was
    // accepted with a 202 and then silently dropped one call later.
    if (!isPhysiologicalHR(heartRate)) {
      return res.status(400).json({ error: `heartRate must be a finite number between ${HR_MIN} and ${HR_MAX}` });
    }
    const activity = Number.isInteger(activityType) ? activityType : 0;
    const startTimeLocal =
      typeof ts === 'string' && ts && !Number.isNaN(new Date(ts).getTime())
        ? ts
        : new Date().toISOString();

    // Record liveness for the frontend staleness indicator (fire-and-forget).
    User.updateOne({ _id: user._id }, { $set: { 'watchToken.lastSeenAt': new Date() } })
      .catch((e) => console.error('[watchHrIngest] lastSeenAt update failed:', e.message));

    const io = getIo();
    const room = io?.sockets?.adapter?.rooms?.get(`user:${user._id}`);
    if (!room || room.size === 0) return res.status(409).json({ live: false });

    // Deliver to EVERY live socket in the user's room (defect C — Live-mode intermittency).
    // liveMode is per-socket state, set on whichever socket the app toggled Live on. The old
    // "first socket only" (connection order) meant that after an app reconnect the reading
    // could land on a stale/Manual socket whose recalibrateForBand early-returns, so the
    // band-serve silently never fired — intermittently, depending on socket order. Each
    // socket's own liveMode gate still decides whether it serves, so a Manual/idle socket
    // just updates its HR and no-ops — no duplicate playback (the old web-multi-tab concern
    // is moot for the single App-Remote mobile client).
    let delivered = 0;
    for (const socketId of room) {
      const socket = io.sockets.sockets.get(socketId);
      if (!socket) continue;
      handleBiometricReading(socket, 'garmin', { heartRate, activityType: activity, startTimeLocal }, { immediate: true });
      delivered += 1;
    }
    if (delivered === 0) return res.status(409).json({ live: false });
    return res.status(202).json({ ok: true });
  } catch (err) { next(err); }
};

// GET /api/integrations/status
// Returns the active music and biometric provider for the authenticated user.
exports.getIntegrationsStatus = async (req, res, next) => {
  try {
    // Re-load with the token blobs so resolveMusicProvider can actually see them
    // (req.user has them stripped). Report the EFFECTIVE provider — the one with
    // a stored token — not a stale `musicProvider` string, so the frontend drives
    // the SDK/playback for a provider that really has a usable token.
    const user = await loadUserWithTokens(req);
    // Whether the stored Spotify token carries user-library-modify, so the client
    // can enable the Like button (and prompt a single reconnect when missing)
    // instead of discovering it via a 409 on every click (audit #5).
    const scopes = user.spotifyScopes || '';
    const dataProviders = resolveDataProviders(user);
    res.json({
      // Back-compat: the single "effective" provider (Spotify preferred).
      musicProvider:     resolveMusicProvider(user),
      // New role model — Spotify is the PLAYBACK engine, both can be DATA engines
      // simultaneously. The UI shows both as connected and labels their roles.
      playbackProvider:  resolvePlaybackProvider(user),   // 'spotify' | null
      dataProviders,                                       // ['spotify','youtube'] (either/both)
      spotifyConnected:  dataProviders.includes('spotify'),
      youtubeConnected:  dataProviders.includes('youtube'),
      biometricProvider: user.wearableProvider ?? null,
      spotifyCanSave:    scopes.includes('user-library-modify'),
      // MB-375: the Spotify data was erased because Spotify refused access (a confirmed revocation,
      // BE-053), as opposed to never connected or disconnected in the app. Cleared by the next link.
      spotifyErasedAfterRefusal: !!user.spotifyRevocationErasedAt,
      // BE-864 (MB-809): Spotify refused the grant, so the phone draws "access revoked", not "expired". True from the first
      // refresh Spotify refuses with invalid_grant (the token is still stored; `spotifyRevocationSuspectedAt`, BE-053) through
      // the confirmed erasure (the token is gone; `spotifyRevocationErasedAt`) and until a new link or the person's own
      // disconnect clears both. Any other failure (an expired access token, a wrong client id, a 5xx) marks nothing, so it
      // stays false and the phone says "expired".
      spotifyRevoked: !!user.spotifyRevocationErasedAt || (!!user.spotifyToken?.blob && !!user.spotifyRevocationSuspectedAt),
      // MB-809 (the prototype's spMarked): a new link would delete what came from Spotify first (BE-053 / BE-064: the callback
      // settles exactly these two markers before it stores a token). True while an erasure is owed after a disconnect or a
      // revocation mark is not erased yet; false once the purge has run, so the phone can say "deleted before the new connection".
      spotifyEraseOwed: !!user.spotifyErasurePendingAt || !!user.spotifyRevocationSuspectedAt,
    });
  } catch (err) {
    next(err);
  }
};

// Force-hydrate the caller's library synchronously (bypasses the async feature-hydration
// queue) and return the provider breakdown — a diagnose-and-fix for an empty AudioFeature
// store (the "same playlist" root cause: no features → the scorer can't differentiate
// mood/HR). ReccoBeats measures spotify:<id>; both spotify: and youtube_music: are dropped
// before persistence (third-party-ToS containment, featureService.js) — only mbid: (CC0)
// features land in AudioFeature, so a connected user's own youtube: tracks stay featureless.
exports.hydrateLibrary = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const profile = await MusicProfile.findOne({ userId }).lean();
    const library = profile?.library ?? [];
    if (!library.length) return res.status(200).json({ summary: { requested: 0 }, note: 'empty library' });
    const summary = await featureService.hydrate(library);
    console.warn(`[hydrateLibrary] user=${userId} ${JSON.stringify(summary)}`);
    return res.status(200).json({ summary });
  } catch (err) {
    next(err);
  }
};
