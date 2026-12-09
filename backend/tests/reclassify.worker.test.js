'use strict';

jest.mock('../app/repositories/unclassifiedRepo', () => ({
  dueBatch: jest.fn(),
  remove: jest.fn().mockResolvedValue({}),
  reschedule: jest.fn().mockResolvedValue({}),
}));
jest.mock('../app/services/musicClassifier', () => ({ classifyTracks: jest.fn() }));
jest.mock('../app/models/MusicProfile', () => ({ findOne: jest.fn(), updateOne: jest.fn().mockResolvedValue({}) }));
// BE-377: a stateful mark store. `exists` answers the worker's fresh mark read for the ids in `__marked`.
jest.mock('../app/models/User', () => {
  const marked = new Set();
  return {
    __marked: marked,
    findById: jest.fn().mockResolvedValue(null),
    exists: jest.fn(async (filter = {}) => {
      const wantsMarked = filter.spotifyRevocationSuspectedAt && filter.spotifyRevocationSuspectedAt.$ne === null;
      return wantsMarked && marked.has(String(filter._id)) ? { _id: filter._id } : null;
    }),
  };
});
jest.mock('../app/services/musicProfileService', () => ({
  recomputeFootprint: jest.fn(() => ({ topGenres: [], topArtists: [], genreSet: [] })),
}));

const unclassifiedRepo = require('../app/repositories/unclassifiedRepo');
const musicClassifier = require('../app/services/musicClassifier');
const MusicProfile = require('../app/models/MusicProfile');
const User = require('../app/models/User');
const { process: reclassify } = require('../app/workers/reclassify.worker');

