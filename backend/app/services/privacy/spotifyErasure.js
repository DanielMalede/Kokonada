'use strict';

// Spotify disconnect erasure (HX-2 M5/M6). Spotify Developer Terms V.8 and Appendix A §5.b/§5.c:
// when a user disconnects, what we derived from their Spotify account is deleted within 5 days.
// The in-app confirm copy promises "your Spotify connection, the music profile built from it, and
// the Spotify tracks listed in History" — every clause maps to a step below, and the copy must
// change if a step ever stops being delivered.
//
// Scope is ONE user and ONE provider: a YouTube session, a YouTube pool row and every other user
// are untouched. Kokonada's own record of each moment (mood, taps, activity, skips) stays.
//
// Global corpora (TrackCatalog / TrackEmbedding / AudioFeature) are not per-user and refuse Spotify
// Content at their write paths; spotifyLeakMonitor counts them (ADR 0011). Not erased here.

const mongoose = require('mongoose');
const User = require('../../models/User');
const PlaylistSession = require('../../models/PlaylistSession');
const ServeEvent = require('../../models/ServeEvent');
const MusicProfile = require('../../models/MusicProfile');
const UnclassifiedTrack = require('../../models/UnclassifiedTrack');
const MomentTracks = require('../../models/MomentTracks');
const { purgeUserKeysStrict } = require('../../utils/userRedisPurge');
const { purgeProviderData, HOLDS_PROVIDER_CONTENT } = require('./providerContentErasure');

const SWEEP_BATCH = () => Number(process.env.SPOTIFY_ERASURE_SWEEP_BATCH) || 200;

// Run every step even when one fails — a partial purge still removes what it can — then fail
// loudly so the caller never reports success over stranded data. Only a FULL purge closes the
// owed-erasure record (and drops the session playlist ID a pre-HX-2 disconnect left behind); a
// user who reconnected in the meantime is not touched by that write. Logs are COUNTS only (M10):
// no title, artist, ID, URI, or user reference.
// `profile`: 'whole' (the in-app Disconnect — the copy and the declarations say the whole profile
// goes; YouTube is sealed in code and imports nothing, DEC-122) or 'spotify-derived' (the daily
// sweep — a profile the user has since built from YouTube alone holds nothing of Spotify's and is
// kept; M2). A profile counts as Spotify-derived while it has a Spotify library row or Spotify
// artist IDs.
const SPOTIFY_DERIVED_PROFILE = Object.freeze({ $or: [{ 'library.provider': 'spotify' }, { 'knownArtistIds.0': { $exists: true } }] });

// The unlink write, shared by the in-app Disconnect (integrationsController.spotifyDisconnect) and a
// confirmed revocation (services/privacy/spotifyRevocation.js), so both end in the same User state: the
// token, scopes, provider and session playlist go, the owed erasure is recorded in the same write, and
// a revocation marker has nothing left to watch.
function spotifyUnlinkFields(now = new Date()) {
  return {
    musicProvider: null,
    spotifyToken: null,
    spotifyScopes: '',
    spotifySessionPlaylistId: null,
    spotifyErasurePendingAt: now,
    spotifyRevocationSuspectedAt: null,
    spotifyRevocationErasedAt: null, // only a confirmed revocation sets it (spotifyRevocation.js)
    spotifyLinkedAt: null, // BE-865: the link's time goes with the link
  };
}

// RA-1 (#379): a set that plays on Spotify cannot go on once Spotify is unlinked. It ends through the set engine's
// server-end path (S-08 `session_revoked`: the provider session is gone), told to the user's v3 sockets; a set on
// another provider plays on (RA-18). The pending set of a Spotify build holds Spotify track data, so it is dropped
// (SEC-379-R3-1). The Redis purge below never sweeps a set's keys (they are account-only in the registry).
// Best-effort: ending a set is not an erasure step, so its failure is one fixed line (no id, no message) and the
// purge carries on. BE-879: the Spotify songs held for it are one, so when those could not be dropped either this throws,
// after every other step has had its turn (purgeSpotifyData), and the erasure stays owed for the sweep.
async function endPlayingSets(userId) {
  // Only an account id (an ObjectId) can have a set; anything else has none to end.
  if (!/^[0-9a-fA-F]{24}$/.test(String(userId))) return;
  try {
    // Lazy: the set engine loads the set's repositories and the ledger only when a set may be playing.
    const setEngine = require('../set/setEngine');
    const { collectingNotifier } = require('../set/notify');
    const n = collectingNotifier(userId);
    await setEngine.endUserSets({ userId, reason: 'session_revoked', notify: n.notify, provider: 'spotify' });
    await n.settle();
    await setEngine.dropPendingSet({ userId, provider: 'spotify' });
  } catch (err) {
    console.error(`[spotifyErasure] set end failed (${typeof err?.name === 'string' && /^[A-Za-z]+$/.test(err.name) ? err.name : 'Error'})`);
    // BE-417: a set that could not be ended still loses the Spotify songs held for a press, now.
    await require('../set/setEngine').dropPools({ userId, provider: 'spotify' });
  }
}

// BE-570: one account's id, as an ObjectId, or a throw before anything is written. An id shaped like a query
// (`{ $ne: null }`) would otherwise reach every user's rows in each step below; undefined, null and '' are refused too.
function accountId(userId) {
  const s = userId instanceof mongoose.Types.ObjectId ? String(userId) : userId;
  if (typeof s !== 'string' || !/^[0-9a-fA-F]{24}$/.test(s)) throw new Error('purgeSpotifyData: not a user id');
  return new mongoose.Types.ObjectId(s);
}

