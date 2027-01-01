'use strict';

process.env.ENCRYPTION_KEY        = 'a'.repeat(64);
process.env.JWT_SECRET             = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV               = 'test';
process.env.SPOTIFY_CLIENT_ID      = 'spotify_client_id';
process.env.SPOTIFY_CLIENT_SECRET  = 'spotify_client_secret';
process.env.SPOTIFY_REDIRECT_URI   = 'http://localhost:5000/api/integrations/spotify/callback';
process.env.YOUTUBE_CLIENT_ID      = 'yt_client_id';
process.env.YOUTUBE_CLIENT_SECRET  = 'yt_client_secret';
process.env.YOUTUBE_REDIRECT_URI   = 'http://localhost:5000/api/integrations/youtube/callback';
process.env.MOBILE_DEEP_LINK       = 'kokonada://';

// ── DT-B3 fixture (HX-3, DEC-122): the YouTube connect/callback path is DORMANT ───
// Production seals it (config/youtubeSeal.js: YOUTUBE_CONNECT_ENABLED = false), and that sealed
// behaviour is pinned with the REAL module in youtubeSeal.integration.test.js. The youtubeCallback
// tests in this file cover the dormant code behind the seal, so they run against a fixture that opens
// ONLY the connect seal; egress stays false, and the disconnect tests do not depend on it. This
// fixture, the tests that need it and the dormant path are deleted at D (P3, ARCH-012).
jest.mock('../app/config/youtubeSeal', () => ({ YOUTUBE_CONNECT_ENABLED: true, YOUTUBE_EGRESS_ENABLED: false }));

// ── Mock all external dependencies ────────────────────────────────────────────
jest.mock('../app/services/spotify', () => ({
  getAuthUrl:             jest.fn(),
  exchangeCode:           jest.fn(),
  getProfile:             jest.fn(),
  getValidToken:          jest.fn(),
  getTopTrackFeatures:    jest.fn(),
  paginateLikedSongs:     jest.fn(),
  paginatePlaylistTracks: jest.fn(),
  getRecommendations:     jest.fn(),
}));
jest.mock('../app/services/youtube', () => ({
  getAuthUrl:            jest.fn(),
  exchangeCode:          jest.fn(),
  getChannel:            jest.fn(),
  getValidToken:         jest.fn(),
  getLikedVideos:        jest.fn(),
  paginateLikedVideos:   jest.fn(),
  paginatePlaylistItems: jest.fn(),
  searchRecommendations: jest.fn(),
}));
jest.mock('../app/services/wearable/garmin',      () => ({ isConfigured: jest.fn().mockReturnValue(true), generatePKCE: jest.fn().mockReturnValue({ codeVerifier: 'cv', codeChallenge: 'cc' }), getAuthUrl: jest.fn(), exchangeCode: jest.fn(), getUserId: jest.fn(), requestRestingHrBackfill: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../app/services/wearable/appleHealth', () => ({ ingestBatch: jest.fn() }));
jest.mock('../app/services/wearable/healthStore', () => ({ ingestBatch: jest.fn() }));
jest.mock('../app/services/wearable/suunto',      () => ({ verifyWebhookSignature: jest.fn(), handleWebhook: jest.fn() }));
jest.mock('../app/services/wearable/metricStore',   () => ({ persistMetrics: jest.fn() }));
jest.mock('../app/models/BiometricLog',  () => ({}));
jest.mock('../app/models/MusicProfile',  () => ({ deleteOne: jest.fn().mockResolvedValue({}), findOneAndUpdate: jest.fn().mockResolvedValue({}) }));
jest.mock('../app/models/ServeEvent',    () => ({ deleteMany: jest.fn().mockResolvedValue({}) }));
// HX-2: the disconnect purge also strips PlaylistSession provider fields and the Spotify pool rows
// (proven on real Mongo in spotifyDisconnectErasure.integration.test.js); stubbed here like its siblings.
jest.mock('../app/models/PlaylistSession', () => ({ updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }) }));
jest.mock('../app/models/UnclassifiedTrack', () => ({ deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }) }));
// BE-560: the disconnect purge also erases the Spotify tracks listed in History (proven on real Mongo in
// moment.spotifyErasure.integration.test.js); stubbed here like its siblings.
jest.mock('../app/models/MomentTracks', () => ({ deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }) }));
// The namespace registry stays real (patternsFor): the Spotify disconnect deletes those keys strictly
// through it (HX-2 M6), against the small stateful Redis below.
jest.mock('../app/utils/userRedisPurge', () => ({
  ...jest.requireActual('../app/utils/userRedisPurge'),
  purgeUserKeys: jest.fn().mockResolvedValue(0),
}));
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  const fake = {
    __keys: keys,
    // The OAuth state's one use (BE-923): SET … NX.
    set: async (k, _v, ...opts) => { if (opts.includes('NX') && keys.has(k)) return null; keys.add(k); return 'OK'; },
    scan: async (_c, _m, pattern) => ['0', [...keys].filter((k) => k.startsWith(pattern.replace(/\*$/, '')))],
    del: async (...ks) => ks.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
    // The keys here hold no values; a disconnect first reads the user's set index (RA-1, #379), and no set plays.
    get: async () => null,
  };
  return { getRedis: () => fake, connectRedis: jest.fn(), createConnection: jest.fn(), __fake: fake };
});
jest.mock('../app/services/selection/candidatePool', () => ({ invalidateUserPools: jest.fn().mockResolvedValue(0) }));
jest.mock('../app/models/User', () => ({
  findByIdAndUpdate: jest.fn().mockResolvedValue(true),
  findById:          jest.fn(),
  updateOne:         jest.fn().mockResolvedValue({}),
}));
// Art.9 consent service — the Garmin callback now gates its 6-month backfill on a current grant.
// Default to granted so existing callback tests are unaffected; the gate test overrides it.
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus:       jest.fn().mockResolvedValue({ granted: true, currentVersion: 1, staleVersion: false }),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));

