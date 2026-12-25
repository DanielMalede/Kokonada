'use strict';

process.env.ENCRYPTION_KEY       = 'a'.repeat(64);
process.env.JWT_SECRET            = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV              = 'test';
process.env.SPOTIFY_CLIENT_ID     = 'spotify_client_id';
process.env.SPOTIFY_CLIENT_SECRET = 'spotify_client_secret';
process.env.SPOTIFY_REDIRECT_URI  = 'http://localhost:5000/api/integrations/spotify/callback';
process.env.YOUTUBE_CLIENT_ID     = 'yt_client_id';
process.env.YOUTUBE_CLIENT_SECRET = 'yt_client_secret';
process.env.YOUTUBE_REDIRECT_URI  = 'http://localhost:5000/api/integrations/youtube/callback';
process.env.GARMIN_CONSUMER_KEY   = 'garmin_key';
process.env.GARMIN_CONSUMER_SECRET = 'garmin_secret';
process.env.GARMIN_REDIRECT_URI   = 'http://localhost:5000/api/integrations/garmin/callback';
process.env.SUUNTO_WEBHOOK_SECRET = 'suunto_secret';
process.env.MOBILE_DEEP_LINK      = 'kokonada://';
process.env.GARMIN_WEBHOOK_SECRET = 'garmin_webhook_secret';

// ── DT-B3 fixture (HX-3, DEC-122): the YouTube connect/callback path is DORMANT ───
// Production seals it (config/youtubeSeal.js: YOUTUBE_CONNECT_ENABLED = false), and that sealed
// behaviour is pinned with the REAL module in youtubeSeal.integration.test.js. The connect/callback
// tests in this file cover the dormant code behind the seal, so they run against a fixture that opens
// ONLY the connect seal; egress stays false, and nothing here tests the disconnect through it. This
// fixture, the tests that need it and the dormant path are deleted at D (P3, ARCH-012).
jest.mock('../app/config/youtubeSeal', () => ({ YOUTUBE_CONNECT_ENABLED: true, YOUTUBE_EGRESS_ENABLED: false }));

// ── Service mocks (factory form — never loads the real modules, avoids mongoose) ─
jest.mock('../app/services/musicProfileService', () => ({
  buildProfile: jest.fn().mockResolvedValue({ topGenres: [], library: [] }),
}));
jest.mock('../app/services/spotify', () => ({
  getAuthUrl:             jest.fn(),
  exchangeCode:           jest.fn(),
  getProfile:             jest.fn(),
  getValidToken:          jest.fn(),
  getTopTrackFeatures:    jest.fn(),
  paginateLikedSongs:     jest.fn(),
  paginatePlaylistTracks: jest.fn(),
  batchAudioFeatures:     jest.fn(),
  getRecommendations:     jest.fn(),
}));
jest.mock('../app/services/youtube', () => ({
  getAuthUrl:              jest.fn(),
  isConfigured:            jest.fn(),
  generatePKCE:            jest.fn().mockReturnValue({ codeVerifier: 'test-cv', codeChallenge: 'test-cc' }),
  exchangeCode:            jest.fn(),
  exchangeCodeFromGIS:     jest.fn(),
  getChannel:              jest.fn(),
  getValidToken:           jest.fn(),
  getLikedVideos:          jest.fn(),
  paginateLikedVideos:     jest.fn(),
  paginatePlaylistItems:   jest.fn(),
  searchRecommendations:   jest.fn(),
}));
jest.mock('../app/services/wearable/garmin', () => ({
  isConfigured:            jest.fn().mockReturnValue(true),
  generatePKCE:            jest.fn().mockReturnValue({ codeVerifier: 'test-cv', codeChallenge: 'test-cc' }),
  getAuthUrl:              jest.fn(),
  exchangeCode:            jest.fn(),
  getUserId:               jest.fn(),
  requestRestingHrBackfill: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../app/services/wearable/garminIngest', () => ({
  ingestSummaries: jest.fn(),
}));
// garminUserId is encrypted — the webhook resolves the plaintext gid via this blind-index lookup.
jest.mock('../app/services/wearable/garminUserLookup', () => ({
  resolveGarminUser: jest.fn(),
}));
jest.mock('../app/services/wearable/appleHealth', () => ({
  ingestBatch: jest.fn(),
}));
jest.mock('../app/services/wearable/healthStore', () => ({
  ingestBatch: jest.fn(),
}));
jest.mock('../app/services/wearable/healthStoreV2', () => ({
  ingestV2Batch: jest.fn(),
}));
// suunto mock — only handleWebhook and getWorkouts need mocking here;
// verifyWebhookSignature is tested via its real crypto logic below
jest.mock('../app/services/wearable/suunto', () => ({
  verifyWebhookSignature: jest.fn(),
  handleWebhook:          jest.fn(),
  getWorkouts:            jest.fn(),
}));
jest.mock('../app/services/features/featureService', () => ({
  hydrate:          jest.fn(),
  enqueueHydration: jest.fn(),
}));

