'use strict';

// OPS-587 (DEC-194 item 137): the taste model is off for Spotify. Spotify Developer Policy §III.13
// forbids analysing Spotify Content to build a profile of a user, and §III.14 forbids feeding it to
// a model. Until the stored Spotify-derived MusicProfile fields are purged (owner class (b)), every
// generation read goes through musicProfileView.generationView: no Spotify library row, and no
// genre, artist or artist id ranked from one, reaches generation or discovery.
//
// The profile carries a source only on its library rows (`provider`); topGenres / topArtists /
// genreSet are merged across providers and knownArtistIds only ever held Spotify artist ids. So the
// view drops every Spotify Content row and re-derives the whole footprint from what remains.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);

const { withoutSpotifyTaste, generationView } = require('../app/services/musicProfileView');
const { recomputeFootprint } = require('../app/services/musicProfileService');

const sp = (id, artist, genres, extra = {}) => ({
  id, provider: 'spotify', uri: `spotify:track:${id}`, name: `Song ${id}`, artist, genres,
  artistIds: [`spart-${id}`], affinity: 6, ...extra,
});
const yt = (id, artist, genres) => ({ id, provider: 'youtube_music', name: `Video ${id}`, artist, genres, artistIds: [], affinity: 3 });
// The one non-Spotify provider the library holds. An untagged row is Spotify-derived (CA322-3).
const other = (id, artist, genres) => ({ id, provider: 'youtube_music', name: `Track ${id}`, artist, genres, artistIds: [], affinity: 2 });

const deepFreeze = (o) => {
  Object.freeze(o);
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
  return o;
};

function storedSpotifyProfile() {
  // What a Spotify build stored before OPS-587: Spotify rows, and the footprint ranked from them
  // and from the top-artist lists (which leave no library row behind).
  return {
    _id: 'profile-1',
    userId: 'user-1',
    createdAt: new Date('2026-09-01T00:00:00Z'),
    lastAnalyzed: new Date('2026-09-02T00:00:00Z'),
    tempoBaseline: null,
    topGenres: ['spsentinelgenre', 'ambient'],
    topArtists: ['SPSENTINEL Artist', 'Other Artist'],
    genreSet: ['spsentinelgenre', 'ambient', 'toponlygenre'],
    knownArtistIds: ['spart-sp1', 'spart-toponly'],
    library: [
      sp('sp1', 'SPSENTINEL Artist', ['spsentinelgenre']),
      other('o1', 'Other Artist', ['ambient']),
      sp('sp2', 'SPSENTINEL Artist', ['spsentinelgenre', 'ambient']),
    ],
  };
}