// ── The module under test ─────────────────────────────────────────────────────
jest.mock('../app/services/musicProfileService', () => ({
  buildProfile: jest.fn().mockResolvedValue({ topGenres: [] }),
}));

const spotify            = require('../app/services/spotify');
const youtube            = require('../app/services/youtube');
const garmin             = require('../app/services/wearable/garmin');
const { persistMetrics } = require('../app/services/wearable/metricStore');
const musicProfileService = require('../app/services/musicProfileService');
const User               = require('../app/models/User');
const MusicProfile       = require('../app/models/MusicProfile');
const ServeEvent         = require('../app/models/ServeEvent');
const MomentTracks       = require('../app/models/MomentTracks');
const { __fake: redisFake } = require('../app/config/redis');
const { signOauthState } = require('../app/utils/jwt');
const { getConsentStatus } = require('../app/services/privacy/consent');
const ctrl               = require('../app/controllers/integrationsController');

// ── Helpers ────────────────────────────────────────────────────────────────────
function buildUser(overrides = {}) {
  return {
    _id: 'user-123',
    spotifyToken:      null,
    youtubeMusicToken: null,
    wearableProvider:  null,
    wearableToken:     null,
    setToken: jest.fn(function (field, obj) { this[field] = { blob: 'encrypted' }; }),
    getToken: jest.fn(),
    save:     jest.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function buildRes() {
  return {
    cookie:      jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
    redirect:    jest.fn().mockReturnThis(),
    status:      jest.fn().mockReturnThis(),
    json:        jest.fn().mockReturnThis(),
  };
}

// flush setImmediate queue
const nextTick = () => new Promise(r => setImmediate(r));

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('spotifyDisconnect', () => {
  // BE-570: the purge takes one account's id only, so these users carry a real one (an ObjectId's 24 hex), and each
  // delete filter carries it as an ObjectId.
  const UID = '64b0000000000000000a0123';
  const OID = new (require('mongoose').Types.ObjectId)(UID);
  const spotifyUser = () => buildUser({ _id: UID, spotifyToken: { blob: 'x' }, musicProvider: 'spotify' });
  beforeEach(() => jest.clearAllMocks());

  it('clears the token and deletes the cached MusicProfile (Spotify data-handling)', async () => {
    const user = spotifyUser();
    const res = buildRes();
    await ctrl.spotifyDisconnect({ user }, res, jest.fn());

    expect(user.spotifyToken).toBeNull();
    expect(user.musicProvider).toBeNull();
    expect(MusicProfile.deleteOne).toHaveBeenCalledWith({ userId: OID });
    expect(res.json).toHaveBeenCalledWith({ message: 'Spotify disconnected' });
  });

  it('erases the personalized serve history and user Redis state (Spotify retention containment)', async () => {
    const user = spotifyUser();
    const res = buildRes();
    redisFake.__keys.add(`ledger:${UID}:served`);
    redisFake.__keys.add('ledger:someone-else:served');
    await ctrl.spotifyDisconnect({ user }, res, jest.fn());

    expect(ServeEvent.deleteMany).toHaveBeenCalledWith({ userId: OID });
    // HX-2: observed on the Redis state itself rather than on the best-effort purgeUserKeys spy —
    // the disconnect now deletes these keys strictly (a Redis failure is a failed erasure, M6).
    expect(redisFake.__keys.has(`ledger:${UID}:served`)).toBe(false);
    expect(redisFake.__keys.has('ledger:someone-else:served')).toBe(true);
  });

  it('erases only the Spotify tracks listed in History, and answers only after they are gone (BE-560)', async () => {
    const user = spotifyUser();
    const res = buildRes();
    const next = jest.fn();
    await ctrl.spotifyDisconnect({ user }, res, next);

    expect(MomentTracks.deleteMany).toHaveBeenCalledWith({ userId: OID, provider: 'spotify' });
    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ message: 'Spotify disconnected' });
  });

  it('a failed History erasure fails the disconnect instead of reporting success (BE-560)', async () => {
    MomentTracks.deleteMany.mockRejectedValueOnce(Object.assign(new Error('down'), { name: 'MongoNetworkError' }));
    const user = spotifyUser();
    const res = buildRes();
    const next = jest.fn();
    await ctrl.spotifyDisconnect({ user }, res, next);

    expect(res.json).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('momentTracks:MongoNetworkError') }));
  });
});

