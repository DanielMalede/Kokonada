'use strict';

const { buildTargets } = require('./targetsBuilder');
const { selectPlaylist, MIN_FILL } = require('../selection/pipeline');
const ledger = require('../ledger/serveLedger');
const { orderLine } = require('../set/lineOrder');
const { ARTIST_CAP_SET, spaceArtists, clearOfLast } = require('../selection/artistSpread');
const { CAP } = require('../discovery/varietyPlan');
const { canonicalKey, isServed } = require('../identity/trackIdentity');

// THE serving path (Phase 7 sealed the flip — the legacy mixer and its rollback
// flag are gone): full biosonic inputs → translate() targets → the selection
// pipeline. The biosonic-targets builder lives in targetsBuilder (model I/O) so the
// SAME band can be computed once and shared by discovery + the pipeline.

const PLAYLIST_SIZE = () => parseInt(process.env.PLAYLIST_SIZE || '50', 10);

// BE-661 · the one bounded discovery refresh. A listener with an EMPTY library draws every track from
// discovery, and the same taps give the same cached params and so the same candidates (geminiEngine's 24 h
// cache): once those sit in the serve window nothing is left, the L4 last resort replays FAMILIAR tracks
// only, and the third build came back empty. When selection is under MIN_FILL with no familiar track in it,
// ask the caller for fresh candidates ONCE, telling it the serve window so it can skip what that holds, and
// select again. The window is not lifted on this pass: whatever comes back is selected under it like any
// candidate. What happens when the refresh brings nothing new either is _replayIfStarved's (BE-930), below.
// Fail-open at every step: the first selection stands whenever the refresh or the second selection fails.
async function _refreshIfStarved({ first, refreshDiscovery, args, k, now, candidates = [] }) {
  // No port (an older caller): nothing to judge. (The handler passes one on every branch; on the heart-rate
  // branch its port is the per-user cache, which answers the same tracks, so the refresh adds none and stops.)
  if (typeof refreshDiscovery !== 'function') return first;
  const short = first.tracks.length < MIN_FILL(k) && !first.tracks.some((t) => !t?.isDiscovery);
  if (!short) return first;
  try {
    const excludeCanonicalKeys = await ledger.hardExcluded(args.userId, now, ...ledgerWaitOf(args));
    const fresh = await refreshDiscovery({ excludeCanonicalKeys });
    const known = new Set((args.discoveryTracks || []).filter(Boolean).map((t) => canonicalKey(t)));
    const added = [];
    for (const t of Array.isArray(fresh) ? fresh : []) {
      const key = t ? canonicalKey(t) : null;
      if (!key || known.has(key) || isServed(excludeCanonicalKeys, t)) continue;
      known.add(key);
      added.push(t);
    }
    const stats = { fetched: Array.isArray(fresh) ? fresh.length : 0, added: added.length };
    if (!added.length) return { ...first, telemetry: { ...first.telemetry, discoveryRefresh: stats } };
    candidates.push(...added);
    const second = await selectPlaylist({ ...args, discoveryTracks: [...(args.discoveryTracks || []), ...added] });
    const chosen = second.tracks.length > first.tracks.length ? second : first;
    return { ...chosen, telemetry: { ...chosen.telemetry, discoveryRefresh: stats } };
  } catch {
    return first; // a stalled or failed refresh is the first selection, never a failed generation
  }
}

// BE-930 (rehearsal R-7, the ruling: an old song beats an error screen). The library is empty for everyone, so once every candidate sits in the
// serve window the L4 last resort has nothing and the person read an error. When the selection is still under MIN_FILL after the refresh, and the
// pipeline says candidates are held back by the windows alone, select once more with `replayServed`: the unserved first, then the served, longest
// ago first, the set just played only to fill an answer of fewer than ten, the excluded styles and the per-artist cap held. No request is made: these are
// candidates already in hand. It only fills: a shorter answer than the one in hand, or any failure, leaves that one.
async function _replayIfStarved({ result, args, candidates, k, playingSong }) {
  if (!(result.telemetry?.held > 0) || result.tracks.length >= MIN_FILL(k)) return result;
  try {
    let playingId = null;
    try { playingId = (await playingSong?.()) ?? null; } catch (e) { console.warn(`[generate] the playing song could not be read: ${e?.message}`); }
    const again = await selectPlaylist({ ...args, discoveryTracks: candidates, replayServed: true, ...(playingId ? { playingId } : {}) });
    if (again.tracks.length <= result.tracks.length) return result;
    const refresh = result.telemetry?.discoveryRefresh;
    return refresh ? { ...again, telemetry: { ...again.telemetry, discoveryRefresh: refresh } } : again;
  } catch (e) {
    console.warn(`[selection] replay of served candidates failed: ${e.message}`);
    return result;
  }
}