describe('musicProfileView.withoutSpotifyTaste (OPS-587)', () => {
  it('passes a missing profile through (no profile row yet)', () => {
    expect(withoutSpotifyTaste(null)).toBeNull();
    expect(withoutSpotifyTaste(undefined)).toBeUndefined();
  });

  it('drops every Spotify row and re-derives the footprint from what remains', () => {
    const view = withoutSpotifyTaste(storedSpotifyProfile());
    expect(view.library.map((t) => t.id)).toEqual(['o1']);
    expect(view.topGenres).toEqual(['ambient']);
    expect(view.topArtists).toEqual(['Other Artist']);
    expect(view.genreSet).toEqual(['ambient']);
    expect(view.knownArtistIds).toEqual([]);
    expect(JSON.stringify(view)).not.toMatch(/spsentinel|toponly|spart-|sp1|sp2/i);
  });

  it('clears a footprint ranked from top-artist lists even when no Spotify row was stored', () => {
    // The top-artist ranges fed topGenres/genreSet/knownArtistIds without leaving a library row.
    const profile = { userId: 'u', topGenres: ['toponlygenre'], topArtists: ['Top Only'], genreSet: ['toponlygenre'], knownArtistIds: ['spart-toponly'], library: [] };
    const view = withoutSpotifyTaste(profile);
    expect(view).toEqual({ userId: 'u', library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
  });

  it('uses the one shared predicate: a spotify: uri or canonicalKey row goes too, whatever its provider label', () => {
    const profile = {
      userId: 'u', topGenres: ['x'], topArtists: ['X'], genreSet: ['x'], knownArtistIds: [],
      library: [
        other('o1', 'A', ['ambient']),
        other('mislabelled', 'Leak', ['leak-genre']),
        { id: 'legacy', artist: 'Leak2', genres: ['leak2'], canonicalKey: 'SPOTIFY:def' },
      ],
    };
    profile.library[1].uri = 'spotify:track:abc';
    const view = withoutSpotifyTaste(profile);
    expect(view.library.map((t) => t.id)).toEqual(['o1']);
    expect(JSON.stringify([view.topGenres, view.topArtists, view.genreSet])).not.toMatch(/leak/i);
  });

  it('keeps every non-taste field of the profile as it was', () => {
    const view = withoutSpotifyTaste(storedSpotifyProfile());
    const original = storedSpotifyProfile();
    for (const key of ['_id', 'userId', 'createdAt', 'lastAnalyzed', 'tempoBaseline']) {
      expect(view[key]).toEqual(original[key]);
    }
  });

  it('never mutates its input (the stored profile is read-only to generation)', () => {
    const input = deepFreeze(storedSpotifyProfile());
    const before = JSON.stringify(input);
    expect(() => withoutSpotifyTaste(input)).not.toThrow();
    expect(JSON.stringify(input)).toBe(before);
    expect(withoutSpotifyTaste(input)).not.toBe(input);
  });
});

describe('recomputeFootprint never ranks a Spotify row (OPS-587)', () => {
  it('ignores Spotify Content rows, so no worker re-derives a Spotify genre or artist', () => {
    const fp = recomputeFootprint([sp('sp1', 'SPSENTINEL Artist', ['spsentinelgenre']), other('o1', 'Other', ['ambient'])]);
    expect(fp).toEqual({ topGenres: ['ambient'], topArtists: ['Other'], genreSet: ['ambient'] });
  });
});

describe('musicProfileView.generationView (OPS-587 + DEC-122)', () => {
  it('is the YouTube-free AND Spotify-taste-free view: neither provider reaches generation', () => {
    const profile = storedSpotifyProfile();
    profile.library.push(yt('v1', 'YTSENTINEL Channel', ['ytsentinelgenre']));
    profile.topGenres.push('ytsentinelgenre');
    const view = generationView(profile);
    // o1 is a youtube_music row, so withoutYoutube drops it too: nothing of either provider is left.
    expect(view.library).toEqual([]);
    expect(view).toMatchObject({ topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
    expect(JSON.stringify(view)).not.toMatch(/spsentinel|ytsentinel|toponly|spart-/i);
  });

  it('a Spotify-only profile becomes an empty taste', () => {
    const view = generationView({ userId: 'u', topGenres: ['g'], topArtists: ['A'], genreSet: ['g'], knownArtistIds: ['spart-1'], library: [sp('s', 'A', ['g'])] });
    expect(view).toMatchObject({ library: [], topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [] });
  });

  it('passes a missing profile through', () => {
    expect(generationView(null)).toBeNull();
  });
});

// RA-1 (PR #322): the candidate-pool cache must tell a view from the raw profile it was made from,
// and both carry the same lastAnalyzed. The view records what it produced, without a new field.
describe('isSpotifyTasteFree — the view knows what it produced', () => {
  const { isSpotifyTasteFree } = require('../app/services/musicProfileView');
  const stored = () => ({ userId: 'u', lastAnalyzed: new Date('2026-11-01'), library: [{ id: 's1', provider: 'spotify', uri: 'spotify:track:s1' }] });

  it('is true for what withoutSpotifyTaste and generationView return, and false for their input', () => {
    const raw = stored();
    expect(isSpotifyTasteFree(withoutSpotifyTaste(raw))).toBe(true);
    expect(isSpotifyTasteFree(generationView(raw))).toBe(true);
    expect(isSpotifyTasteFree(raw)).toBe(false);
  });

  it('is false for a copy, a missing profile and a non-object', () => {
    expect(isSpotifyTasteFree({ ...withoutSpotifyTaste(stored()) })).toBe(false);
    expect(isSpotifyTasteFree(withoutSpotifyTaste(null))).toBe(false);
    expect(isSpotifyTasteFree(undefined)).toBe(false);
    expect(isSpotifyTasteFree('x')).toBe(false);
  });

  it('adds no field to the view', () => {
    expect(Object.keys(withoutSpotifyTaste(stored())).sort()).toEqual(['genreSet', 'knownArtistIds', 'lastAnalyzed', 'library', 'topArtists', 'topGenres', 'userId']);
  });
});

// CA322-3 (PR #322): the provider enum holds only 'spotify' and 'youtube_music', and every YouTube
// row is written tagged 'youtube_music'. A library row with no provider tag is a legacy row from a
// build that wrote only Spotify, so the view and the footprint treat it as Spotify-derived.
describe('an untagged library row is Spotify-derived (CA322-3)', () => {
  const untagged = (id, artist, genres) => ({ id, name: `Track ${id}`, artist, genres, artistIds: [`art-${id}`], affinity: 4 });

  it('withoutSpotifyTaste drops an untagged row and keeps a youtube_music row', () => {
    const profile = {
      userId: 'u', topGenres: [], topArtists: [], genreSet: [], knownArtistIds: [],
      library: [
        untagged('u1', 'UNTAGGED Artist', ['untaggedgenre']),
        { ...untagged('u2', 'UNTAGGED Two', ['untaggedgenre']), provider: '' },
        yt('v1', 'Kept Channel', ['keptgenre']),
      ],
    };
    const view = withoutSpotifyTaste(profile);
    expect(view.library.map((t) => t.id)).toEqual(['v1']);
    expect(view.topGenres).toEqual(['keptgenre']);
    expect(view.topArtists).toEqual(['Kept Channel']);
    expect(view.genreSet).toEqual(['keptgenre']);
    expect(JSON.stringify(view)).not.toMatch(/untagged|art-u/i);
  });

  it('recomputeFootprint ranks no untagged row and still ranks a youtube_music row', () => {
    const fp = recomputeFootprint([untagged('u1', 'UNTAGGED Artist', ['untaggedgenre']), yt('v1', 'Kept Channel', ['keptgenre'])]);
    expect(fp).toEqual({ topGenres: ['keptgenre'], topArtists: ['Kept Channel'], genreSet: ['keptgenre'] });
  });
});
