'use strict';

process.env.NODE_ENV = 'test';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../app/services/spotify', () => ({
  // Pass-through token wrapper: the real one refreshes on 401 / types 403s — unit-tested there.
  withFreshToken: jest.fn(async (user, fn) => fn('access-token')),
}));

const axios = require('axios');
const { writeSessionPlaylist } = require('../app/services/spotifySessionPlaylist');

function makeUser(overrides = {}) {
  return { _id: 'u1', spotifySessionPlaylistId: null, save: jest.fn().mockResolvedValue(true), ...overrides };
}

const URIS = ['spotify:track:a', 'spotify:track:b', 'spotify:track:c'];

beforeEach(() => {
  jest.clearAllMocks();
  axios.get.mockResolvedValue({ data: { id: 'spotify-user' } });
  axios.post.mockResolvedValue({ data: { id: 'pl-123' } });
  axios.put.mockResolvedValue({ data: {} });
});

describe('writeSessionPlaylist (D-1 Option A transport)', () => {
  it('first use: creates the hidden private playlist once, persists its id, writes the tracks', async () => {
    const user = makeUser();
    const res = await writeSessionPlaylist(user, URIS);

    // Current Spotify create-playlist endpoint (POST /me/playlists); /users/{id}/playlists is
    // deprecated and required a preceding GET /me for the user id — which we no longer make.
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/me/playlists'),
      expect.objectContaining({ name: 'Kokonada Session', public: false }),
      expect.anything(),
    );
    expect(axios.post.mock.calls[0][0]).not.toContain('/users/');
    expect(axios.get).not.toHaveBeenCalled(); // no GET /me needed anymore
    expect(user.spotifySessionPlaylistId).toBe('pl-123');
    expect(user.save).toHaveBeenCalled();
    expect(axios.put).toHaveBeenCalledWith(
      // BE-592: PUT /playlists/{id}/tracks was removed in Spotify's February 2026 update (403);
      // Update Playlist Items is PUT /playlists/{id}/items.
      'https://api.spotify.com/v1/playlists/pl-123/items',
      { uris: URIS },
      expect.anything(),
    );
    expect(res).toEqual({ playlistId: 'pl-123', contextUri: 'spotify:playlist:pl-123' });
  });

  it('later generations: a single replace PUT, no create', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-existing' });
    const res = await writeSessionPlaylist(user, URIS);
    expect(axios.post).not.toHaveBeenCalled();
    expect(user.save).not.toHaveBeenCalled();
    expect(res.contextUri).toBe('spotify:playlist:pl-existing');
  });

  it('self-heals a user-deleted playlist: 404 on replace → recreate once → retry', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-deleted' });
    axios.put
      .mockRejectedValueOnce(Object.assign(new Error('gone'), { response: { status: 404 } }))
      .mockResolvedValueOnce({ data: {} });
    axios.post.mockResolvedValue({ data: { id: 'pl-new' } });

    const res = await writeSessionPlaylist(user, URIS);

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(user.spotifySessionPlaylistId).toBe('pl-new');
    expect(res.contextUri).toBe('spotify:playlist:pl-new');
  });

  it('a non-404 failure propagates (the caller falls back to track playback)', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-x' });
    axios.put.mockRejectedValue(Object.assign(new Error('nope'), { response: { status: 500 } }));
    await expect(writeSessionPlaylist(user, URIS)).rejects.toThrow('nope');
  });

  it('caps the replace at Spotify’s 100-uri limit', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-x' });
    const many = Array.from({ length: 150 }, (_, i) => `spotify:track:${i}`);
    await writeSessionPlaylist(user, many);
    expect(axios.put.mock.calls[0][1].uris).toHaveLength(100);
  });

  it('BE-592: writes through Update Playlist Items, never the removed /tracks path', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-x' });
    // Stateful fake of the current API: /tracks answers 403, /items stores the body.
    const stored = {};
    axios.put.mockImplementation(async (url, body) => {
      if (url.endsWith('/tracks')) throw Object.assign(new Error('forbidden'), { response: { status: 403 } });
      stored[url] = body.uris;
      return { data: { snapshot_id: 's' } };
    });
    await writeSessionPlaylist(user, URIS);
    expect(stored['https://api.spotify.com/v1/playlists/pl-x/items']).toEqual(URIS);
  });

  it('BE-592: asks the token wrapper to classify a 403 against the playlist-modify-private grant', async () => {
    const spotify = require('../app/services/spotify');
    await writeSessionPlaylist(makeUser({ spotifySessionPlaylistId: 'pl-x' }), URIS);
    for (const call of spotify.withFreshToken.mock.calls) {
      expect(call[2]).toEqual({ requiredScope: 'playlist-modify-private' });
    }
    expect(spotify.withFreshToken).toHaveBeenCalled();
  });

  it('rejects an empty uri list outright', async () => {
    await expect(writeSessionPlaylist(makeUser(), [])).rejects.toThrow(/no uris/);
  });
});