// HX-3 T3 (DEC-122) — the YouTube disconnect is a sealed no-op. REVERSED under the owner's signature
// (DEC-123 item 3): "a YouTube disconnect no longer rebuilds the profile from Spotify or empties the
// library. With no link it changes nothing and answers 200." The two tests below that used to pin the
// rebuild (`rebuilt: true … library: 2`) and the library wipe (`$set: { library: [] }`) now pin that
// neither happens. With connect sealed no account can hold a link, and a stored one is never dropped
// without a revoke at Google (BE-022), so a present link answers 409 and is kept. The same behaviour is
// proven on real MongoDB in youtubeDisconnect.integration.test.js.
describe('youtubeDisconnect — a sealed no-op (DEC-122; reversed under DEC-123)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    redisFake.__keys.clear();
  });

  const expectNothingWritten = (user) => {
    expect(user.save).not.toHaveBeenCalled();
    expect(user.setToken).not.toHaveBeenCalled();
    expect(musicProfileService.buildProfile).not.toHaveBeenCalled();
    expect(MusicProfile.findOneAndUpdate).not.toHaveBeenCalled();
    expect(MusicProfile.deleteOne).not.toHaveBeenCalled();
    expect(ServeEvent.deleteMany).not.toHaveBeenCalled();
    expect(redisFake.__keys.has('pool:user-123:calm')).toBe(true);
  };

  it('REVERSED: with a YouTube link and Spotify, it no longer clears the link or rebuilds from Spotify — 409, link kept', async () => {
    const user = buildUser({
      youtubeMusicToken: { blob: 'yt' },
      spotifyToken:      { blob: 'sp' },
      musicProvider:     'youtube',
      getToken: jest.fn((field) => (field === 'spotifyToken' ? { accessToken: 'sp-at' } : null)),
    });
    User.findById.mockResolvedValue(user); // loadUserWithTokens re-loads the full doc
    redisFake.__keys.add('pool:user-123:calm');
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = buildRes();

    await ctrl.youtubeDisconnect({ user: { _id: 'user-123' } }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: 'youtube_link_present' });
    expect(user.youtubeMusicToken).toEqual({ blob: 'yt' });
    expect(user.musicProvider).toBe('youtube');
    expectNothingWritten(user);
    expect(err.mock.calls).toEqual([['[youtube] disconnect refused: link present (sealed)']]);
    err.mockRestore();
  });

  it('REVERSED: with a YouTube link and no Spotify, it no longer empties the library — 409, link kept', async () => {
    const user = buildUser({ youtubeMusicToken: { blob: 'yt' }, getToken: jest.fn(() => null) });
    User.findById.mockResolvedValue(user);
    redisFake.__keys.add('pool:user-123:calm');
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = buildRes();

    await ctrl.youtubeDisconnect({ user: { _id: 'user-123' } }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: 'youtube_link_present' });
    expect(user.youtubeMusicToken).toEqual({ blob: 'yt' });
    expect(user.musicProvider).toBeUndefined();
    expectNothingWritten(user);
    expect(err).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });

  it('with no link and Spotify linked, it changes nothing and answers 200 YouTube disconnected', async () => {
    const user = buildUser({
      spotifyToken:  { blob: 'sp' },
      musicProvider: 'spotify',
      getToken: jest.fn((field) => (field === 'spotifyToken' ? { accessToken: 'sp-at' } : null)),
    });
    User.findById.mockResolvedValue(user);
    redisFake.__keys.add('pool:user-123:calm');
    const res = buildRes();

    await ctrl.youtubeDisconnect({ user: { _id: 'user-123' } }, res, jest.fn());

    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ message: 'YouTube disconnected' });
    expect(user.musicProvider).toBe('spotify');
    expect(user.spotifyToken).toEqual({ blob: 'sp' });
    expectNothingWritten(user);
  });

  it('with no link and nothing linked, it changes nothing (the library is not emptied) and answers 200', async () => {
    const user = buildUser({ getToken: jest.fn(() => null) });
    User.findById.mockResolvedValue(user);
    redisFake.__keys.add('pool:user-123:calm');
    const res = buildRes();

    await ctrl.youtubeDisconnect({ user: { _id: 'user-123' } }, res, jest.fn());

    expect(res.json).toHaveBeenCalledWith({ message: 'YouTube disconnected' });
    expectNothingWritten(user);
  });
});

