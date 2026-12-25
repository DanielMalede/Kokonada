'use strict';

const { cleanYouTubeArtist, parseYouTubeTitle } = require('../crossPlatform');

// Canonical track identity: every track resolves to one key so the same song is
// recognized across providers (Spotify vs YouTube), releases (remasters, radio
// edits) and metadata noise. ISRC wins when present; otherwise a normalized
// artist|title fingerprint. Remixes are deliberately NOT collapsed — a remix is
// a different song.

// Featured-artist decorations: "(feat. X)" / "[ft. X]" anywhere, or a bare
// "feat./ft./featuring …" tail. Bare "with" is never stripped ("Dancing With
// Myself" must survive).
const PAREN_FEAT = /[(\[]\s*(?:feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]/g;
const BARE_FEAT = /\s(?:feat\.?|ft\.?|featuring)\s.*$/;

// Release/upload noise in parentheses or brackets. Word-bounded so "(Alive)"
// is not eaten by "live". "remix" is intentionally absent.
const PAREN_NOISE =
  /[(\[][^)\]]*\b(?:remaster\w*|live|radio edit|lyric\w*|official|video|audio|visualizer|mono|stereo|deluxe|version|bonus|anniversary)\b[^)\]]*[)\]]/g;

// Spotify-style dash-suffixed descriptors: "Song - Remastered 2011", "Song - Radio Edit".
const DASH_NOISE =
  /\s+[-–—]\s+(?:\d{4}\s+)?(?:remaster\w*|radio edit|single version|album version|mono|stereo|bonus track|live\b.*|acoustic\b.*)(?:\s+\d{4})?\s*$/;

function _fold(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // Latin combining diacritics only (U+0300–U+036F)
    .normalize('NFC')      // re-compose so CJK voicing marks (e.g. ゼ) round-trip intact
    .toLowerCase();
}

// Apostrophes vanish ("don't" ≡ "dont"); all other punctuation becomes a space.
// Unicode-aware (\p{L}\p{N}) so Cyrillic/CJK/Arabic titles keep a real fingerprint
// instead of scrubbing to empty and falling back to per-provider ids.
function _scrub(value) {
  return value
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitle(title) {
  return _scrub(
    _fold(title)
      .replace(PAREN_FEAT, ' ')
      .replace(BARE_FEAT, ' ')
      .replace(PAREN_NOISE, ' ')
      .replace(DASH_NOISE, ' ')
  );
}

function normalizeArtist(artist) {
  return _scrub(_fold(artist).replace(PAREN_FEAT, ' ').replace(BARE_FEAT, ' '));
}

// Real ISRCs are exactly 12 chars: country (2 letters) + registrant (3 alphanumeric)
// + year (2 digits) + designation (5 digits). Anything else ("n/a", "TBD", objects)
// is provider junk — keying on it would collide unrelated tracks.
const ISRC_SHAPE = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;

function canonicalKey(track) {
  if (!track) return null;

  const isrc = String(track.isrc ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase();
  if (ISRC_SHAPE.test(isrc)) return `isrc:${isrc}`;

  let title = track.title ?? track.name;
  // A raw Spotify track names its artists in a list and has no `artist` string (BE-703): read the first, as the library copy
  // of the same song does, so two songs with one title by different artists are two songs.
  let artist = track.artist || (Array.isArray(track.artists) ? track.artists[0]?.name : undefined);
  if (String(track.provider ?? '').startsWith('youtube')) {
    ({ title, artist } = parseYouTubeTitle(title, cleanYouTubeArtist(artist)));
  }

  const normTitle = normalizeTitle(title);
  const normArtist = normalizeArtist(artist);
  if (normTitle || normArtist) return `at:${normArtist}|${normTitle}`;

  if (track.provider && track.id) return `${track.provider}:${track.id}`;
  return null;
}

// BE-703 compat. Until the fix a raw Spotify track was keyed without its artist (`at:|title`), and the serve ledger holds rows
// under that key for as long as its longest window (29 days). legacyKey is that old key, for a track whose key has changed.
// The ledger is read under both forms (isServed, legacyAliases + expandServed) so a song heard before is not heard again; a
// song of another artist with the same title is held back by the old row, as it was before the fix. Remove this after 29 days.
function legacyKey(track) {
  if (!track || track.artist || !Array.isArray(track.artists)) return null;
  const now = canonicalKey(track);
  const old = canonicalKey({ ...track, artists: undefined });
  return old && old !== now ? old : null;
}

function isServed(keys, track) {
  const legacy = legacyKey(track);
  return keys.has(canonicalKey(track)) || (legacy != null && keys.has(legacy));
}

// canonicalKey -> legacyKey for the tracks whose key has changed.
function legacyAliases(tracks = []) {
  const out = new Map();
  for (const t of tracks) {
    const legacy = legacyKey(t);
    if (legacy && t.canonicalKey) out.set(t.canonicalKey, legacy);
  }
  return out;
}

// A copy of a ledger answer (a Set of keys, or the exposure Map) in which each new key also holds what its old key held.
function expandServed(stored, aliases) {
  const out = stored instanceof Map ? new Map(stored) : new Set(stored);
  for (const [key, old] of aliases) {
    if (!stored.has(old)) continue;
    if (out instanceof Map) out.set(key, [...(out.get(key) ?? []), ...stored.get(old)]);
    else out.add(key);
  }
  return out;
}

function attachCanonicalKeys(tracks = []) {
  for (const track of tracks) {
    if (track) track.canonicalKey = canonicalKey(track);
  }
  return tracks;
}

module.exports = { canonicalKey, normalizeArtist, normalizeTitle, attachCanonicalKeys, legacyKey, isServed, legacyAliases, expandServed };
