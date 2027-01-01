'use strict';

// BE-417 (amendment 1): the reserve. After a set starts, the songs of the mood one step softer and one step livelier are
// fetched, once, both sides, whatever the person's body says: nothing here reads a reading, a grant or an offer, so what
// Spotify is asked and when is the same with and without them (BE-231), and a press is answered from what is already held.
//
// At most one playlist search and one playlist read a side. It listens to set_playing, so it delays no ack and is outside
// the build's budget. A failure ends as a settled reserve with the sides it got. Only counts are logged.

const live = require('./liveStore');
const P = require('./params');
const setBus = require('./setBus');
const erasing = require('./erasing');
const { neighbourOf } = require('../moodDescriptors');
const { toDiscoveryQuery } = require('../discovery/discoveryQuery');
const { poolTrack, isNative } = require('./tailPool');
const { canonicalKey, isServed } = require('../identity/trackIdentity');
const { ARTIST_CAP_SET } = require('../selection/artistSpread');

const READ_LIMIT = 60; // the build's own page: one request either way

const inflight = new Set();

/* eslint-disable global-require */ // the engine, the provider and the models load only when a set starts
const engineOf = () => require('./setEngine');

async function stillLinked(uid) {
  return !!(await require('../../models/User').exists({ _id: uid, 'spotifyToken.blob': { $type: 'string' } }));
}

/** The sides still to be fetched: a neighbour exists, and the build brought no song of that side. */
function wantedSides(pool, plan) {
  if (pool.mode !== 'level' || process.env.VECTOR_DISCOVERY === 'true') return [];
  return [-1, 1]
    .filter((side) => !pool.tracks.some((t) => t.side === side))
    .map((side) => ({ side, ...neighbourOf(pool.moodKey, side, { styles: plan?.styles ?? [], excludeStyles: plan?.excludeStyles ?? [] }) }))
    .filter((s) => s.query);
}

async function fetchSides({ uid, setId, pool, sides, signal, got }) {
  const spotify = require('../spotify');
  const ledger = require('../ledger/serveLedger');
  if (pool.hasTaste && !spotify.artistTagsAvailable()) return; // as the build: untagged songs cannot be judged against a taste
  if (spotify.discoveryPaused()) return;
  const user = await require('../../models/User').findById(uid);
  if (!user) return;
  const token = await spotify.getValidToken(user);
  const [hard, mood] = await Promise.all([
    ledger.hardExcluded(uid).catch(() => new Set()),
    ledger.moodExcluded(uid, pool.moodKey).catch(() => new Set()),
  ]);
  const held = new Set(pool.tracks.map((t) => t.canonicalKey));
  const heldIds = new Set(pool.tracks.map((t) => t.uri));
  const go = async () => !signal.aborted && !spotify.discoveryPaused() && (await live.get(engineOf().keyOf.live(uid, setId)))?.status === 'playing';
  for (const { side, level, query } of sides) {
    if (!(await go())) return;
    const [playlist] = await spotify.searchVibePlaylists(token, toDiscoveryQuery({ playlist_queries: [query] }).playlist_queries, { signal });
    if (!playlist) continue;
    if (!(await go())) return;
    // The whole page: an artist's songs past the limit behind the others, so a side is not one artist's
    const found = await spotify.getVibePlaylistTracks(token, [playlist], { limit: READ_LIMIT, signal, artistCap: ARTIST_CAP_SET });
    if (signal.aborted) return;
    const kept = [];
    for (const raw of found) {
      if (kept.length >= P.TAIL_RESERVE_PER_SIDE) break;
      const t = { ...raw, provider: 'spotify' };
      const key = canonicalKey(t);
      if (!isNative(t) || !key || held.has(key) || heldIds.has(t.uri) || isServed(hard, t) || isServed(mood, t)) continue;
      held.add(key);
      heldIds.add(t.uri);
      kept.push(poolTrack(t, { ...t, canonicalKey: key, genres: [], isDiscovery: true, level, side }));
    }
    got.push(...kept);
  }
}

async function run({ userId, setId, plan }) {
  const uid = String(userId);
  const engine = engineOf();
  const pool = await live.get(engine.keyOf.livePool(uid, setId));
  if (!pool) return;
  const s = await live.get(engine.keyOf.live(uid, setId));
  const sides = s?.provider === 'spotify' ? wantedSides(pool, plan) : [];
  if (!(await engine.claimReserve(uid, setId))) return; // one fetch a set, on whichever server; not tried again
  const got = [];
  const abort = new AbortController();
  let timer;
  try {
    if (sides.length) {
      const work = fetchSides({ uid, setId, pool, sides, signal: abort.signal, got });
      work.catch(() => {}); // it may still fail after the cut
      await Promise.race([work, new Promise((resolve) => { timer = setTimeout(resolve, P.TAIL_RESERVE_BUDGET_MS); })]);
    }
  } catch (err) {
    console.warn(`[tailReserve] stopped code=${typeof err?.code === 'string' && /^[A-Za-z_]+$/.test(err.code) ? err.code : 'error'}`);
  } finally {
    clearTimeout(timer);
    abort.abort();
  }
  const songs = got.slice();
  if (songs.length && !(await erasing.isErasing(uid)) && (await stillLinked(uid))) await engine.storeReserve(uid, setId, songs);
  await engine.landReserve(uid, setId);
  if (sides.length) console.log(`[tailReserve] sides=${sides.length} softer=${songs.filter((t) => t.side < 0).length} livelier=${songs.filter((t) => t.side > 0).length}`);
}
/* eslint-enable global-require */

function onPlaying(e) {
  const p = run(e);
  inflight.add(p);
  p.finally(() => inflight.delete(p)).catch(() => {});
  return p;
}

let installed = false;
function install() {
  if (installed) return;
  installed = true;
  setBus.on(setBus.EVENTS.SET_PLAYING, onPlaying);
}

module.exports = { install, wantedSides, _drain: () => Promise.all([...inflight]) };