describe('integrationsController — buildProfile wiring', () => {
  beforeEach(() => { jest.clearAllMocks(); redisFake.__keys.clear(); }); // every test is a new link, with a state not used yet

  // ── Spotify callback ─────────────────────────────────────────────────────────

  describe('spotifyCallback', () => {
    // Identity now travels in a signed `state` (no cookie / no req.user).
    const STATE = signOauthState('user-123', 'spotify');
    const TOKENS  = { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3_600_000 };
    const PROFILE = { spotifyId: 'sp123', displayName: 'Test User' };

    function spotifyReq(state = STATE) {
      return { query: { code: 'auth-code', state }, cookies: {} };
    }

    it('calls buildProfile with userId after successful token save', async () => {
      spotify.exchangeCode.mockResolvedValue(TOKENS);
      spotify.getProfile.mockResolvedValue(PROFILE);

      const user = buildUser();
      User.findById.mockResolvedValue(user);
      await ctrl.spotifyCallback(spotifyReq(), buildRes());
      await nextTick();

      // Third arg is the onProgress callback that streams build progress to the socket (#2).
      expect(musicProfileService.buildProfile).toHaveBeenCalledWith('user-123', expect.objectContaining({ _id: 'user-123' }), expect.any(Function));
    });

    it('redirects immediately without waiting for buildProfile', async () => {
      spotify.exchangeCode.mockResolvedValue(TOKENS);
      spotify.getProfile.mockResolvedValue(PROFILE);
      musicProfileService.buildProfile.mockImplementation(
        () => new Promise(r => setTimeout(r, 5_000)) // slow
      );

      User.findById.mockResolvedValue(buildUser());
      const res  = buildRes();
      await ctrl.spotifyCallback(spotifyReq(), res);

      // Redirect must have already been called (before setImmediate runs)
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    });

    it('still redirects even if buildProfile throws', async () => {
      spotify.exchangeCode.mockResolvedValue(TOKENS);
      spotify.getProfile.mockResolvedValue(PROFILE);
      musicProfileService.buildProfile.mockRejectedValue(new Error('Gemini timeout'));

      User.findById.mockResolvedValue(buildUser());
      const res  = buildRes();
      await ctrl.spotifyCallback(spotifyReq(), res);
      await nextTick();

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
    });

    // BE-001 — INVERTED. Both fixtures carry an UNREADABLE state (absent, then garbage), which no
    // longer gets a destination at all: 400 + a logged line rather than a redirect derived from
    // the request. The point of these two cases is `buildProfile` never running, and that is
    // unchanged and still asserted. Note the sibling test below — a state that IS readable but
    // signed for the wrong provider still deep-links, which is what keeps this distinction honest.
    it('400s and does not call buildProfile when Spotify errors with no usable state', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = buildRes();
      await ctrl.spotifyCallback({ query: { error: 'access_denied' }, cookies: {} }, res);
      await nextTick();

      expect(musicProfileService.buildProfile).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });

    it('400s on a tampered/invalid state and does not call buildProfile', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = buildRes();
      await ctrl.spotifyCallback(spotifyReq('not-a-valid-jwt'), res);
      await nextTick();

      expect(musicProfileService.buildProfile).not.toHaveBeenCalled();
      expect(spotify.exchangeCode).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });

    it('rejects a state signed for a different provider', async () => {
      const res = buildRes();
      await ctrl.spotifyCallback(spotifyReq(signOauthState('user-123', 'youtube')), res);
      await nextTick();

      expect(spotify.exchangeCode).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=spotify_state');
    });
  });

  // ── YouTube callback ─────────────────────────────────────────────────────────

  describe('youtubeCallback', () => {
    const STATE   = signOauthState('user-123', 'youtube');
    const TOKENS  = { accessToken: 'yt-at', refreshToken: 'yt-rt', expiresAt: Date.now() + 3_600_000 };
    const CHANNEL = { channelId: 'UCxyz', displayName: 'My Channel' };

    function youtubeReq(state = STATE) {
      return { query: { code: 'yt-auth-code', state }, cookies: {} };
    }

    it('calls buildProfile with userId after successful token save', async () => {
      youtube.exchangeCode.mockResolvedValue(TOKENS);
      youtube.getChannel.mockResolvedValue(CHANNEL);

      const user = buildUser();
      User.findById.mockResolvedValue(user);
      await ctrl.youtubeCallback(youtubeReq(), buildRes());
      await nextTick();

      expect(musicProfileService.buildProfile).toHaveBeenCalledWith('user-123', expect.objectContaining({ _id: 'user-123' }));
    });

    it('redirects immediately without waiting for buildProfile', async () => {
      youtube.exchangeCode.mockResolvedValue(TOKENS);
      youtube.getChannel.mockResolvedValue(CHANNEL);
      musicProfileService.buildProfile.mockImplementation(
        () => new Promise(r => setTimeout(r, 5_000))
      );

      User.findById.mockResolvedValue(buildUser());
      const res  = buildRes();
      await ctrl.youtubeCallback(youtubeReq(), res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=youtube');
    });

    it('still redirects even if buildProfile throws', async () => {
      youtube.exchangeCode.mockResolvedValue(TOKENS);
      youtube.getChannel.mockResolvedValue(CHANNEL);
      musicProfileService.buildProfile.mockRejectedValue(new Error('DB error'));

      User.findById.mockResolvedValue(buildUser());
      const res  = buildRes();
      await ctrl.youtubeCallback(youtubeReq(), res);
      await nextTick();

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=youtube');
    });

    // BE-001 — INVERTED, same reasoning as the Spotify pair above: an unreadable state gets a
    // 400 and a log line, never a request-derived redirect. `buildProfile` still must not run.
    it('400s and does not call buildProfile when YouTube errors with no usable state', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = buildRes();
      await ctrl.youtubeCallback({ query: { error: 'access_denied' }, cookies: {} }, res);
      await nextTick();

      expect(musicProfileService.buildProfile).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });

    it('400s on a tampered/invalid state and does not call buildProfile', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = buildRes();
      await ctrl.youtubeCallback(youtubeReq('not-a-valid-jwt'), res);
      await nextTick();

      expect(musicProfileService.buildProfile).not.toHaveBeenCalled();
      expect(youtube.exchangeCode).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });
  });

  // ── Garmin callback (OAuth 2.0 + PKCE) ─────────────────────────────────────────
  // Identity + PKCE verifier travel in the signed `state` (stateless; no cookie).
  describe('garminCallback', () => {
    const validState = () => signOauthState('user-123', 'garmin', { cv: 'verifier' });

    it('exchanges the code, stores OAuth2 tokens + garminUserId, and redirects', async () => {
      garmin.exchangeCode.mockResolvedValue({ accessToken: 'gat', refreshToken: 'grt', expiresAt: Date.now() + 3600000 });
      garmin.getUserId.mockResolvedValue({ garminUserId: 'garmin-99' });

      const user = buildUser();
      User.findById.mockResolvedValue(user);
      const res = buildRes();

      await ctrl.garminCallback({ query: { code: 'auth-code', state: validState() }, cookies: {} }, res);
      await nextTick(); // drain the fire-and-forget backfill setImmediate so it can't leak into the next test

      expect(garmin.exchangeCode).toHaveBeenCalledWith('auth-code', 'verifier');
      expect(garmin.getUserId).toHaveBeenCalledWith('gat');
      expect(user.garminUserId).toBe('garmin-99');
      expect(user.setToken).toHaveBeenCalledWith('wearableToken', expect.objectContaining({ accessToken: 'gat', garminUserId: 'garmin-99' }));
      // RA-2: the consented path asks Garmin for the resting heart rate, with the access token just exchanged.
      expect(garmin.requestRestingHrBackfill).toHaveBeenCalledWith('gat');
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?biometric=garmin');
    });

    it('skips the resting-heart-rate backfill when the user has no current Art.9 consent (still connects)', async () => {
      garmin.exchangeCode.mockResolvedValue({ accessToken: 'gat', refreshToken: 'grt', expiresAt: Date.now() + 3600000 });
      garmin.getUserId.mockResolvedValue({ garminUserId: 'garmin-99' });
      getConsentStatus.mockResolvedValueOnce({ granted: false, currentVersion: 1, staleVersion: false });
      User.findById.mockResolvedValue(buildUser());
      const res = buildRes();

      await ctrl.garminCallback({ query: { code: 'auth-code', state: validState() }, cookies: {} }, res);
      await nextTick(); // let any (wrongly) scheduled setImmediate backfill run

      expect(garmin.requestRestingHrBackfill).not.toHaveBeenCalled(); // never asks Garmin to push history
      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?biometric=garmin'); // connection still succeeds
    });

    // BE-003 — an unreadable state now gets a logged 400, not a redirect. Same treatment the
    // other two providers already had; Garmin was the outlier.
    it('400s on a tampered/missing state and never exchanges the code', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = buildRes();
      await ctrl.garminCallback({ query: { code: 'c', state: 'bad' }, cookies: {} }, res);

      expect(garmin.exchangeCode).not.toHaveBeenCalled();
      expect(res.redirect).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      warn.mockRestore();
    });

    it('redirects with error=garmin_failed on token-exchange failure', async () => {
      garmin.exchangeCode.mockRejectedValue(new Error('token endpoint down'));
      User.findById.mockResolvedValue(buildUser());
      const res = buildRes();
      await ctrl.garminCallback({ query: { code: 'c', state: validState() }, cookies: {} }, res);

      expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?error=garmin_failed');
    });
  });
});