// SEC-R6-3: a Spotify answer that never arrives must not hold a run until the wall clock. Both calls carry
// the 8 s bound the service's other calls use. A create that timed out may still have succeeded on
// Spotify's side (its id never reached us), so a retry would leave a second private playlist behind: the
// create is therefore not retried for 30 minutes (the run falls back to plain track playback, as for any
// failed attach), which bounds the strays to one per 30 minutes and per user.
describe('SEC-R6-3 · the session-playlist calls are bounded', () => {
  const sp = require('../app/services/spotifySessionPlaylist');
  const timeoutError = () => Object.assign(new Error('timeout of 8000ms exceeded'), { code: 'ECONNABORTED' });
  beforeEach(() => sp._resetCreateUncertain());

  it('the create and the replace both carry an 8 s timeout', async () => {
    await writeSessionPlaylist(makeUser(), URIS);
    expect(axios.post.mock.calls[0][2]).toMatchObject({ timeout: 8000 });
    expect(axios.put.mock.calls[0][2]).toMatchObject({ timeout: 8000 });
  });

  it('a timed-out create fails open and is not retried inside 30 minutes (no second playlist)', async () => {
    axios.post.mockRejectedValueOnce(timeoutError());
    const user = makeUser();
    await expect(writeSessionPlaylist(user, URIS)).rejects.toMatchObject({ code: 'ECONNABORTED' });
    expect(user.spotifySessionPlaylistId).toBeNull();
    // the next generation, a minute later: no second POST
    await expect(writeSessionPlaylist(user, URIS)).rejects.toMatchObject({ code: 'session_playlist_create_uncertain' });
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('the cooldown is per user and ends after 30 minutes', async () => {
    const now = Date.now();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now);
    axios.post.mockRejectedValueOnce(timeoutError());
    await expect(writeSessionPlaylist(makeUser({ _id: 'u-a' }), URIS)).rejects.toBeDefined();
    await expect(writeSessionPlaylist(makeUser({ _id: 'u-b' }), URIS)).resolves.toMatchObject({ playlistId: 'pl-123' });
    spy.mockReturnValue(now + 31 * 60_000);
    await expect(writeSessionPlaylist(makeUser({ _id: 'u-a' }), URIS)).resolves.toMatchObject({ playlistId: 'pl-123' });
    spy.mockRestore();
  });

  it('a create that failed for another reason is not put on cooldown', async () => {
    axios.post.mockRejectedValueOnce(Object.assign(new Error('boom'), { response: { status: 500 } }));
    await expect(writeSessionPlaylist(makeUser(), URIS)).rejects.toBeDefined();
    await expect(writeSessionPlaylist(makeUser(), URIS)).resolves.toMatchObject({ playlistId: 'pl-123' });
  });

  it('a timed-out replace is not a create: the stored playlist id is kept and retried next time', async () => {
    const user = makeUser({ spotifySessionPlaylistId: 'pl-keep' });
    axios.put.mockRejectedValueOnce(timeoutError());
    await expect(writeSessionPlaylist(user, URIS)).rejects.toMatchObject({ code: 'ECONNABORTED' });
    expect(user.spotifySessionPlaylistId).toBe('pl-keep');
    await expect(writeSessionPlaylist(user, URIS)).resolves.toMatchObject({ playlistId: 'pl-keep' });
  });
});
