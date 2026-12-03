'use strict';

const { recomputeFootprint, withoutYoutube } = require('./musicProfileService');
const { isSpotifyDerivedLibraryRow, SPOTIFY_SCHEME_DB } = require('../utils/spotifyContent');

// OPS-587 (DEC-194 item 137): the read-side views of a stored taste profile that generation and
// discovery read, and the read-only report that sizes the purge still owed (owner class (b)).
//
// Spotify Developer Policy §III.13 forbids analysing Spotify Content to build a profile of a user
// (§III.14: nor feeding it to a model). The build no longer reads Spotify, but profiles stored
// before it still carry Spotify-derived fields until the owner-approved purge runs, so every
// generation read goes through generationView.
//
// What the profile records about its source: only library rows carry one (`provider`, and a
// spotify:/youtube: identity). topGenres, topArtists and genreSet are merged across providers with
// no per-entry source, and knownArtistIds only ever held Spotify artist ids. So the view cannot
// subtract "the Spotify part" of a stored footprint; it drops the Spotify rows and re-derives the
// WHOLE footprint from what remains (recomputeFootprint, which ranks no Spotify row either).

// Every object withoutSpotifyTaste returned. The candidate-pool cache reads it (isSpotifyTasteFree):
// a view keeps the profile's lastAnalyzed, so the cache's builtFrom alone cannot tell a partition
// built from the view from one built from the raw profile (RA-1, PR #322). A WeakSet adds no field
// to the view and holds nothing alive; a copy of a view is not a view.
const SPOTIFY_TASTE_FREE = new WeakSet();

/** True only for an object withoutSpotifyTaste (or generationView) returned. */
function isSpotifyTasteFree(profile) {
  return profile !== null && typeof profile === 'object' && SPOTIFY_TASTE_FREE.has(profile);
}

/**
 * The Spotify-taste-free view of a profile. Unconditional: the top-artist ranges fed the footprint
 * without leaving a library row, so a profile with no Spotify row can still hold Spotify-derived
 * genres. Never mutates its input; a missing profile passes through.
 */
function withoutSpotifyTaste(profile) {
  if (!profile) return profile;
  const library = Array.isArray(profile.library) ? profile.library : [];
  const kept = library.filter((t) => t && !isSpotifyDerivedLibraryRow(t));
  const knownArtistIds = [...new Set(kept.flatMap((t) => (Array.isArray(t.artistIds) ? t.artistIds : [])))]
    .filter((id) => typeof id === 'string' && id);
  const view = { ...profile, library: kept, ...recomputeFootprint(kept), knownArtistIds };
  SPOTIFY_TASTE_FREE.add(view);
  return view;
}

/** What generation and discovery read: the YouTube-free (DEC-122) and Spotify-taste-free view. */
function generationView(profile) {
  return withoutSpotifyTaste(withoutYoutube(profile));
}

// A stored profile carries a Spotify-derived field when it holds a Spotify-derived library row (by
// provider, by a spotify: identity, or untagged) or any knownArtistIds (only Spotify ever filled them). Its
// footprint fields cannot be attributed on their own, and every profile that had them from Spotify
// also has one of these two marks. Case-sensitive scheme: persisted identities are lowercase.
function spotifyDerivedProfileSelector() {
  return { $or: [...spotifyRowClauses(), { 'knownArtistIds.0': { $exists: true } }] };
}

// The Mongo mirror of isSpotifyDerivedLibraryRow, so the count reads 0 only when the view would drop
// nothing: every identity isSpotifyContent reads (recordingKey too, AR322-4), and a row with no
// provider tag (CA322-3; null matches a missing field).
function spotifyRowClauses() {
  return [
    { 'library.provider': 'spotify' },
    { 'library.recordingKey': SPOTIFY_SCHEME_DB },
    { 'library.uri': SPOTIFY_SCHEME_DB },
    { 'library.canonicalKey': SPOTIFY_SCHEME_DB },
    { library: { $elemMatch: { provider: { $in: [null, ''] } } } },
  ];
}

/**
 * READ-ONLY report for the (b) purge: how many stored profiles carry Spotify-derived fields. Uses
 * countDocuments and nothing else; it is handed the model so it can be pointed at a test store.
 * It is never run by the app.
 */
async function countSpotifyDerivedProfiles(model) {
  const [total, spotifyDerived, withSpotifyRows, withKnownArtistIds] = await Promise.all([
    model.countDocuments({}),
    model.countDocuments(spotifyDerivedProfileSelector()),
    model.countDocuments({ $or: spotifyRowClauses() }),
    model.countDocuments({ 'knownArtistIds.0': { $exists: true } }),
  ]);
  return { total, spotifyDerived, withSpotifyRows, withKnownArtistIds };
}

module.exports = { withoutSpotifyTaste, generationView, isSpotifyTasteFree, spotifyDerivedProfileSelector, countSpotifyDerivedProfiles };