async function purgeSpotifyData(rawUserId, { profile = 'whole' } = {}) {
  const userId = accountId(rawUserId);
  const poolsKept = await endPlayingSets(userId).then(() => false, () => true);
  const profileFilter = profile === 'spotify-derived' ? { userId, ...SPOTIFY_DERIVED_PROFILE } : { userId };
  const steps = [
    ['sessions', () => purgeProviderData(userId, 'spotify')],
    ['serveEvents', async () => (await ServeEvent.deleteMany({ userId }))?.deletedCount ?? 0],
    ['profiles', async () => (await MusicProfile.deleteOne(profileFilter))?.deletedCount ?? 0],
    ['unclassified', async () => (await UnclassifiedTrack.deleteMany({ userId, 'track.provider': 'spotify' }))?.deletedCount ?? 0],
    // BE-560: the tracks listed in History ("the Spotify tracks listed in History" of the confirm copy). Only the track
    // list goes; the Moment and its rows are Kokonada's own record and stay.
    ['momentTracks', async () => (await MomentTracks.deleteMany({ userId, provider: 'spotify' }))?.deletedCount ?? 0],
    ['redisKeys', () => purgeUserKeysStrict(userId, { scope: 'spotify' })],
  ];

  const settled = await Promise.allSettled(steps.map(([, run]) => run()));
  const counts = {};
  const failed = [];
  settled.forEach((s, i) => {
    const [name] = steps[i];
    if (s.status === 'fulfilled') counts[name] = s.value ?? 0;
    else { counts[name] = 0; failed.push(`${name}:${s.reason?.name || 'Error'}`); }
  });
  if (poolsKept) failed.push('setPools:Error'); // BE-879

  console.log(`[spotifyErasure] ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  if (failed.length) {
    throw new Error(`spotify erasure incomplete — ${failed.length} step(s) failed (${failed.join(', ')})`);
  }
  await User.updateOne(
    { _id: userId, spotifyToken: null },
    { $set: { spotifySessionPlaylistId: null, spotifyErasurePendingAt: null } },
  );
  return counts;
}

// Users who owe a Spotify erasure: (1) a disconnect whose purge did not finish (the record), and
// (2) anyone no longer linked to Spotify who still holds Spotify-derived rows — a disconnect made
// before HX-2, or a write that landed after the purge.
async function _usersOwingErasure(limit) {
  const owed = await User.find({ spotifyErasurePendingAt: { $ne: null } }).select('_id').limit(limit).lean();
  const holders = [
    ...await PlaylistSession.distinct('userId', { musicProvider: 'spotify', ...HOLDS_PROVIDER_CONTENT }),
    ...await MusicProfile.distinct('userId', { 'library.provider': 'spotify' }),
    ...await UnclassifiedTrack.distinct('userId', { 'track.provider': 'spotify' }),
    ...await MomentTracks.distinct('userId', { provider: 'spotify' }),
  ];
  const unlinked = await User.find({
    spotifyToken: null,
    $or: [{ _id: { $in: holders } }, { spotifySessionPlaylistId: { $ne: null } }],
  }).select('_id').limit(limit).lean();
  return [...new Set([...owed, ...unlinked].map((u) => String(u._id)))].slice(0, limit);
}

// The M6 retry, run daily by sessionTrim: every owed erasure is finished within days, with no user
// action. A reconnect finishes an owed erasure before it stores its token (settleSpotifyBeforeLink,
// BE-064), so a linked user who still carries an owed record is not expected here. If one is found
// (the record was set while the link stood), only the record is cleared, the current link's data is
// kept, and anything older is still bounded by the 29-day clocks. One user's failure never stops the
// rest; it stays owed and is retried on the next run.
async function sweepOwedSpotifyErasures() {
  let erased = 0;
  let failed = 0;
  for (const id of await _usersOwingErasure(SWEEP_BATCH())) {
    const user = await User.findById(id).select('spotifyToken spotifyErasurePendingAt').lean();
    if (!user) continue;
    if (user.spotifyToken?.blob) {
      if (user.spotifyErasurePendingAt) await User.updateOne({ _id: id }, { $set: { spotifyErasurePendingAt: null } });
      continue;
    }
    try {
      await purgeSpotifyData(id, { profile: 'spotify-derived' });
      erased += 1;
    } catch {
      failed += 1; // purgeSpotifyData already logged which steps failed, by name
    }
  }
  return { count: erased, failed };
}

// BE-053 S5 / BE-064 — purge before link (the owner, 2026-12-09, F5). Called by the OAuth callback
// before it stores a new Spotify token. A user with a revocation marker or an owed erasure is unlinked
// (the Disconnect's own write; for an owed erasure the token is already gone) and purged in full, so
// nothing derived from the old grant survives into the new link, and the sweep can no longer mistake
// the new link for a cancelled erasure. A purge that throws propagates: the caller stores no token,
// and the erasure stays owed (spotifyErasurePendingAt) for the daily sweep. A clean user is untouched.
async function settleSpotifyBeforeLink(userId) {
  const user = await User.findById(userId).select('spotifyErasurePendingAt spotifyRevocationSuspectedAt').lean();
  if (!user || (!user.spotifyErasurePendingAt && !user.spotifyRevocationSuspectedAt)) return { settled: false };
  await User.updateOne({ _id: userId }, { $set: spotifyUnlinkFields(user.spotifyErasurePendingAt || new Date()) });
  const counts = await purgeSpotifyData(userId);
  return { settled: true, counts };
}

module.exports = { purgeSpotifyData, sweepOwedSpotifyErasures, spotifyUnlinkFields, settleSpotifyBeforeLink };
