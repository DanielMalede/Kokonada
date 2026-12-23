// backend/tests/shadow.spotifySinkTrackId.test.js — RED against RA-15 (proposed by resilience-auditor)
'use strict';

process.env.NODE_ENV       = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET     = 'test-jwt-secret-for-tests-only';

jest.mock('../app/services/wearable/adapter', () => ({ normalize: jest.fn() }));
jest.mock('../app/models/User', () => ({}));
jest.mock('../app/models/MusicProfile', () => ({}));
jest.mock('../app/models/BiometricLog', () => ({}));
jest.mock('../app/models/PlaylistSession', () => ({}));
jest.mock('../app/services/spotify', () => ({ getValidToken: jest.fn(), getRecommendations: jest.fn() }));
jest.mock('../app/services/youtube', () => ({ getValidToken: jest.fn(), searchRecommendations: jest.fn() }));
jest.mock('../app/services/geminiEngine', () => ({ buildEmotionPlaylist: jest.fn(), adjustBiometricPlaylist: jest.fn() }));
jest.mock('../app/services/playlistMixer', () => ({ mixPlaylist: jest.fn(), generateFallbackPlaylist: jest.fn() }));

const { toClientTrack } = require('../app/sockets/biometricHandler');

const REAL = 'spotify:track:7ouMYWpwJ422jRcDASZB7P';

describe('RA-15 · the Spotify sink accepts only a 22-character base-62 track id', () => {
  it.each([
    ['an untagged legacy YouTube video id rebuilt from a bare id', { id: 'dQw4w9WgXcQ', name: 'V' }],
    ['a short id on a spotify:track: uri', { id: 'x', uri: 'spotify:track:abc' }],
    ['a non-base-62 character', { id: 'x', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7-' }],
    ['a control character', { id: 'x', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7\u0000' }],
    ['a 23-character id', { id: 'x', uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7PQ' }],
  ])('drops %s', (_name, track) => {
    expect(toClientTrack(track, 'spotify')).toBeNull();
  });

  // RA-20: the provider gate is its own rule, so a valid 22-character id of another provider is still refused.
  it.each(['youtube_music', 'youtube', 'apple'])('never rebuilds a 22-character id tagged %s', (provider) => {
    expect(toClientTrack({ id: '7ouMYWpwJ422jRcDASZB7P', provider }, 'spotify')).toBeNull();
  });

  it('keeps a real track uri and rebuilds one from a real bare id', () => {
    expect(toClientTrack({ id: 'x', uri: REAL }, 'spotify').uri).toBe(REAL);
    expect(toClientTrack({ id: '7ouMYWpwJ422jRcDASZB7P' }, 'spotify').uri).toBe(REAL);
  });
});