describe('reclassify.worker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    MusicProfile.findOne.mockReturnValue({ lean: () => Promise.resolve({ userId: 'u1', library: [] }) });
  });

  it('is a no-op when nothing is due', async () => {
    unclassifiedRepo.dueBatch.mockResolvedValue([]);
    expect(await reclassify({})).toEqual({ promoted: 0, deleted: 0, deferred: 0 });
  });

  it('promotes a music-verdict row into the library and removes the pool row', async () => {
    const row = { _id: 'r1', userId: 'u1', attempts: 0, track: { id: 'v1', provider: 'youtube_music', name: 'Song', artist: 'A', canonicalKey: 'at:a|song' } };
    unclassifiedRepo.dueBatch.mockResolvedValue([row]);
    musicClassifier.classifyTracks.mockResolvedValue({ music: [row.track], nonMusic: [], unclassified: [] });

    const res = await reclassify({});
    expect(res).toEqual({ promoted: 1, deleted: 0, deferred: 0 });
    const setArg = MusicProfile.updateOne.mock.calls[0][1].$set;
    expect(setArg.library.map(t => t.id)).toContain('v1');
    expect(unclassifiedRepo.remove).toHaveBeenCalledWith('r1');
    expect(unclassifiedRepo.reschedule).not.toHaveBeenCalled();
  });

  it('hard-deletes a non-music-verdict pool row and never touches the profile', async () => {
    const row = { _id: 'r2', userId: 'u1', attempts: 0, track: { id: 'j1', provider: 'youtube_music', name: 'vlog' } };
    unclassifiedRepo.dueBatch.mockResolvedValue([row]);
    musicClassifier.classifyTracks.mockResolvedValue({ music: [], nonMusic: [row.track], unclassified: [] });

    const res = await reclassify({});
    expect(res).toEqual({ promoted: 0, deleted: 1, deferred: 0 });
    expect(unclassifiedRepo.remove).toHaveBeenCalledWith('r2');
    expect(MusicProfile.updateOne).not.toHaveBeenCalled();
  });

  it('reschedules a still-unclassified row with backoff, never deleting it (Groq still down)', async () => {
    const row = { _id: 'r3', userId: 'u1', attempts: 1, track: { id: 'x1', provider: 'youtube_music', name: 'weird' } };
    unclassifiedRepo.dueBatch.mockResolvedValue([row]);
    musicClassifier.classifyTracks.mockResolvedValue({ music: [], nonMusic: [], unclassified: [row.track] });

    const res = await reclassify({});
    expect(res).toEqual({ promoted: 0, deleted: 0, deferred: 1 });
    expect(unclassifiedRepo.reschedule).toHaveBeenCalledWith('r3', 2, expect.any(Date));
    expect(unclassifiedRepo.remove).not.toHaveBeenCalled();
  });

  // OPS-587: the promotion recomputes the footprint with the REAL recomputeFootprint here, so a
  // Spotify row an older build stored is not re-ranked into the written genres or artists.
  it('a promotion writes a footprint with no Spotify-derived genre or artist (OPS-587)', async () => {
    const musicProfileService = require('../app/services/musicProfileService');
    const real = jest.requireActual('../app/services/musicProfileService').recomputeFootprint;
    musicProfileService.recomputeFootprint.mockImplementationOnce(real);
    MusicProfile.findOne.mockReturnValue({ lean: () => Promise.resolve({ userId: 'u1', library: [
      { id: 's1', provider: 'spotify', uri: 'spotify:track:s1', artist: 'SPSENTINEL Artist', genres: ['spsentinelgenre'] },
    ] }) });
    const row = { _id: 'r9', userId: 'u1', attempts: 0, track: { id: 'v9', provider: 'youtube_music', name: 'Song', artist: 'YT Artist', genres: ['pop'], canonicalKey: 'at:yt artist|song' } };
    unclassifiedRepo.dueBatch.mockResolvedValue([row]);
    musicClassifier.classifyTracks.mockResolvedValue({ music: [row.track], nonMusic: [], unclassified: [] });

    await reclassify({});
    const setArg = MusicProfile.updateOne.mock.calls[0][1].$set;
    expect({ topGenres: setArg.topGenres, topArtists: setArg.topArtists, genreSet: setArg.genreSet })
      .toEqual({ topGenres: ['pop'], topArtists: ['YT Artist'], genreSet: ['pop'] });
  });

  // BE-377 R15 (CMP-139, Terms App. A §5 ¶3): an account marked as a suspected revocation is treated as
  // disconnected from Spotify, so its Spotify pool rows are neither classified (no LLM sees them) nor
  // promoted into its music profile. They stay in the pool, attempts unchanged, for the re-check to
  // settle: used again once the mark clears, erased with the rest at the confirm. YouTube rows unchanged.
  describe('BE-377: a marked account', () => {
    const spRow = () => ({ _id: 'rs', userId: 'u1', attempts: 2, track: { id: 's1', provider: 'spotify', name: 'Sp', artist: 'A', canonicalKey: 'at:a|sp' } });
    const ytRow = () => ({ _id: 'ry', userId: 'u1', attempts: 0, track: { id: 'v1', provider: 'youtube_music', name: 'Yt', artist: 'B', canonicalKey: 'at:b|yt' } });
    beforeEach(() => {
      User.__marked.clear();
      musicClassifier.classifyTracks.mockImplementation(async (tracks) => ({ music: tracks, nonMusic: [], unclassified: [] }));
    });

    it('its Spotify rows are not classified or promoted and stay in the pool; its YouTube rows are promoted', async () => {
      User.__marked.add('u1');
      unclassifiedRepo.dueBatch.mockResolvedValue([spRow(), ytRow()]);

      const res = await reclassify({});

      expect(User.exists).toHaveBeenCalledWith({ _id: 'u1', spotifyRevocationSuspectedAt: { $ne: null } });
      const classified = musicClassifier.classifyTracks.mock.calls.flatMap(([tracks]) => tracks.map((t) => t.id));
      expect(classified).toEqual(['v1']);
      const library = MusicProfile.updateOne.mock.calls[0][1].$set.library.map((t) => t.id);
      expect(library).toEqual(['v1']);
      expect(unclassifiedRepo.remove).toHaveBeenCalledWith('ry');
      expect(unclassifiedRepo.remove).not.toHaveBeenCalledWith('rs');
      expect(unclassifiedRepo.reschedule).toHaveBeenCalledWith('rs', 2, expect.any(Date));
      expect(res).toEqual({ promoted: 1, deleted: 0, deferred: 1 });
    });

    it('an unmarked account promotes its Spotify rows as before (control)', async () => {
      unclassifiedRepo.dueBatch.mockResolvedValue([spRow(), ytRow()]);
      const res = await reclassify({});
      const library = MusicProfile.updateOne.mock.calls[0][1].$set.library.map((t) => t.id).sort();
      expect(library).toEqual(['s1', 'v1']);
      expect(res).toEqual({ promoted: 2, deleted: 0, deferred: 0 });
    });

    it('fails closed: an unreadable mark holds the Spotify rows, the YouTube rows still promote', async () => {
      User.exists.mockRejectedValueOnce(new Error('mongo down'));
      unclassifiedRepo.dueBatch.mockResolvedValue([spRow(), ytRow()]);
      await reclassify({});
      const library = MusicProfile.updateOne.mock.calls[0][1].$set.library.map((t) => t.id);
      expect(library).toEqual(['v1']);
      expect(unclassifiedRepo.remove).not.toHaveBeenCalledWith('rs');
    });

    it('a user with only Spotify rows, marked: nothing is classified and the profile is untouched', async () => {
      User.__marked.add('u1');
      unclassifiedRepo.dueBatch.mockResolvedValue([spRow()]);
      const res = await reclassify({});
      expect(musicClassifier.classifyTracks).not.toHaveBeenCalled();
      expect(MusicProfile.updateOne).not.toHaveBeenCalled();
      expect(res).toEqual({ promoted: 0, deleted: 0, deferred: 1 });
    });
  });

  it('registers a reclassify queue + processor', () => {
    const { QUEUES } = require('../app/queues/definitions');
    const { DEFAULT_PROCESSORS } = require('../app/workers');
    expect(QUEUES.RECLASSIFY_UNCLASSIFIED).toBe('reclassify-unclassified');
    expect(typeof DEFAULT_PROCESSORS[QUEUES.RECLASSIFY_UNCLASSIFIED]).toBe('function');
  });
});
