'use strict';

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

// biometricHandler pulls in models + services at require time. We only exercise
// the pure toClientTrack/toClientTracks here, so stub the heavy deps to avoid
// any import side effects (DB/model registration). resolveMusicProvider stays
// real — it is a pure util.
jest.mock('../app/services/wearable/adapter', () => ({ normalize: jest.fn() }));
jest.mock('../app/models/User', () => ({}));
jest.mock('../app/models/MusicProfile', () => ({}));
jest.mock('../app/models/BiometricLog', () => ({}));
jest.mock('../app/models/PlaylistSession', () => ({}));
jest.mock('../app/services/spotify', () => ({ getValidToken: jest.fn(), getRecommendations: jest.fn() }));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({ buildEmotionPlaylist: jest.fn(), adjustBiometricPlaylist: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({ mixPlaylist: jest.fn(), generateFallbackPlaylist: jest.fn() }));

const { toClientTrack, toClientTracks } = require('../app/sockets/biometricHandler');

const REAL_SPOTIFY_URI = 'spotify:track:7ouMYWpwJ422jRcDASZB7P';

describe('toClientTrack — provider-correct normalization', () => {
  it('reconstructs a Spotify URI for an untagged library track (legacy entry)', () => {
    expect(toClientTrack({ id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar 1' }, 'spotify')).toMatchObject({
      id: 'lib1ZZZZZZZZZZZZZZZZZZ', uri: 'spotify:track:lib1ZZZZZZZZZZZZZZZZZZ', title: 'Familiar 1',
    });
  });

  it('reconstructs a Spotify URI for a track explicitly tagged provider=spotify', () => {
    expect(toClientTrack({ id: 'abcZZZZZZZZZZZZZZZZZZZ', provider: 'spotify', name: 'X' }, 'spotify').uri)
      .toBe('spotify:track:abcZZZZZZZZZZZZZZZZZZZ');
  });

  it('DROPS a youtube_music-tagged familiar track in a Spotify session (the prod bug)', () => {
    // Its id is a YouTube video id; spotify:track:<youtube-id> would 400 the play.
    expect(toClientTrack(
      { id: 'dQw4w9WgXcQ', provider: 'youtube_music', artist: 'Omer Adam - Topic' },
      'spotify',
    )).toBeNull();
  });

  it('passes a real Spotify URI through unchanged', () => {
    expect(toClientTrack({ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI, name: 'Y' }, 'spotify').uri)
      .toBe(REAL_SPOTIFY_URI);
  });

  it('maps name/artists fallbacks for Spotify recommendation objects', () => {
    const rec = { id: 'zZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI, name: 'Song', artists: [{ name: 'Band' }] };
    expect(toClientTrack(rec, 'spotify')).toMatchObject({ title: 'Song', artist: 'Band' });
  });

  it('falls back to Unknown title/artist when both are missing', () => {
    expect(toClientTrack({ id: 'qZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI }, 'spotify')).toMatchObject({
      title: 'Unknown title', artist: 'Unknown artist',
    });
  });

  it('drops a YouTube track with no uri (no reconstruction for non-Spotify providers)', () => {
    expect(toClientTrack({ id: 'ytid', name: 'Chill' }, 'youtube')).toBeNull();
  });

  it('returns null for nullish input', () => {
    expect(toClientTrack(null, 'spotify')).toBeNull();
    expect(toClientTrack(undefined, 'spotify')).toBeNull();
  });
});

// RA-11: the Spotify sink plays spotify:track: URIs and nothing else. A track that already carries a
// URI of another scheme (a youtube: key, an album, another provider's) never reaches playlist_ready.
describe('toClientTrack — the Spotify sink accepts only spotify:track: URIs (RA-11)', () => {
  it.each([
    ['a youtube: uri', 'youtube:dQw4w9WgXcQ'],
    ['a spotify album uri', 'spotify:album:4aawyAB9vmqN3uQ7FjRGTy'],
    ['a spotify playlist uri', 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M'],
    ['a recordingKey-shaped value', 'spotify:abc'],
    ['another provider\'s uri', 'apple:track:12345'],
    ['an https link', 'https://open.spotify.com/track/7ouMYWpwJ422jRcDASZB7P'],
    ['an empty-ish value', 'spotify:track:'],
  ])('drops %s', (_name, uri) => {
    expect(toClientTrack({ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri, name: 'Y' }, 'spotify')).toBeNull();
    expect(toClientTracks([{ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri, name: 'Y' }, { id: 'okZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI }], 'spotify').map((t) => t.uri))
      .toEqual([REAL_SPOTIFY_URI]);
  });

  it('keeps a spotify:track: uri and still rebuilds one from a bare id', () => {
    expect(toClientTrack({ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI }, 'spotify').uri).toBe(REAL_SPOTIFY_URI);
    expect(toClientTrack({ id: 'bare1ZZZZZZZZZZZZZZZZZ' }, 'spotify').uri).toBe('spotify:track:bare1ZZZZZZZZZZZZZZZZZ');
  });

  it('does not change the YouTube sink: it keeps its own youtube: uri', () => {
    expect(toClientTrack({ id: 'yt1', uri: 'youtube:yt1', name: 'Z' }, 'youtube')).toMatchObject({ uri: 'youtube:yt1' });
  });
});

describe('toClientTracks — filtering', () => {
  it('filters out cross-provider tracks, keeping only playable Spotify ones', () => {
    const merged = [
      { id: 'lib1ZZZZZZZZZZZZZZZZZZ', name: 'Familiar' },                                   // untagged → kept
      { id: 'dQw4w9WgXcQ', provider: 'youtube_music', artist: 'A - Topic' }, // dropped
      { id: 'zZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI, name: 'Disc' },                    // real uri → kept
    ];
    const out = toClientTracks(merged, 'spotify');
    expect(out).toHaveLength(2);
    expect(out.map(t => t.uri)).toEqual(['spotify:track:lib1ZZZZZZZZZZZZZZZZZZ', REAL_SPOTIFY_URI]);
  });

  it('returns [] when every track is a YouTube library entry in a Spotify session', () => {
    const ytLibrary = [
      { id: 'ytA', provider: 'youtube_music', artist: 'Omer Adam - Topic' },
      { id: 'ytB', provider: 'youtube_music', artist: 'Sergio Mendes - Topic' },
    ];
    expect(toClientTracks(ytLibrary, 'spotify')).toEqual([]);
  });

  it('returns [] for a non-array', () => {
    expect(toClientTracks(null, 'spotify')).toEqual([]);
    expect(toClientTracks(undefined, 'spotify')).toEqual([]);
  });
});

describe('buildReceipt — discovery receipt shape', () => {
  const disc = (over = {}) => ({ id: 'xZZZZZZZZZZZZZZZZZZZZZ', uri: REAL_SPOTIFY_URI, name: 'Disc', artist: 'A', isDiscovery: true, ...over });

  // C-P4-1 (B2 P4 charter §2) adds the v2 `codes` beside the v1 fields; the v1 fields are unchanged.
  it('a discovery track yields exactly { label, detail?, codes } — no other fields when there is no caption', () => {
    const withDetail = toClientTrack(disc(), 'spotify', { trigger: 'emotion' });
    expect(withDetail.receipt).toEqual({
      label: 'New discovery', detail: 'Matched to your mood',
      codes: { kind: 'discovery', basis: 'mood', targetBpm: null, whyKey: null, activitySource: null },
    });

    const noDetail = toClientTrack(disc(), 'spotify', {});
    expect(noDetail.receipt).toEqual({
      label: 'New discovery',
      codes: { kind: 'discovery', basis: null, targetBpm: null, whyKey: null, activitySource: null },
    });
  });
});
