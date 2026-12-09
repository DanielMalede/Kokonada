'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R1: from the moment an account is marked as a suspected
// revocation (User.spotifyRevocationSuspectedAt), the provider resolver treats it as disconnected from
// Spotify (predicate U: a stored token AND no mark). The status route (R2) and every socket reader that
// resolves a provider read this one definition.

const {
  resolveMusicProvider,
  resolvePlaybackProvider,
  resolveDataProviders,
} = require('../app/utils/providerSelect');

const sp = { blob: 'enc-sp' };
const yt = { blob: 'enc-yt' };
const markedAt = new Date('2026-12-09T10:00:00Z');

describe('a marked Spotify account resolves as not connected', () => {
  it('has no playback provider', () => {
    expect(resolvePlaybackProvider({ spotifyToken: sp, spotifyRevocationSuspectedAt: markedAt })).toBeNull();
  });

  it('is not a data provider; YouTube still is', () => {
    expect(resolveDataProviders({ spotifyToken: sp, youtubeMusicToken: yt, spotifyRevocationSuspectedAt: markedAt }))
      .toEqual(['youtube']);
    expect(resolveDataProviders({ spotifyToken: sp, spotifyRevocationSuspectedAt: markedAt })).toEqual([]);
  });

  it('never resolves spotify as the music provider, even when chosen explicitly', () => {
    expect(resolveMusicProvider({ musicProvider: 'spotify', spotifyToken: sp, spotifyRevocationSuspectedAt: markedAt }))
      .toBeNull();
    expect(resolveMusicProvider({
      musicProvider: 'spotify', spotifyToken: sp, youtubeMusicToken: yt, spotifyRevocationSuspectedAt: markedAt,
    })).toBe('youtube');
  });

  it('an unmarked account (null or absent mark) is unchanged', () => {
    expect(resolvePlaybackProvider({ spotifyToken: sp, spotifyRevocationSuspectedAt: null })).toBe('spotify');
    expect(resolvePlaybackProvider({ spotifyToken: sp })).toBe('spotify');
    expect(resolveDataProviders({ spotifyToken: sp, youtubeMusicToken: yt, spotifyRevocationSuspectedAt: null }))
      .toEqual(['spotify', 'youtube']);
    expect(resolveMusicProvider({ musicProvider: 'spotify', spotifyToken: sp, spotifyRevocationSuspectedAt: null }))
      .toBe('spotify');
  });

  it('a mark with no stored token is simply not connected', () => {
    expect(resolvePlaybackProvider({ spotifyToken: null, spotifyRevocationSuspectedAt: markedAt })).toBeNull();
  });
});
