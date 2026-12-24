'use strict';

// BE-722 · H-12: what played in a moment, with titles. A moment keeps Spotify track IDs only (owner ruling
// 2026-12-22, BE-571; Spotify Developer Terms IV.3.1.1), so the title, the artists and the cover are asked of Spotify
// when someone looks, with the user's own token, through the one client in services/spotify.js (its token refresh, its
// shared 429 pause, its 24 h clamp, its once-per-status rejection log). One GET /tracks/{id} per distinct track (the
// batch GET /tracks is gone since February 2026), at most CONCURRENCY at a time, at most PAGE_MAX tracks a call.
//
// NOTHING is stored: no Mongo write, no Redis key, no cache of any kind. The answer is built for this response and
// is gone with it (the app holds it in memory while the sheet is open). A cache would add a second place that holds
// Spotify Content, which the disconnect, withdrawal and deletion erasures would have to reach; the cost of going
// without is at most PAGE_MAX requests per look at one moment. NOTHING of the answer is logged: no title, artist,
// cover, track id or moment id. The only log line on this path is the client's own "[spotify] <template> rejected
// with <status>", once per status.

const spotify = require('../spotify');

const PAGE_DEFAULT = 20; // Spotify's design guidelines: at most 20 items per content set until Spotify answers (MB-519)
const PAGE_MAX = 50;
const CONCURRENCY = 4;
const ID_RE = /^[A-Za-z0-9]{22}$/;

/** A closed failure: `closed` is the code on the wire; `retryAfterSec` only for SPOTIFY_BUSY. */
const closedError = (closed, retryAfterSec = null) => Object.assign(new Error(closed), { closed, retryAfterSec });

const emptyEntry = (id) => ({ id, title: null, artists: [], uri: ID_RE.test(id) ? `spotify:track:${id}` : null, art: null });

/**
 * @param {object} user the full User document (it holds the Spotify token)
 * @param {string[]} ids the moment's stored track ids for this page, in order
 * @returns {Promise<{ tracks: object[], complete: boolean, retryAfterSec: number|null }>}
 * @throws a closedError: SPOTIFY_NOT_CONNECTED, RECONNECT_REQUIRED, SPOTIFY_REFUSED, SPOTIFY_BUSY, SPOTIFY_UNAVAILABLE
 */
async function fetchTitles(user, ids) {
  const list = Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  const wanted = [...new Set(list.filter((id) => ID_RE.test(id)))];
  if (wanted.length === 0) return { tracks: list.map(emptyEntry), complete: true, retryAfterSec: null };
  if (spotify.searchPaused()) throw closedError('SPOTIFY_BUSY', Math.max(1, Math.ceil(spotify.searchPauseRemainingMs() / 1000)));

  let run;
  try {
    run = await spotify.withFreshToken(user, (token) => runAll(token, wanted));
  } catch (err) {
    throw classify(err);
  }
  const { answers, failed, rateLimited, refused } = run;
  const answered = [...answers.values()].some((a) => a.title !== null);
  if (!answered && refused) throw closedError('SPOTIFY_REFUSED');
  if (!answered && rateLimited) throw closedError('SPOTIFY_BUSY', rateLimited.sec);
  if (!answered && failed > 0 && failed === wanted.length) throw closedError('SPOTIFY_UNAVAILABLE');
  const tracks = list.map((id) => answers.get(id) ?? emptyEntry(id));
  const complete = failed === 0 && !rateLimited && !refused && wanted.every((id) => answers.has(id));
  return { tracks, complete, retryAfterSec: rateLimited ? rateLimited.sec : null };
}

// One pass over the ids with CONCURRENCY workers. A 401 (an expired token) is rethrown for withFreshToken's one
// refresh and retry; a 403 or a 429 stops every worker from starting another request; a 404 is a definite "gone".
async function runAll(token, ids) {
  const answers = new Map();
  const state = { failed: 0, rateLimited: null, refused: false, unauthorized: null };
  let next = 0;
  const stopped = () => state.refused || state.rateLimited || state.unauthorized;
  const worker = async () => {
    while (next < ids.length && !stopped()) {
      const id = ids[next]; next += 1;
      try {
        answers.set(id, (await spotify.getTrackById(token, id)) ?? emptyEntry(id));
      } catch (err) {
        const status = err?.response?.status;
        if (err?.code === 'spotify_rate_limited') state.rateLimited = { sec: Math.max(1, Math.ceil((err.retryAfterMs ?? 1000) / 1000)) };
        else if (status === 401) state.unauthorized = err;
        else if (status === 403) state.refused = true;
        else state.failed += 1; // a 5xx, a timeout, a network error: this track stays unnamed
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));
  if (state.unauthorized) throw state.unauthorized;
  return { answers, ...state };
}

function classify(err) {
  if (err?.closed) return err;
  if (err?.code === 'spotify_not_connected') return closedError('SPOTIFY_NOT_CONNECTED');
  if (err?.code === 'reconnect_required') return closedError('RECONNECT_REQUIRED');
  if (err?.code === 'insufficient_scope' || err?.code === 'endpoint_rejected') return closedError('SPOTIFY_REFUSED');
  if (err?.response?.status === 401) return closedError('RECONNECT_REQUIRED');
  return closedError('SPOTIFY_UNAVAILABLE');
}

module.exports = { fetchTitles, PAGE_DEFAULT, PAGE_MAX, CONCURRENCY };