// Mock mongoose models to avoid the Node 21 / mongoose 9 incompatibility
jest.mock('../app/models/BiometricLog', () => ({}));
jest.mock('../app/models/MusicProfile', () => ({ deleteOne: jest.fn().mockResolvedValue({}), findOneAndUpdate: jest.fn().mockResolvedValue({}), findOne: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({ deleteMany: jest.fn().mockResolvedValue({}) }));
// HX-2: the disconnect purge also strips PlaylistSession provider fields and the Spotify pool rows
// (proven on real Mongo in spotifyDisconnectErasure.integration.test.js); stubbed here like its siblings.
jest.mock('../app/models/PlaylistSession', () => ({ updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }) }));
jest.mock('../app/models/UnclassifiedTrack', () => ({ deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }) }));
// BE-560: the disconnect purge also erases the Spotify tracks listed in History (proven on real Mongo in
// moment.spotifyErasure.integration.test.js); stubbed here like its siblings.
jest.mock('../app/models/MomentTracks', () => ({ deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }) }));
// patternsFor stays real: the Spotify disconnect deletes the registered namespaces strictly (HX-2).
jest.mock('../app/utils/userRedisPurge', () => ({
  ...jest.requireActual('../app/utils/userRedisPurge'),
  purgeUserKeys: jest.fn().mockResolvedValue(0),
}));
// garminDisconnect now delegates the full GDPR erasure to this module (credentials + data purge +
// best-effort deregister). Its REAL behaviour is proven against real Mongo in
// garminDisconnectErasure.integration.test.js; here we only assert the controller delegates.
jest.mock('../app/services/privacy/wearableErasure', () => ({
  eraseWearableProvider: jest.fn().mockResolvedValue({ biometricLogs: 0, medicalProfiles: 0 }),
}));
jest.mock('../app/models/User', () => ({
  findByIdAndUpdate: jest.fn().mockResolvedValue(true),
  findOneAndUpdate:  jest.fn().mockResolvedValue(true),
  findById:          jest.fn(),
  findOne:           jest.fn(),
  updateOne:         jest.fn().mockResolvedValue({}),
}));
// Art.9 consent service — the Garmin webhook + callback backfill now gate on a current grant.
// Default to granted so the connected-Garmin paths under test are exercised end-to-end.
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));

const spotify     = require('../app/services/spotify');
const youtube     = require('../app/services/youtube');
const garmin      = require('../app/services/wearable/garmin');
const healthStore = require('../app/services/wearable/healthStore');
const { ingestV2Batch } = require('../app/services/wearable/healthStoreV2');
const garminIngest = require('../app/services/wearable/garminIngest');
const { resolveGarminUser } = require('../app/services/wearable/garminUserLookup');
const User        = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const featureService = require('../app/services/features/featureService');
const { signOauthState, verifyOauthState } = require('../app/utils/jwt');
const timingSafe = require('../app/utils/timingSafeEqual');

const ctrl = require('../app/controllers/integrationsController');
const { normalize } = require('../app/services/wearable/adapter');

