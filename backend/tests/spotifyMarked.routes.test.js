'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R4: the routes that reach Spotify's Web API for the app
// (GET /spotify/token, POST /spotify/play, GET/PUT/DELETE /spotify/saved-tracks) all go through
// getValidToken / withFreshToken (R3). For a marked account whose grant Spotify still refuses, each
// answers reconnect_required and nothing reaches Spotify's Web API; once a refresh is accepted the mark
// is cleared and the route works as before.
//
// Real MongoDB, the real controller handlers and spotify service. req.user is loaded the way the auth
// middleware loads it (token blobs stripped). Faked: Spotify's endpoints (axios).

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'j'.repeat(40);
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const {
  getSpotifyToken, playSpotifyTracks, getSpotifyTracksSaved, saveSpotifyTracks, removeSpotifyTracks,
} = require('../app/controllers/integrationsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_marked_routes_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
let grant;
beforeEach(async () => {
  await User.deleteMany({});
  grant = 'revoked';
  for (const m of ['post', 'get', 'put', 'delete']) axios[m].mockReset();
  axios.post.mockImplementation(async () => {
    if (grant === 'revoked') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    return { data: { access_token: 'fresh-at', refresh_token: 'rt-2', expires_in: 3600 } };
  });
  axios.get.mockResolvedValue({ data: [true] });
  axios.put.mockResolvedValue({ data: {} });
  axios.delete.mockResolvedValue({ data: {} });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const MARKED_AT = new Date('2026-12-08T10:00:00Z');

async function markedUserReq() {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'r@example.test', musicProvider: 'spotify',
    spotifyScopes: 'streaming user-library-modify', spotifyRevocationSuspectedAt: MARKED_AT,
  });
  user.setToken('spotifyToken', { accessToken: 'stored-at', refreshToken: 'rt-1', expiresAt: Date.now() + 3600e3 });
  await user.save();
  // The auth middleware's load: the token blobs stripped, the mark (a plain field) kept.
  const reqUser = await User.findById(user._id).select('-spotifyToken -youtubeMusicToken -wearableToken');
  return { user: reqUser };
}

function fakeRes() {
  const res = { statusCode: 200, body: undefined, ended: false };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.end = () => { res.ended = true; return res; };
  return res;
}

async function call(handler, req) {
  const res = fakeRes();
  let nextErr = null;
  await handler(req, res, (err) => { nextErr = err; });
  return { res, nextErr };
}

const webApiCalls = () => axios.get.mock.calls.length + axios.put.mock.calls.length + axios.delete.mock.calls.length;

describe('a marked account Spotify still refuses', () => {
  it('GET /spotify/token answers 401 reconnect_required and never hands out the stored token', async () => {
    const req = await markedUserReq();
    const { res } = await call(getSpotifyToken, req);
    expect(res.statusCode).toBe(401);
    expect(res.body).toMatchObject({ code: 'reconnect_required' });
    expect(JSON.stringify(res.body)).not.toContain('stored-at');
  });

  it('play and the saved-tracks routes reach nothing of Spotify\'s Web API', async () => {
    const req = await markedUserReq();
    const play = await call(playSpotifyTracks, { ...req, body: { uris: ['spotify:track:abcdefghijklmnopqrstuv'], deviceId: 'dev' } });
    const saved = await call(getSpotifyTracksSaved, { ...req, query: { ids: 'abc' } });
    const save = await call(saveSpotifyTracks, { ...req, body: { ids: ['abc'] } });
    const remove = await call(removeSpotifyTracks, { ...req, body: { ids: ['abc'] } });
    for (const r of [play, saved, save, remove]) expect(r.nextErr).toMatchObject({ code: 'reconnect_required' });
    expect(webApiCalls()).toBe(0);
    expect((await User.findById(req.user._id).lean()).spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
  });
});

describe('a marked account whose refresh Spotify accepts', () => {
  it('GET /spotify/token clears the mark and returns the refreshed token', async () => {
    grant = 'ok';
    const req = await markedUserReq();
    const { res } = await call(getSpotifyToken, req);
    expect(res.body).toEqual({ access_token: 'fresh-at' });
    expect((await User.findById(req.user._id).lean()).spotifyRevocationSuspectedAt).toBeNull();
  });
});
