'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R3: getValidToken / withFreshToken, the one door every
// Spotify call of the app goes through (the token, play and saved-tracks routes, the session playlist,
// generation). For an account marked as a suspected revocation it never hands out the stored access
// token, however fresh: it forces ONE refresh first. If Spotify accepts it, the grant is alive, so the
// mark is cleared (in the database by the token write, and on the doc in hand) and the call goes on;
// if not, it throws and nothing reaches Spotify's Web API. An unmarked account is unchanged.
//
// Real MongoDB, the real spotify service; only Spotify's endpoints (axios) are faked.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const spotify = require('../app/services/spotify');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_marked_token_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await User.deleteMany({});
  axios.post.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const MARKED_AT = new Date('2026-12-08T10:00:00Z');
const invalidGrant = () => Object.assign(new Error('Request failed with status code 400'), {
  response: { status: 400, data: { error: 'invalid_grant' } },
});
const tokenAnswer = (at, rt) => ({ data: { access_token: at, refresh_token: rt, expires_in: 3600 } });

// A FRESH stored access token (an hour left): without the mark, getValidToken would return it as is.
async function linkedUser({ marked }) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'k@example.test', musicProvider: 'spotify',
    spotifyRevocationSuspectedAt: marked ? MARKED_AT : null,
  });
  user.setToken('spotifyToken', { accessToken: 'stored-at', refreshToken: 'rt-1', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id);
}

describe('getValidToken on a marked account', () => {
  it('never returns the stored token: it refreshes first, and a refresh Spotify accepts clears the mark', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));

    await expect(spotify.getValidToken(user)).resolves.toBe('fresh-at');

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(user.spotifyRevocationSuspectedAt).toBeNull();
    const stored = await User.findById(user._id);
    expect(stored.spotifyRevocationSuspectedAt).toBeNull();
    expect(stored.getToken('spotifyToken').accessToken).toBe('fresh-at');
    // Once cleared, the next call is the ordinary path again: the fresh token, no second refresh.
    await expect(spotify.getValidToken(user)).resolves.toBe('fresh-at');
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('throws reconnect_required when Spotify still refuses, keeping the first mark date and the token', async () => {
    const user = await linkedUser({ marked: true });
    const blobBefore = user.spotifyToken.blob;
    axios.post.mockRejectedValueOnce(invalidGrant());

    await expect(spotify.getValidToken(user)).rejects.toMatchObject({ code: 'reconnect_required' });

    const stored = await User.findById(user._id).lean();
    expect(stored.spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
    expect(stored.spotifyToken.blob).toBe(blobBefore);
  });

  it('throws on a transient failure too, and the mark stays', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }));

    await expect(spotify.getValidToken(user)).rejects.toThrow();

    expect((await User.findById(user._id).lean()).spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
    expect(user.spotifyRevocationSuspectedAt).toEqual(MARKED_AT);
  });

  it('an unmarked account with a fresh token is unchanged: no refresh', async () => {
    const user = await linkedUser({ marked: false });
    await expect(spotify.getValidToken(user)).resolves.toBe('stored-at');
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('withFreshToken on a marked account', () => {
  it('never runs the Spotify call when the forced refresh fails', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockRejectedValueOnce(invalidGrant());
    const call = jest.fn();

    await expect(spotify.withFreshToken(user, call)).rejects.toMatchObject({ code: 'reconnect_required' });
    expect(call).not.toHaveBeenCalled();
  });

  it('runs it with the refreshed token when Spotify accepts the refresh', async () => {
    const user = await linkedUser({ marked: true });
    axios.post.mockResolvedValueOnce(tokenAnswer('fresh-at', 'rt-2'));
    const call = jest.fn().mockResolvedValue('ok');

    await expect(spotify.withFreshToken(user, call)).resolves.toBe('ok');
    expect(call).toHaveBeenCalledWith('fresh-at');
  });
});