// ── Helpers ───────────────────────────────────────────────────────────────────
function buildUser(overrides = {}) {
  return {
    _id: 'user-123',
    spotifyToken:      null,
    youtubeMusicToken: null,
    wearableProvider:  null,
    wearableConnectionVersion: 0,
    wearableToken:     null,
    setToken: jest.fn(function (field, obj) { this[field] = { blob: 'encrypted' }; }),
    getToken: jest.fn(),
    save:     jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function buildRes() {
  const res = {
    cookie:      jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
    redirect:    jest.fn().mockReturnThis(),
    status:      jest.fn().mockReturnThis(),
    json:        jest.fn().mockReturnThis(),
  };
  return res;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SPOTIFY
// ═══════════════════════════════════════════════════════════════════════════════
describe('Spotify OAuth flow', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('spotifyConnect', () => {
    it('redirects to Spotify with a signed state (no cookie needed)', () => {
      spotify.getAuthUrl.mockReturnValue('https://accounts.spotify.com/authorize?...');

      const req = { user: buildUser() };
      const res = buildRes();

      ctrl.spotifyConnect(req, res);

      // No state cookie — identity travels in the signed state instead
      expect(res.cookie).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('accounts.spotify.com'));
    });

    it('passes a signed-JWT state token (3 dot-separated segments) to getAuthUrl', () => {
      spotify.getAuthUrl.mockReturnValue('https://accounts.spotify.com/authorize');

      ctrl.spotifyConnect({ user: buildUser() }, buildRes());

      const stateArg = spotify.getAuthUrl.mock.calls[0][0];
      expect(stateArg.split('.')).toHaveLength(3); // header.payload.signature
    });

    it('threads returnTo=app into the signed state for a mobile connect', () => {
      spotify.getAuthUrl.mockReturnValue('https://accounts.spotify.com/authorize');

      ctrl.spotifyConnect({ user: buildUser(), query: { returnTo: 'app' } }, buildRes());

      const stateArg = spotify.getAuthUrl.mock.calls[0][0];
      expect(verifyOauthState(stateArg).returnTo).toBe('app');
    });

    it('leaves returnTo unset for a web connect (default)', () => {
      spotify.getAuthUrl.mockReturnValue('https://accounts.spotify.com/authorize');

      ctrl.spotifyConnect({ user: buildUser() }, buildRes());

      const stateArg = spotify.getAuthUrl.mock.calls[0][0];
      expect(verifyOauthState(stateArg).returnTo).toBeUndefined();
    });
  });

  describe('spotifyCallback', () => {
    const validState = () => signOauthState('user-123', 'spotify');
    const appState   = () => signOauthState('user-123', 'spotify', { returnTo: 'app' });

    // BE-001 — a provider error with a READABLE state still has a destination, so it deep-links.
    // The fixture now carries a valid state, which is what Spotify actually sends back on a deny;
    // the previous version omitted it and so was silently exercising the unreadable-state path.
    it('deep-links with an error when Spotify returns an error param', async () => {
      const req = { query: { error: 'access_denied', state: validState() }, cookies: {} };
      const res = buildRes();
      await ctrl.spotifyCallback(req, res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_access_denied');
    });

    // BE-001 — INVERTED. These used to redirect to `${FRONTEND_URL}/integrations?error=…`, and
    // with FRONTEND_URL unset that was the literal string `undefined/integrations?…` — which
    // Express sends as a RELATIVE Location resolved against the API origin: a silent 404, no
    // exception, no log. An unreadable state has no trustworthy destination and must not be
    // handed one, so it now gets a 400 and a logged line. The redirect must NOT happen: a
    // request-derived destination on exactly this path is how open redirects are born.
    it('400s on a TAMPERED state instead of redirecting anywhere', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const req = { query: { code: 'abc', state: 'wrong-state' }, cookies: {} };
      const res = buildRes();
      await ctrl.spotifyCallback(req, res);

      expect(spotify.exchangeCode).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'oauth_state_unreadable' });
      expect(warn).toHaveBeenCalled(); // the failure is OBSERVABLE — that is the fix
      warn.mockRestore();
    });

    it('400s when the state is MISSING entirely', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const req = { query: { code: 'abc' }, cookies: {} };
      const res = buildRes();
      await ctrl.spotifyCallback(req, res);

      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });

    it('encrypts tokens and redirects to the app on success', async () => {
      const tokens  = { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600000 };
      const profile = { spotifyId: 'sp123', displayName: 'Test User' };

      spotify.exchangeCode.mockResolvedValue(tokens);
      spotify.getProfile.mockResolvedValue(profile);

      const user = buildUser();
      User.findById.mockResolvedValue(user);
      const req  = { query: { code: 'auth-code', state: validState() }, cookies: {} };
      const res  = buildRes();

      await ctrl.spotifyCallback(req, res);

      expect(spotify.exchangeCode).toHaveBeenCalledWith('auth-code');
      expect(spotify.getProfile).toHaveBeenCalledWith(tokens.accessToken);
      expect(user.setToken).toHaveBeenCalledWith('spotifyToken', tokens);
      expect(user.save).toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    });

    it('deep-links back into the native app on success when the state carried returnTo=app', async () => {
      spotify.exchangeCode.mockResolvedValue({ accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600000 });
      spotify.getProfile.mockResolvedValue({ spotifyId: 'sp', displayName: 'T' });
      User.findById.mockResolvedValue(buildUser());

      const res = buildRes();
      await ctrl.spotifyCallback({ query: { code: 'auth-code', state: appState() }, cookies: {} }, res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    });

    it('deep-links an error back into the native app when returnTo=app', async () => {
      const res = buildRes();
      await ctrl.spotifyCallback({ query: { error: 'access_denied', state: appState() }, cookies: {} }, res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_access_denied');
    });

    it('redirects with error=spotify_failed on service failure (never raw JSON)', async () => {
      spotify.exchangeCode.mockRejectedValue(new Error('Spotify API down'));

      const user = buildUser();
      User.findById.mockResolvedValue(user);
      const req = { query: { code: 'code', state: validState() }, cookies: {} };
      const res = buildRes();
      await ctrl.spotifyCallback(req, res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_failed');
      expect(res.json).not.toHaveBeenCalled();
    });
  });

  describe('spotifyDisconnect', () => {
    it('nulls the spotifyToken and saves', async () => {
      // BE-570: the purge takes one account's id only (an ObjectId's 24 hex).
      const user = buildUser({ _id: '64b0000000000000000a0123', spotifyToken: { blob: 'encrypted' } });
      const req  = { user };
      const res  = buildRes();

      await ctrl.spotifyDisconnect(req, res, jest.fn());

      expect(user.spotifyToken).toBeNull();
      expect(user.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ message: 'Spotify disconnected' });
    });
  });

  describe('spotifyStatus', () => {
    it('returns connected=true when blob is present', () => {
      const req = { user: buildUser({ spotifyToken: { blob: 'encrypted-blob' } }) };
      const res = buildRes();
      ctrl.spotifyStatus(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ connected: true }));
    });

    it('returns connected=false when spotifyToken is null', () => {
      const req = { user: buildUser({ spotifyToken: null }) };
      const res = buildRes();
      ctrl.spotifyStatus(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ connected: false }));
    });

    it('reports canSave when the granted scopes include user-library-modify (audit #5)', () => {
      const req = { user: buildUser({
        spotifyToken: { blob: 'x' },
        spotifyScopes: 'user-read-private user-library-modify',
      }) };
      const res = buildRes();
      ctrl.spotifyStatus(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        connected: true, hasLibraryWrite: true, canSave: true,
      }));
    });

    it('reports canSave=false when the token predates the write scopes', () => {
      const req = { user: buildUser({ spotifyToken: { blob: 'x' }, spotifyScopes: 'user-read-private user-top-read' }) };
      const res = buildRes();
      ctrl.spotifyStatus(req, res);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ canSave: false, hasLibraryWrite: false }));
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// YOUTUBE
// ═══════════════════════════════════════════════════════════════════════════════
describe('YouTube OAuth flow', () => {
  beforeEach(() => { jest.clearAllMocks(); youtube.isConfigured.mockReturnValue(true); });

  it('youtubeConnect redirects with a signed state and sets no cookie', () => {
    youtube.getAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth?...');

    const res = buildRes();
    ctrl.youtubeConnect({ user: buildUser() }, res);

    expect(youtube.getAuthUrl).toHaveBeenCalledWith(expect.any(String), expect.any(String));
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('youtubeConnect redirects with error=youtube_unconfigured when creds are missing', () => {
    youtube.isConfigured.mockReturnValue(false);

    const res = buildRes();
    ctrl.youtubeConnect({ user: buildUser() }, res);

    expect(youtube.getAuthUrl).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=youtube_unconfigured');
  });

  // BE-001 — INVERTED: an unreadable state is refused rather than redirected.
  it('youtubeCallback 400s on a tampered state and never exchanges the code', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const req = { query: { code: 'c', state: 'bad' }, cookies: {} };
    const res = buildRes();
    await ctrl.youtubeCallback(req, res);
    expect(youtube.exchangeCode).not.toHaveBeenCalled();
    expect(res.redirect).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    warn.mockRestore();
  });

  it('youtubeCallback encrypts tokens and redirects on success', async () => {
    const tokens  = { accessToken: 'ytat', refreshToken: 'ytrt', expiresAt: Date.now() + 3600000 };
    const channel = { channelId: 'UCxyz', displayName: 'My Channel' };

    youtube.exchangeCode.mockResolvedValue(tokens);
    youtube.getChannel.mockResolvedValue(channel);

    const user = buildUser();
    User.findById.mockResolvedValue(user);
    const req  = { query: { code: 'yt-code', state: signOauthState('user-123', 'youtube') }, cookies: {} };

    await ctrl.youtubeCallback(req, buildRes());

    expect(user.setToken).toHaveBeenCalledWith('youtubeMusicToken', tokens);
    expect(user.save).toHaveBeenCalled();
  });

  it('youtubeConnect threads returnTo=app into the signed state (cv preserved) for a mobile connect', () => {
    youtube.getAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth');

    ctrl.youtubeConnect({ user: buildUser(), query: { returnTo: 'app' } }, buildRes());

    const decoded = verifyOauthState(youtube.getAuthUrl.mock.calls[0][0]);
    expect(decoded.returnTo).toBe('app');
    expect(decoded.cv).toBe('test-cv'); // PKCE verifier not clobbered by the returnTo merge
  });

  it('youtubeConnect leaves returnTo unset for a web connect (default), cv preserved', () => {
    youtube.getAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth');

    ctrl.youtubeConnect({ user: buildUser() }, buildRes());

    const decoded = verifyOauthState(youtube.getAuthUrl.mock.calls[0][0]);
    expect(decoded.returnTo).toBeUndefined();
    expect(decoded.cv).toBe('test-cv');
  });

  it('youtubeConnect deep-links youtube_unconfigured back into the app when returnTo=app', () => {
    youtube.isConfigured.mockReturnValue(false);

    const res = buildRes();
    ctrl.youtubeConnect({ user: buildUser(), query: { returnTo: 'app' } }, res);

    expect(youtube.getAuthUrl).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=youtube_unconfigured');
  });

  it('youtubeCallback deep-links back into the native app on success when the state carried returnTo=app', async () => {
    youtube.exchangeCode.mockResolvedValue({ accessToken: 'ytat', refreshToken: 'ytrt', expiresAt: Date.now() + 3600000 });
    youtube.getChannel.mockResolvedValue({ channelId: 'UCxyz', displayName: 'My Channel' });
    User.findById.mockResolvedValue(buildUser());

    const state = signOauthState('user-123', 'youtube', { returnTo: 'app', cv: 'test-cv' });
    const res   = buildRes();
    await ctrl.youtubeCallback({ query: { code: 'yt-code', state }, cookies: {} }, res);

    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=youtube');
  });

  it('youtubeCallback deep-links an error back into the native app when returnTo=app', async () => {
    const state = signOauthState('user-123', 'youtube', { returnTo: 'app', cv: 'test-cv' });
    const res   = buildRes();
    await ctrl.youtubeCallback({ query: { error: 'access_denied', state }, cookies: {} }, res);

    expect(youtube.exchangeCode).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=youtube_access_denied');
  });

  // BE-001 — INVERTED, and the original intent is PRESERVED rather than discarded. This existed
  // to stop a tampered state being handed a deep link into the native app ("fails closed to the
  // website"). The website is gone, and the replacement is stricter than what this asked for: a
  // tampered state now gets NO destination at all — not the app, not a web URL — plus a 400 and
  // a logged line. The old assertion `url).not.toMatch(/^kokonada:\/\//)` is still satisfied, by
  // there being no redirect to inspect.
  it('youtubeCallback gives a tampered state NO destination at all — 400, not a redirect', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const res = buildRes();
    await ctrl.youtubeCallback({ query: { code: 'c', state: 'bad' }, cookies: {} }, res);

    expect(res.redirect).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'oauth_state_unreadable' });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('youtubeCallback still runs the full token exchange + save on the mobile success path', async () => {
    youtube.exchangeCode.mockResolvedValue({ accessToken: 'ytat', refreshToken: 'ytrt', expiresAt: Date.now() + 3600000 });
    youtube.getChannel.mockResolvedValue({ channelId: 'UCxyz', displayName: 'My Channel' });
    const user = buildUser();
    User.findById.mockResolvedValue(user);

    const state = signOauthState('user-123', 'youtube', { returnTo: 'app', cv: 'test-cv' });
    await ctrl.youtubeCallback({ query: { code: 'yt-code', state }, cookies: {} }, buildRes());

    expect(youtube.exchangeCode).toHaveBeenCalledWith('yt-code', 'test-cv'); // PKCE verifier from the signed state
    expect(youtube.getChannel).toHaveBeenCalledWith('ytat');
    expect(user.setToken).toHaveBeenCalledWith('youtubeMusicToken', expect.objectContaining({ accessToken: 'ytat' }));
    expect(user.save).toHaveBeenCalled();
  });

  // HX-3 T3 — REVERSED under the owner's signature (DEC-123 item 2): "a YouTube disconnect no longer
  // clears a stored YouTube link. It keeps it and answers 409 youtube_link_present. Its success message
  // becomes 'YouTube disconnected', not 'YouTube Music disconnected'." Dropping a stored grant without
  // revoking it at Google is the defect BE-022 names, so a present link is kept for the DEC-122
  // contingency rather than cleared. Still re-loads the full user: auth() strips the token blobs.
  it('REVERSED: youtubeDisconnect re-loads the full user and KEEPS a stored link — 409 youtube_link_present, no save', async () => {
    const user = buildUser({ youtubeMusicToken: { blob: 'enc' } });
    User.findById.mockResolvedValue(user);
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = buildRes();
    await ctrl.youtubeDisconnect({ user: { _id: user._id } }, res, jest.fn());
    expect(User.findById).toHaveBeenCalledWith(user._id);
    expect(user.youtubeMusicToken).toEqual({ blob: 'enc' });
    expect(user.save).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: 'youtube_link_present' });
    err.mockRestore();
  });

  it("REVERSED: youtubeDisconnect's success message is 'YouTube disconnected', not 'YouTube Music disconnected'", async () => {
    const user = buildUser();
    User.findById.mockResolvedValue(user);
    const res = buildRes();
    await ctrl.youtubeDisconnect({ user: { _id: user._id } }, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith({ message: 'YouTube disconnected' });
    expect(user.save).not.toHaveBeenCalled();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GARMIN (OAuth 1.0a)
// ═══════════════════════════════════════════════════════════════════════════════
describe('Garmin OAuth 2.0 + PKCE flow', () => {
  beforeEach(() => { jest.clearAllMocks(); garmin.isConfigured.mockReturnValue(true); });

  it('garminConnect redirects with a signed PKCE state and sets no cookie', () => {
    garmin.getAuthUrl.mockReturnValue('https://connect.garmin.com/oauth2Confirm?...');
    const res = buildRes();
    ctrl.garminConnect({ user: buildUser() }, res);

    expect(garmin.generatePKCE).toHaveBeenCalled();
    expect(garmin.getAuthUrl).toHaveBeenCalledWith(expect.any(String), 'test-cc'); // (state, codeChallenge)
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('connect.garmin.com'));
  });

  it('garminConnect redirects with error=garmin_unconfigured when creds are missing', () => {
    garmin.isConfigured.mockReturnValue(false);
    const res = buildRes();
    ctrl.garminConnect({ user: buildUser() }, res);

    expect(garmin.getAuthUrl).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=garmin_unconfigured');
  });

  // BE-003 — Garmin now routes through the same helpers as Spotify and YouTube, so an
  // unreadable state gets the logged 400 rather than a redirect. Before this it was the ONLY
  // provider whose every outcome went to the web, including this one.
  it('garminCallback 400s on a tampered state and never exchanges the code', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const res = buildRes();
    await ctrl.garminCallback({ query: { code: 'c', state: 'bad' }, cookies: {} }, res);

    expect(garmin.exchangeCode).not.toHaveBeenCalled();
    expect(res.redirect).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    warn.mockRestore();
  });

  it('garminCallback exchanges the code, stores OAuth2 tokens + garminUserId, and redirects', async () => {
    const tokens = { accessToken: 'gat', refreshToken: 'grt', expiresAt: Date.now() + 3600000 };
    garmin.exchangeCode.mockResolvedValue(tokens);
    garmin.getUserId.mockResolvedValue({ garminUserId: 'garmin-99' });

    const user = buildUser();
    User.findById.mockResolvedValue(user);
    const req = { query: { code: 'auth-code', state: signOauthState('user-123', 'garmin', { cv: 'verifier' }) }, cookies: {} };

    await ctrl.garminCallback(req, buildRes());

    expect(garmin.exchangeCode).toHaveBeenCalledWith('auth-code', 'verifier');
    expect(garmin.getUserId).toHaveBeenCalledWith('gat');
    expect(user.garminUserId).toBe('garmin-99'); // plaintext for webhook routing
    expect(user.setToken).toHaveBeenCalledWith('wearableToken',
      expect.objectContaining({ accessToken: 'gat', refreshToken: 'grt', garminUserId: 'garmin-99' }));
    expect(user.save).toHaveBeenCalled();
  });

  it('garminCallback redirects with error=garmin_failed on token-exchange failure', async () => {
    garmin.exchangeCode.mockRejectedValue(new Error('Garmin token endpoint down'));
    User.findById.mockResolvedValue(buildUser());
    const res = buildRes();
    await ctrl.garminCallback({ query: { code: 'c', state: signOauthState('user-123', 'garmin', { cv: 'v' }) }, cookies: {} }, res);

    expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=garmin_failed');
  });

  describe('garminDisconnect', () => {
    it('delegates to the per-provider erasure module (clears credentials AND purges the footprint) and never leaks an error', async () => {
      const { eraseWearableProvider } = require('../app/services/privacy/wearableErasure');
      eraseWearableProvider.mockClear();
      const user = buildUser({ wearableProvider: 'garmin', wearableToken: { blob: 'enc' } });
      const res = buildRes();
      const next = jest.fn();

      await ctrl.garminDisconnect({ user }, res, next);

      expect(eraseWearableProvider).toHaveBeenCalledWith(user, 'garmin');
      expect(res.json).toHaveBeenCalledWith({ message: 'Garmin disconnected' });
      expect(next).not.toHaveBeenCalled();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// WEARABLE ADAPTER (pure unit — no mocks needed)
// ═══════════════════════════════════════════════════════════════════════════════
describe('wearable adapter — normalize()', () => {
  const ts = '2024-01-15T10:30:00Z';

  describe('Garmin', () => {
    it('maps known activityType integer to canonical label', () => {
      const result = normalize('garmin', { heartRate: 75, activityType: 1, startTimeLocal: ts });
      // W4-004: the live reading shape gained one additive, optional field — the wearer's own UTC
      // offset, null for every client shipped today. Kept as an EXACT match so an unexpected field
      // still fails.
      expect(result).toEqual({ heartRate: 75, activity: 'running', recordedAt: new Date(ts), source: 'garmin', tzOffsetMinutes: null });
    });

    it('maps activityType 0 to resting', () => {
      const result = normalize('garmin', { heartRate: 58, activityType: 0, startTimeLocal: ts });
      expect(result.activity).toBe('resting');
    });

    it('maps unknown activityType to unknown', () => {
      const result = normalize('garmin', { heartRate: 90, activityType: 999, startTimeLocal: ts });
      expect(result.activity).toBe('unknown');
    });
  });

  describe('Apple HealthKit', () => {
    it('maps known workout type to canonical label', () => {
      const result = normalize('apple_health', {
        value: 130, workoutType: 'HKWorkoutActivityTypeRunning', startDate: ts,
      });
      expect(result).toEqual({ heartRate: 130, activity: 'running', recordedAt: new Date(ts), source: 'apple_health', tzOffsetMinutes: null });
    });

    it('maps null workoutType to unknown', () => {
      const result = normalize('apple_health', { value: 72, workoutType: null, startDate: ts });
      expect(result.activity).toBe('unknown');
    });
  });

  describe('Suunto', () => {
    it('maps known sport string to canonical label', () => {
      const result = normalize('suunto', { hr: 145, sport: 'CYCLING', timestamp: ts });
      expect(result).toEqual({ heartRate: 145, activity: 'cycling', recordedAt: new Date(ts), source: 'suunto', tzOffsetMinutes: null });
    });

    it('maps unknown sport to unknown', () => {
      const result = normalize('suunto', { hr: 100, sport: 'YOGA', timestamp: ts });
      expect(result.activity).toBe('unknown');
    });
  });

  it('throws on an unrecognised source string', () => {
    expect(() => normalize('fitbit', { heartRate: 80 })).toThrow('Unknown wearable source');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SUUNTO WEBHOOK SIGNATURE VERIFICATION
// Tested directly — extracted logic matches suunto.js verifyWebhookSignature
// (avoids loading BiometricLog/mongoose via requireActual)
// ═══════════════════════════════════════════════════════════════════════════════
describe('Suunto webhook signature verification', () => {
  const crypto = require('crypto');

  // Mirror of the real verifyWebhookSignature function (pure crypto, no DB)
  function realVerify(rawBody, signatureHeader) {
    const secret = process.env.SUUNTO_WEBHOOK_SECRET;
    if (!secret) return process.env.NODE_ENV !== 'production'; // fail-closed in prod
    let expected, provided;
    try {
      expected = Buffer.from(
        crypto.createHmac('sha256', secret).update(rawBody).digest('hex'), 'hex'
      );
      provided = Buffer.from(signatureHeader || '', 'hex');
    } catch {
      return false;
    }
    if (provided.length !== expected.length) return false;
    return crypto.timingSafeEqual(provided, expected);
  }

  it('accepts a valid HMAC-SHA256 signature', () => {
    const body   = JSON.stringify({ hr: 120, sport: 'RUNNING', timestamp: '2024-01-15T10:30:00Z' });
    const secret = process.env.SUUNTO_WEBHOOK_SECRET;
    const sig    = crypto.createHmac('sha256', secret).update(body).digest('hex');

    expect(realVerify(body, sig)).toBe(true);
  });

  it('rejects an incorrect signature', () => {
    const body = JSON.stringify({ hr: 120 });
    expect(realVerify(body, 'deadbeef'.repeat(8))).toBe(false);
  });

  it('rejects when signature header is empty string (length mismatch throws)', () => {
    const body = JSON.stringify({ hr: 100 });
    let result;
    try {
      result = realVerify(body, '');
    } catch {
      result = false;
    }
    expect(result).toBe(false);
  });

  it('skips verification (dev convenience) when SUUNTO_WEBHOOK_SECRET is not set in non-prod', () => {
    const saved = process.env.SUUNTO_WEBHOOK_SECRET;
    delete process.env.SUUNTO_WEBHOOK_SECRET;
    expect(realVerify('any body', 'any sig')).toBe(true);
    process.env.SUUNTO_WEBHOOK_SECRET = saved;
  });

  it('fails closed (returns false) when secret is unset in production', () => {
    const savedSecret = process.env.SUUNTO_WEBHOOK_SECRET;
    const savedEnv    = process.env.NODE_ENV;
    delete process.env.SUUNTO_WEBHOOK_SECRET;
    process.env.NODE_ENV = 'production';
    expect(realVerify('any body', 'any sig')).toBe(false);
    process.env.SUUNTO_WEBHOOK_SECRET = savedSecret;
    process.env.NODE_ENV = savedEnv;
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// WEARABLE STATUS endpoint
// ═══════════════════════════════════════════════════════════════════════════════
describe('wearableStatus', () => {
  it('returns connected=true and provider when wearableToken blob is set', () => {
    const req = { user: buildUser({ wearableProvider: 'garmin', wearableToken: { blob: 'enc' } }) };
    const res = buildRes();
    ctrl.wearableStatus(req, res);
    expect(res.json).toHaveBeenCalledWith({ provider: 'garmin', connected: true });
  });

  it('returns connected=true for apple_health (no token blob needed)', () => {
    const req = { user: buildUser({ wearableProvider: 'apple_health', wearableToken: null }) };
    const res = buildRes();
    ctrl.wearableStatus(req, res);
    expect(res.json).toHaveBeenCalledWith({ provider: 'apple_health', connected: true });
  });

  it('returns connected=false and provider=null when nothing connected', () => {
    const req = { user: buildUser() };
    const res = buildRes();
    ctrl.wearableStatus(req, res);
    expect(res.json).toHaveBeenCalledWith({ provider: null, connected: false });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GARMIN HEALTH API WEBHOOK (server-to-server push)
// ═══════════════════════════════════════════════════════════════════════════════
describe('garminWebhook', () => {
  const secret = 'garmin_webhook_secret';
  beforeEach(() => jest.clearAllMocks());

  it('rejects a wrong/missing secret with 401 and never ingests', async () => {
    const res = buildRes();
    await ctrl.garminWebhook({ query: { secret: 'nope' }, body: {} }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(garminIngest.ingestSummaries).not.toHaveBeenCalled();
  });

  it('groups summaries per Garmin user and ingests for a known user', async () => {
    resolveGarminUser.mockResolvedValue({ _id: 'user-1' }); // garminUserId is encrypted → resolved via blind index
    garminIngest.ingestSummaries.mockResolvedValue({ accepted: 2, inserted: 1, profileMetrics: {} });

    const body = {
      sleeps:  [{ userId: 'g1', startTimeInSeconds: 1, deepSleepDurationInSeconds: 3600 }],
      dailies: [{ userId: 'g1', startTimeInSeconds: 1, restingHeartRateInBeatsPerMinute: 52 }],
    };
    const res = buildRes();
    await ctrl.garminWebhook({ query: { secret }, body }, res, jest.fn());

    expect(resolveGarminUser).toHaveBeenCalledWith('g1'); // resolves the encrypted id via its blind index
    const [uid, items] = garminIngest.ingestSummaries.mock.calls[0];
    expect(uid).toBe('user-1');
    expect(items).toHaveLength(2); // sleeps + dailies grouped for g1
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ received: true, users: 1 });
  });

  it('skips summaries whose Garmin userId maps to no user', async () => {
    resolveGarminUser.mockResolvedValue(null);
    const res = buildRes();
    await ctrl.garminWebhook({ query: { secret }, body: { sleeps: [{ userId: 'ghost', startTimeInSeconds: 1 }] } }, res, jest.fn());
    expect(garminIngest.ingestSummaries).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ received: true, users: 0 });
  });

  // ── audit T2.1 — fail-closed + header secret + constant-time + injection guard ──

  it('fails closed with 503 whenever the secret is UNSET — regardless of NODE_ENV (no fail-open) [F1]', async () => {
    const prevSecret = process.env.GARMIN_WEBHOOK_SECRET;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.GARMIN_WEBHOOK_SECRET;
    try {
      for (const env of [undefined, 'production', 'test']) {
        if (env === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = env;
        const res = buildRes();
        await ctrl.garminWebhook({ headers: {}, query: {}, body: { dailies: [{ userId: 'g1', startTimeInSeconds: 1 }] } }, res, jest.fn());
        expect(res.status).toHaveBeenCalledWith(503);
        expect(res.json).toHaveBeenCalledWith({ error: 'garmin webhook not configured' });
      }
      expect(garminIngest.ingestSummaries).not.toHaveBeenCalled();
    } finally {
      process.env.GARMIN_WEBHOOK_SECRET = prevSecret;
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('accepts the LIVE query-string ?secret= (permanent Garmin transport) and ingests — no deprecation log spam [F2/C1]', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      resolveGarminUser.mockResolvedValue({ _id: 'user-1' }); // garminUserId encrypted → resolved via blind index
      garminIngest.ingestSummaries.mockResolvedValue({ accepted: 1, inserted: 1, profileMetrics: {} });
      const res = buildRes();
      await ctrl.garminWebhook({
        headers: {},
        query: { secret },
        body: { dailies: [{ userId: 'g1', startTimeInSeconds: 1, restingHeartRateInBeatsPerMinute: 52 }] },
      }, res, jest.fn());
      expect(garminIngest.ingestSummaries).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ received: true, users: 1 });
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('falls through to the query ?secret= when a proxy injects an EMPTY header — never blocks live Garmin traffic [F3]', async () => {
    resolveGarminUser.mockResolvedValue({ _id: 'user-1' }); // garminUserId encrypted → resolved via blind index
    garminIngest.ingestSummaries.mockResolvedValue({ accepted: 1, inserted: 1, profileMetrics: {} });
    const res = buildRes();
    await ctrl.garminWebhook({
      headers: { 'x-garmin-webhook-secret': '' },
      query: { secret },
      body: { dailies: [{ userId: 'g1', startTimeInSeconds: 1 }] },
    }, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith({ received: true, users: 1 });
  });

  it('accepts the secret via the x-garmin-webhook-secret HEADER and ingests', async () => {
    resolveGarminUser.mockResolvedValue({ _id: 'user-1' }); // garminUserId encrypted → resolved via blind index
    garminIngest.ingestSummaries.mockResolvedValue({ accepted: 1, inserted: 1, profileMetrics: {} });
    const res = buildRes();
    await ctrl.garminWebhook({
      headers: { 'x-garmin-webhook-secret': secret },
      query: {},
      body: { dailies: [{ userId: 'g1', startTimeInSeconds: 1, restingHeartRateInBeatsPerMinute: 52 }] },
    }, res, jest.fn());
    expect(resolveGarminUser).toHaveBeenCalledWith('g1'); // resolves the encrypted id via its blind index
    expect(res.json).toHaveBeenCalledWith({ received: true, users: 1 });
  });

  it('rejects a wrong header secret with 401 via a CONSTANT-TIME compare (timingSafeEqualStr)', async () => {
    const spy = jest.spyOn(timingSafe, 'timingSafeEqualStr');
    try {
      const res = buildRes();
      // A different-length wrong secret must NOT throw — proves the digest-based compare.
      await ctrl.garminWebhook({ headers: { 'x-garmin-webhook-secret': 'x' }, query: {}, body: {} }, res, jest.fn());
      expect(spy).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(401);
      expect(garminIngest.ingestSummaries).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('rejects a non-string userId (NoSQL operator injection) and never queries the DB', async () => {
    const res = buildRes();
    await ctrl.garminWebhook({
      headers: { 'x-garmin-webhook-secret': secret },
      query: {},
      body: { sleeps: [{ userId: { $gt: '' }, startTimeInSeconds: 1 }] },
    }, res, jest.fn());
    expect(resolveGarminUser).not.toHaveBeenCalled(); // the injection guard rejects it before the blind-index lookup
    expect(garminIngest.ingestSummaries).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ received: true, users: 0 });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// HEALTH-STORE BATCH INGEST (HealthKit / Health Connect medical-profile backfill)
// ═══════════════════════════════════════════════════════════════════════════════
describe('healthBatchIngest', () => {
  beforeEach(() => jest.clearAllMocks());

  const v2Batch = {
    schemaVersion: 2,
    batchId: '550e8400-e29b-41d4-a716-446655440000',
    platform: 'healthkit',
    samples: [{
      sampleId: '6ba7b810-9dad-41d1-80b4-00c04fd430c8',
      operation: 'upsert',
      type: 'heart_rate',
      value: 72,
      unit: 'bpm',
      startDate: '2026-10-06T06:30:00.000Z',
      endDate: '2026-10-06T06:30:00.000Z',
    }],
  };

  it('ingests the batch via the health-store service and returns its result', async () => {
    healthStore.ingestBatch.mockResolvedValue({ accepted: 3, profileMetrics: { restingHeartRate: 55 } });
    const user = buildUser({ wearableProvider: 'apple_health' });
    const samples = [{ type: 'heart_rate', value: 72, startDate: '2026-01-15T03:30:00Z' }];
    const req = { user, body: { platform: 'healthkit', samples } };
    const res = buildRes();

    await ctrl.healthBatchIngest(req, res, jest.fn());

    expect(healthStore.ingestBatch).toHaveBeenCalledWith(user._id, 'healthkit', samples);
    expect(res.json).toHaveBeenCalledWith({ accepted: 3, profileMetrics: { restingHeartRate: 55 } });
  });

  it('marks wearableProvider on first push (health_connect → health_connect)', async () => {
    healthStore.ingestBatch.mockResolvedValue({ accepted: 1 });
    const user = buildUser({ wearableProvider: null });

    await ctrl.healthBatchIngest({ user, body: { platform: 'health_connect', samples: [] } }, buildRes(), jest.fn());

    expect(User.findByIdAndUpdate).toHaveBeenCalledWith(user._id, { wearableProvider: 'health_connect' });
  });

  it('routes a valid v2 HealthKit batch through the authoritative store', async () => {
    ingestV2Batch.mockResolvedValue({ accepted: 1, created: 1, replayed: 0, deleted: 0, projected: 1 });
    const user = buildUser({ wearableProvider: 'apple_health' });
    const res = buildRes();

    await ctrl.healthBatchIngest({ user, body: v2Batch }, res, jest.fn());

    expect(ingestV2Batch).toHaveBeenCalledWith(
      user._id,
      'healthkit',
      v2Batch.samples,
      { connectionVersion: 0 },
    );
    expect(healthStore.ingestBatch).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({
      accepted: 1,
      created: 1,
      replayed: 0,
      deleted: 0,
      projected: 1,
      schemaVersion: 2,
      batchId: v2Batch.batchId,
    });
  });

  it('activates Apple before the first v2 reconciliation pass', async () => {
    const user = buildUser({ wearableProvider: null });
    ingestV2Batch.mockImplementation(async () => {
      expect(User.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: user._id, wearableProvider: null },
        {
          $set: { wearableProvider: 'apple_health' },
          $inc: { wearableConnectionVersion: 1 },
        },
        { returnDocument: 'after' },
      );
      return { accepted: 1, created: 1, replayed: 0, deleted: 0, projected: 1 };
    });

    await ctrl.healthBatchIngest({ user, body: v2Batch }, buildRes(), jest.fn());

    expect(User.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(user.wearableProvider).toBe('apple_health');
    expect(user.wearableConnectionVersion).toBe(1);
  });

  it('rejects an unsupported schema version before persistence', async () => {
    const res = buildRes();

    await ctrl.healthBatchIngest(
      { user: buildUser(), body: { ...v2Batch, schemaVersion: 3 } },
      res,
      jest.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'unsupported_health_schema_version' });
    expect(healthStore.ingestBatch).not.toHaveBeenCalled();
  });

  it('accepts a mixed v2 delete batch through the authoritative store', async () => {
    const res = buildRes();
    const deleted = {
      sampleId: '6ba7b811-9dad-41d1-80b4-00c04fd430c8',
      operation: 'delete',
    };

    ingestV2Batch.mockResolvedValue({ accepted: 2, created: 1, replayed: 0, deleted: 1, projected: 1 });
    await ctrl.healthBatchIngest(
      { user: buildUser(), body: { ...v2Batch, samples: [...v2Batch.samples, deleted] } },
      res,
      jest.fn(),
    );

    expect(ingestV2Batch).toHaveBeenCalledWith(
      expect.anything(),
      'healthkit',
      [...v2Batch.samples, deleted],
      { connectionVersion: 1 },
    );
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ deleted: 1, schemaVersion: 2 }));
    expect(healthStore.ingestBatch).not.toHaveBeenCalled();
  });

  it.each([
    ['health_sample_identity_conflict', 409],
    ['health_projection_pending', 503],
  ])('returns fixed v2 error %s with status %i', async (code, statusCode) => {
    ingestV2Batch.mockRejectedValue(Object.assign(new Error(code), { code, statusCode }));
    const res = buildRes();

    await ctrl.healthBatchIngest({ user: buildUser(), body: v2Batch }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(statusCode);
    expect(res.json).toHaveBeenCalledWith({ error: code });
  });

  it('keeps unversioned Health Connect on the legacy store only', async () => {
    healthStore.ingestBatch.mockResolvedValue({ accepted: 1, inserted: 1, profileMetrics: {} });
    const user = buildUser({ wearableProvider: 'health_connect' });
    const samples = [{ type: 'heart_rate', value: 64, startDate: '2026-10-06T06:30:00.000Z' }];
    const res = buildRes();

    await ctrl.healthBatchIngest({ user, body: { platform: 'health_connect', samples } }, res, jest.fn());

    expect(healthStore.ingestBatch).toHaveBeenCalledWith(user._id, 'health_connect', samples);
    expect(ingestV2Batch).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ accepted: 1, inserted: 1, profileMetrics: {} });
  });

  it('does not re-set wearableProvider when already on the same provider', async () => {
    healthStore.ingestBatch.mockResolvedValue({ accepted: 1 });
    const user = buildUser({ wearableProvider: 'apple_health' });

    await ctrl.healthBatchIngest({ user, body: { platform: 'healthkit', samples: [] } }, buildRes(), jest.fn());

    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('returns 400 for an unrecognised platform and never calls the service', async () => {
    const res = buildRes();
    await ctrl.healthBatchIngest({ user: buildUser(), body: { platform: 'fitbit', samples: [] } }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'platform must be "healthkit" or "health_connect"',
    });
    expect(healthStore.ingestBatch).not.toHaveBeenCalled();
  });

  it('forwards service errors to next (no raw 500 body)', async () => {
    const err = new Error('db down');
    healthStore.ingestBatch.mockRejectedValue(err);
    const next = jest.fn();

    await ctrl.healthBatchIngest({ user: buildUser(), body: { platform: 'healthkit', samples: [] } }, buildRes(), next);

    expect(next).toHaveBeenCalledWith(err);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// AUDIO-FEATURE HYDRATION
// ═══════════════════════════════════════════════════════════════════════════════
describe('hydrateLibrary', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hydrates the user library and returns the provider summary', async () => {
    const library = [{ id: 'y1', provider: 'youtube_music' }, { id: 'y2', provider: 'youtube_music' }];
    MusicProfile.findOne.mockReturnValue({ lean: () => Promise.resolve({ library }) });
    featureService.hydrate.mockResolvedValue({ requested: 2, api: 0, llm: 2, failed: 0 });

    const res = buildRes();
    await ctrl.hydrateLibrary({ user: { _id: 'u1' } }, res, jest.fn());

    expect(featureService.hydrate).toHaveBeenCalledWith(library);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ summary: expect.objectContaining({ llm: 2 }) }));
  });

  it('returns an empty-library note without calling hydrate when the profile has no tracks', async () => {
    MusicProfile.findOne.mockReturnValue({ lean: () => Promise.resolve({ library: [] }) });

    const res = buildRes();
    await ctrl.hydrateLibrary({ user: { _id: 'u1' } }, res, jest.fn());

    expect(featureService.hydrate).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ note: 'empty library' }));
  });
});
