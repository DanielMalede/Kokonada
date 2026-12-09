'use strict';

// BE-053 (CMP-139) S2 — the revocation marker, on REAL MongoDB through the real spotify service.
// Only Spotify's token endpoint (axios) is faked.
//
//   • a 400 invalid_grant over the token the refresh started from sets spotifyRevocationSuspectedAt
//     (compare-and-set), and a second failure keeps the FIRST date — the re-check clock never restarts;
//   • a refresh that lost a race (another refresh stored a rotated token, and Spotify retired the one
//     this refresh used) re-reads the stored blob, adopts it, and marks nothing;
//   • a successful refresh clears the marker in the same compare-and-set write that stores the token.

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
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_mark_it' });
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

const invalidGrant = () => Object.assign(new Error('Request failed with status code 400'), {
  response: { status: 400, data: { error: 'invalid_grant', error_description: 'Refresh token revoked' } },
});
const tokenAnswer = (at, rt) => ({ data: { access_token: at, refresh_token: rt, expires_in: 3600 } });

async function linkedUser() {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'm@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'old-at', refreshToken: 'rt-1', expiresAt: Date.now() - 3600e3 });
  await user.save();
  return user._id;
}

it('the User schema carries spotifyRevocationSuspectedAt, a Date defaulting to null', async () => {
  const path = User.schema.path('spotifyRevocationSuspectedAt');
  expect(path?.instance).toBe('Date');
  const id = await linkedUser();
  expect((await User.findById(id).lean()).spotifyRevocationSuspectedAt).toBeNull();
});

it('invalid_grant marks the account once; a second failure keeps the first date; nothing else moves', async () => {
  const id = await linkedUser();
  const blobBefore = (await User.findById(id).lean()).spotifyToken.blob;

  axios.post.mockRejectedValueOnce(invalidGrant());
  await expect(spotify.getValidToken(await User.findById(id))).rejects.toMatchObject({ code: 'reconnect_required', reason: 'revoked' });
  const first = (await User.findById(id).lean()).spotifyRevocationSuspectedAt;
  expect(first).toBeInstanceOf(Date);

  await new Promise((r) => setTimeout(r, 20));
  axios.post.mockRejectedValueOnce(invalidGrant());
  await expect(spotify.getValidToken(await User.findById(id))).rejects.toMatchObject({ reason: 'revoked' });

  const after = await User.findById(id).lean();
  expect(after.spotifyRevocationSuspectedAt.getTime()).toBe(first.getTime());
  expect(after.spotifyToken.blob).toBe(blobBefore);
  expect(after.spotifyErasurePendingAt).toBeNull();
  expect(after.musicProvider).toBe('spotify');
});

it('racing refresh: the loser gets invalid_grant, re-reads, adopts the winner\'s token and marks nothing', async () => {
  const id = await linkedUser();
  const docA = await User.findById(id);
  const docB = await User.findById(id); // both read the same blob (two generations in flight)

  axios.post
    .mockResolvedValueOnce(tokenAnswer('at-A', 'rt-2'))   // A rotates the refresh token
    .mockRejectedValueOnce(invalidGrant());                 // B used rt-1, which Spotify retired

  await expect(spotify.getValidToken(docA)).resolves.toBe('at-A');
  await expect(spotify.getValidToken(docB)).resolves.toBe('at-A');

  const stored = await User.findById(id);
  expect(stored.spotifyRevocationSuspectedAt).toBeNull();
  expect(stored.getToken('spotifyToken')).toMatchObject({ accessToken: 'at-A', refreshToken: 'rt-2' });
});

it('a successful refresh clears the marker in the same write that stores the rotated token', async () => {
  const id = await linkedUser();
  axios.post.mockRejectedValueOnce(invalidGrant());
  await expect(spotify.getValidToken(await User.findById(id))).rejects.toMatchObject({ reason: 'revoked' });
  expect((await User.findById(id).lean()).spotifyRevocationSuspectedAt).toBeInstanceOf(Date);

  axios.post.mockResolvedValueOnce(tokenAnswer('at-ok', 'rt-ok'));
  await expect(spotify.getValidToken(await User.findById(id))).resolves.toBe('at-ok');

  const stored = await User.findById(id);
  expect(stored.spotifyRevocationSuspectedAt).toBeNull();
  expect(stored.getToken('spotifyToken')).toMatchObject({ accessToken: 'at-ok', refreshToken: 'rt-ok' });
});

it.each([
  ['invalid_client', { status: 401, data: { error: 'invalid_client' } }],
  ['a 500', { status: 500, data: { error: 'server_error' } }],
  ['a bare 400', { status: 400, data: undefined }],
])('%s sets no marker', async (_n, response) => {
  const id = await linkedUser();
  axios.post.mockRejectedValueOnce(Object.assign(new Error('x'), { response }));
  await expect(spotify.getValidToken(await User.findById(id))).rejects.toBeTruthy();
  expect((await User.findById(id).lean()).spotifyRevocationSuspectedAt).toBeNull();
});

// BE-053 F6 — a compare-and-set write that throws is retried in memory with the token Spotify just
// issued (two more tries, short backoff), so a rotated refresh token is not lost to one failed write
// (losing it turns the next refresh into an invalid_grant, a false revocation marker).
describe('a token write that throws is retried', () => {
  beforeEach(() => spotify._setTokenWriteBackoff([1, 1]));
  afterEach(() => spotify._setTokenWriteBackoff());

  const networkErr = () => Object.assign(new Error('x'), { name: 'MongoNetworkError' });

  it('a thrown write followed by a success stores the rotated token, and logs the retry as a count only', async () => {
    const id = await linkedUser();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    axios.post.mockResolvedValueOnce(tokenAnswer('at-rot', 'rt-rot'));
    const spy = jest.spyOn(User, 'updateOne').mockRejectedValueOnce(networkErr());

    await expect(spotify.getValidToken(await User.findById(id))).resolves.toBe('at-rot');

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1]).toEqual(spy.mock.calls[0]); // the same write, with the same refreshed token
    spy.mockRestore();
    const stored = await User.findById(id);
    expect(stored.getToken('spotifyToken')).toMatchObject({ accessToken: 'at-rot', refreshToken: 'rt-rot' });
    const lines = warn.mock.calls.map((c) => c.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    expect(lines).toEqual([expect.stringMatching(/^\[spotify\] token write retried: attempts=2 stored=true$/)]);
    expect(lines.join('\n')).not.toMatch(/[0-9a-f]{24}|rt-rot|at-rot/);
  });

  it('a write that keeps failing rethrows after the retries and leaves the stored token as it was', async () => {
    const id = await linkedUser();
    const before = (await User.findById(id).lean()).spotifyToken.blob;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    axios.post.mockResolvedValueOnce(tokenAnswer('at-rot', 'rt-rot'));
    const spy = jest.spyOn(User, 'updateOne').mockRejectedValue(networkErr());
    const doc = await User.findById(id);

    await expect(spotify.getValidToken(doc)).rejects.toMatchObject({ name: 'MongoNetworkError' });

    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();
    expect(doc.spotifyToken.blob).toBe(before);
    expect((await User.findById(id).lean()).spotifyToken.blob).toBe(before);
  });
});