// The arc and the line lay songs blind to their artists, so a set is spaced last: the songs nobody has heard first, then the replayed ones behind
// them, the joint included. The given order (oldest served first, among the replayed) stands among songs the limits treat alike.
// `closing` (BE-930) stays last whatever the limits would rather. The joint before it is parted inside the replayed songs (the fresh ones when no
// other is replayed), never by moving a replayed song among the unheard ones: where only an unheard song could part two, they stay together.
function _spaced(lined, replayed, cap, closing) {
  const old = new Set(replayed);
  const fresh = spaceArtists(lined.filter((t) => !old.has(t)), { cap });
  const rest = spaceArtists(lined.filter((t) => old.has(t) && t !== closing), { before: fresh, cap });
  if (!closing) return [...fresh, ...rest];
  return rest.length ? [...fresh, ...clearOfLast(rest, closing, fresh), closing] : [...clearOfLast(fresh, closing), closing];
}

// RA-329/330: the cap on the ledger's wait for the account's running writes, handed down only when the caller has a wall clock to keep. It is ONE
// DEADLINE (epoch ms), not a duration: a generation can wait three times (the first selection, this refresh's read, the second selection), and each
// wait is what is left of it at that moment.
const ledgerWaitOf = (args) => (Number.isFinite(args?.ledgerWaitUntil) ? [{ waitMaxMs: Math.max(0, args.ledgerWaitUntil - Date.now()) }] : []);

async function generateV2({
  userId,
  musicProfile = {},
  moodKey = null,
  provider = null,
  aiParams = {},
  discoveryTracks = [],
  live = {},
  targets = null,
  k = PLAYLIST_SIZE(),
  now = Date.now(),
  crossPlatform = false,
  refreshDiscovery = null,
  variety = null, // "כמה גיוון": the set's step; null (a request_playlist) is today's lambda
  reserve = 0, // BE-417: a set asks for the best songs not chosen, for a later press
  slope = null, // BE-815: { side, setLenMin } of a set that goes softer or livelier; read only when no song has features
  ledgerWaitUntil = null, // RA-329/330: the epoch ms by which every wait for the account's running ledger writes ends (null: the ledger's own ceiling)
  playingSong = null, // RA-10: resolves to the id of the song the live set is on, or null; asked only when songs are replayed
}) {
  // Use a precomputed band verbatim when the caller supplies one (band-aware
  // discovery threads the SAME object so discovery and the pipeline never drift);
  // otherwise compute it here (mood-fallback + legacy callers).
  const resolvedTargets = targets != null ? targets : await buildTargets({ userId, live, moodKey, now });
  const selectArgs = {
    userId, musicProfile, moodKey, provider, aiParams, targets: resolvedTargets, discoveryTracks, k, now, crossPlatform, variety, ...(reserve > 0 ? { reserve } : {}),
    ...(Number.isFinite(ledgerWaitUntil) ? { ledgerWaitUntil } : {}),
  };
  const first = await selectPlaylist(selectArgs);
  const candidates = [...discoveryTracks];
  const refreshed = await _refreshIfStarved({ first, refreshDiscovery, args: selectArgs, k, now, candidates });
  const { tracks: chosen, telemetry, gradients, reserve: held, closing = null } = await _replayIfStarved({ result: refreshed, args: selectArgs, candidates, k, playingSong });

  // planTrajectory lays the arc along measured energy; without features the songs know only their mood
  const lined = slope && telemetry?.featured === 0 ? orderLine(chosen, slope) : chosen;
  const tracks = variety == null ? lined : _spaced(lined, chosen.slice(chosen.length - (telemetry?.replayed ?? 0)), Math.min(CAP[variety] ?? Infinity, ARTIST_CAP_SET), closing);

  return {
    familiar:  tracks.filter(t => !t.isDiscovery),
    discovery: tracks.filter(t => t.isDiscovery),
    merged:    tracks,
    telemetry,
    // W4-013 (B7): the serve-time half of the overlay's write lane — §M.15's `∂` for each track
    // actually served, or NULL when the overlay is off. Threaded rather than recomputed because
    // the scorer's per-term values and the weight table in force both die with the request.
    gradients,
    targets: resolvedTargets,
    ...(held ? { reserve: held } : {}),
  };
}

module.exports = { generateV2, buildTargets };
