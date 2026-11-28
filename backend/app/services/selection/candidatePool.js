'use strict';

const { getRedis } = require('../../config/redis');
const { attachCanonicalKeys, canonicalKey } = require('../identity/trackIdentity');
const { applyRecencyDecay } = require('./affinity');
const { isSpotifyContent } = require('../../utils/spotifyContent');
const { isSpotifyTasteFree } = require('../musicProfileView');

// Identity trust boundary (shadow-audit): tracks from OUR library carry keys
// attached at profile build — fill only the missing ones (regex canonicalization
// is the pool's hottest cost under load). Anything external (discovery candidates,
// Redis-cached partitions) gets a FORCED recompute — forged keys never survive.
function _fillMissingKeys(tracks) {
  for (const track of tracks) {
    if (track && !track.canonicalKey) track.canonicalKey = canonicalKey(track);
  }
  return tracks;
}

// Mood-partitioned candidate pools. The library partition (exclude-genre filtered,
// affinity-capped) is cached per (user, mood) in Redis and invalidated by the
// profile's lastAnalyzed stamp, the view it was built from and POOL_SCHEMA; request-time discovery tracks are appended fresh.
// Canonical dedup happens HERE, at the pool boundary — root causes 2–4 die here.

const POOL_MAX = () => parseInt(process.env.SELECTION_POOL_MAX || '10000', 10);
const POOL_TTL_S = () => parseInt(process.env.SELECTION_POOL_TTL_S || String(12 * 3600), 10);

// The cached partition's schema version. A hit needs it, builtFrom and the entry's `view` to match.
// Bump it whenever what the partition is built FROM changes without a new lastAnalyzed. 2 = OPS-587:
// generation reads musicProfileView's Spotify-taste-free view, so no entry written before it (each
// built from the raw stored profile, with its Spotify rows) is ever served again. The key keeps its
// `pool:<userId>:` prefix, so userRedisPurge and invalidateUserPools still match every entry.
// `view` is there because a view keeps lastAnalyzed: builtFrom alone cannot tell a partition built
// from the view from one built from the raw profile it was made from (RA-1, PR #322).
const POOL_SCHEMA = 2;

const _poolKey = (userId, moodKey) => `pool:${userId}:${moodKey ?? 'none'}`;

function _genreExcluded(track, excludeSet) {
  return (track.genres || []).some(g => excludeSet.has(String(g).toLowerCase().trim()));
}

// Materialize a PLAIN track. A Mongoose subdocument (library loaded without .lean())
// spreads to its parent-proxy internals ($__/_doc/$__parent/__parentArray), not its
// real fields — and JSON.stringify over those recurses into the whole owner doc per
// track → 442MB heap OOM. toObject() strips the proxies; plain input just gets copied.
function _plainTrack(t) {
  return typeof t?.toObject === 'function' ? t.toObject() : { ...t };
}

// W4-010: recency decay is applied HERE, on the cache-MISS path, and only here. The
// partition is what both the affinity cap/sort and the scorer's taste term read, so decaying
// it once gives the whole selection path one consistent view of "how much does this user
// still care about this track". Applying it after the cache read instead would decay an
// already-decayed partition on every hit; applying it in the pipeline would leave the
// POOL_MAX cap ranking on stale evidence. The cached blob therefore holds decayed values —
// bounded staleness of one TTL (12h) against a 90-day time constant, i.e. <0.6%.
function _partitionLibrary(library, excludeGenres, now) {
  const excludeSet = new Set((excludeGenres || []).map(g => String(g).toLowerCase().trim()));
  return _fillMissingKeys(
    applyRecencyDecay(
      (library || [])
        .filter(t => t && !_genreExcluded(t, excludeSet))
        .map(_plainTrack),
      { now },
    )
      .sort((a, b) => (b.affinity ?? 0) - (a.affinity ?? 0))
      .slice(0, POOL_MAX())
  );
}

async function buildPool({ userId, musicProfile = {}, moodKey = null, excludeGenres = [], discoveryTracks = [], now = Date.now() }) {
  const builtFrom = musicProfile.lastAnalyzed ? new Date(musicProfile.lastAnalyzed).getTime() : 0;
  const view = isSpotifyTasteFree(musicProfile) ? 'spotifyTasteFree' : 'raw';
  const redis = getRedis();
  const key = _poolKey(userId, moodKey);

  let partition = null;
  if (redis) {
    try {
      const cached = await redis.get(key);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Identity is NEVER trusted from cache: recompute canonicalKeys so a
        // tampered/poisoned entry cannot smuggle forged keys past the ledger. Nor is a view's
        // content: the view's own library holds no Spotify row, so a hit gives it none either,
        // exactly what a miss would (OPS-587).
        if (parsed.v === POOL_SCHEMA && parsed.builtFrom === builtFrom && parsed.view === view) {
          const tracks = parsed.tracks || [];
          partition = attachCanonicalKeys(view === 'raw' ? tracks : tracks.filter((t) => t && !isSpotifyContent(t)));
        }
      }
    } catch { /* cache miss on any error */ }
  }

  if (!partition) {
    partition = _partitionLibrary(musicProfile.library, excludeGenres, now);
    if (redis) {
      redis.set(key, JSON.stringify({ v: POOL_SCHEMA, builtFrom, view, tracks: partition }), 'EX', POOL_TTL_S()).catch(() => {});
    }
  }

  // Discovery is external input — forged canonicalKeys are ALWAYS recomputed.
  const discovery = attachCanonicalKeys((discoveryTracks || []).filter(Boolean).map(t => ({ ...t, isDiscovery: true })));

  // Library first: a familiar copy owns the identity; provider duplicates collapse.
  const seen = new Set();
  const pool = [];
  for (const track of [...partition, ...discovery]) {
    const k = track.canonicalKey ?? `${track.provider}:${track.id}`;
    if (!k || seen.has(k)) continue;
    seen.add(k);
    pool.push(track);
  }
  return pool;
}

// Purge EVERY cached pool partition for a user (all moods). Called when the profile's
// provider mix changes (e.g. disconnecting YouTube) so the next generation can't serve
// stale, wrong-provider tracks from a pre-change cache before the rebuild's lastAnalyzed
// stamp would invalidate it. SCAN (non-blocking) to collect this user's keys, then DEL.
// No-op (returns 0) without Redis. Returns the number of keys removed.
async function invalidateUserPools(userId) {
  const redis = getRedis();
  if (!redis || !userId) return 0;
  const pattern = _poolKey(userId, '*');
  const keys = [];
  let cursor = '0';
  do {
    const [next, batch] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    cursor = next;
    if (batch?.length) keys.push(...batch);
  } while (cursor !== '0');
  if (keys.length) await redis.del(...keys);
  return keys.length;
}

module.exports = { buildPool, invalidateUserPools, POOL_SCHEMA };
