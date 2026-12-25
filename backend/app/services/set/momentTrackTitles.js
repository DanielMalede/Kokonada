'use strict';

// BE-722 · H-12: what played in a moment, with titles. A moment keeps Spotify track IDs only (owner ruling
// 2026-12-22, BE-571; Spotify Developer Terms IV.3.1.1), so the title, the artists and the cover are asked of Spotify
// when someone looks, with the user's own token, through the one client in services/spotify.js (its token refresh, its
// shared 429 pause, its 24 h clamp, its once-per-status rejection log). One GET /tracks/{id} per distinct track (the
// batch GET /tracks is gone since February 2026), at most CONCURRENCY at a time, at most PAGE_MAX tracks a call.
//
// NOTHING of the answer is stored: no Mongo write, no cache of any kind, no Redis key that holds a track, a title or a cover
// (BE-783: the two limits are Redis counters of tracks and a pause, under a keyed pseudonym, living at most a minute). The answer is built for this response and
// is gone with it (the app holds it in memory while the sheet is open). A cache would add a second place that holds
// Spotify Content, which the disconnect, withdrawal and deletion erasures would have to reach; the cost of going
// without is at most PAGE_MAX requests per look at one moment. NOTHING of the answer is logged: no title, artist,
// cover, track id or moment id. The only log line on this path is the client's own "[spotify] <template> rejected
// with <status>", once per status.

const spotify = require('../spotify');

const PAGE_DEFAULT = 20; // Spotify's design guidelines: at most 20 items per content set until Spotify answers (MB-519)
const PAGE_MAX = 50;
const CONCURRENCY = 4;
// BE-748 (RA-209): one deadline for the whole lookup, the retry after a 401 included. Without it a Spotify that takes
// requests and never answers costs each worker one 8 s timeout per track: 50 tracks about 104 s. At the deadline the
// requests still open are cancelled and what was answered is returned (complete: false); with nothing answered it is
// SPOTIFY_UNAVAILABLE.
const DEADLINE_MS = 12_000;
// RA-312: the token refresh (and a second one after a 401) is not a request of runAll, so its wait is not under runAll's
// deadline: a token endpoint that never answers would cost its own timeout twice before any request. The whole lookup is
// raced against one timer that ends it a moment after the deadline (runAll itself ends at the deadline, so a partial answer
// is never cut short by this one).
const DEADLINE_GRACE_MS = 500;
const limits = require('./titlesLimits');
const ID_RE = /^[A-Za-z0-9]{22}$/;

// BE-747 (RA-210): a user's looks are budgeted in TRACKS, not in looks: 20 looks of 50 would be 1000 requests on the
// app's shared Development Mode budget. Only the tracks that would be asked count: a repeated id and a bad id cost nothing, and a
// refused look consumes nothing. BE-783: the count and the Spotify pause are shared by every server (services/set/titlesLimits.js,
// which also says which way each fails when Redis is away); the route's own per-user limiter bounds looks.
const BUDGET_TRACKS = limits.BUDGET_TRACKS;
const _resetBudget = limits._reset;

/** A closed failure: `closed` is the code on the wire; `retryAfterSec` only for SPOTIFY_BUSY. */
const closedError = (closed, retryAfterSec = null) => Object.assign(new Error(closed), { closed, retryAfterSec });

const emptyEntry = (id) => ({ id, title: null, artists: [], uri: ID_RE.test(id) ? `spotify:track:${id}` : null, art: null });

/**
 * @param {object} user the full User document (it holds the Spotify token)
 * @param {string[]} ids the moment's stored track ids for this page, in order
 * @returns {Promise<{ tracks: object[], complete: boolean, retryAfterSec: number|null }>}
 * @throws a closedError: SPOTIFY_NOT_CONNECTED, RECONNECT_REQUIRED, SPOTIFY_REFUSED, SPOTIFY_BUSY, SPOTIFY_UNAVAILABLE, RATE_LIMITED
 */
async function fetchTitles(user, ids) {
  const list = Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  const wanted = [...new Set(list.filter((id) => ID_RE.test(id)))];
  if (wanted.length === 0) return { tracks: list.map(emptyEntry), complete: true, retryAfterSec: null };
  const paused = Math.max(spotify.titlesPauseRemainingMs(), await limits.sharedPauseRemainingMs());
  if (paused > 0) throw closedError('SPOTIFY_BUSY', Math.max(1, Math.ceil(paused / 1000)));
  const taken = await limits.takeBudget(String(user?._id ?? ''), wanted.length);
  if (!taken.ok) throw closedError('RATE_LIMITED', taken.retryAfterSec);

  const startedAt = Date.now();
  let run;
  let overall;
  try {
    const work = spotify.withFreshToken(user, (token) => runAll(token, wanted, Math.max(1, DEADLINE_MS - (Date.now() - startedAt))));
    work.catch(() => {}); // when the timer wins, a late failure of the abandoned work is not an unhandled rejection
    const cutOff = new Promise((_resolve, reject) => { overall = setTimeout(() => reject(closedError('SPOTIFY_UNAVAILABLE')), DEADLINE_MS + DEADLINE_GRACE_MS); });
    run = await Promise.race([work, cutOff]);
  } catch (err) {
    throw classify(err);
  } finally {
    clearTimeout(overall);
  }
  const { answers, failed, rateLimited, refused, timedOut } = run;
  if (rateLimited) await limits.sharePause(rateLimited.sec * 1000); // every server holds the title lookup for the Retry-After
  const answered = [...answers.values()].some((a) => a.title !== null);
  if (!answered && refused) throw closedError('SPOTIFY_REFUSED');
  if (!answered && rateLimited) throw closedError('SPOTIFY_BUSY', rateLimited.sec);
  if (!answered && ((failed > 0 && failed === wanted.length) || timedOut)) throw closedError('SPOTIFY_UNAVAILABLE');
  const tracks = list.map((id) => answers.get(id) ?? emptyEntry(id));
  const complete = failed === 0 && !rateLimited && !refused && !timedOut && wanted.every((id) => answers.has(id));
  return { tracks, complete, retryAfterSec: rateLimited ? rateLimited.sec : null };
}

// One pass over the ids with CONCURRENCY workers. A 401 (an expired token) is rethrown for withFreshToken's one
// refresh and retry; a 403 or a 429 stops every worker from starting another request; a 404 is a definite "gone".
async function runAll(token, ids, budgetMs) {
  const answers = new Map();
  const state = { failed: 0, rateLimited: null, refused: false, unauthorized: null, timedOut: false };
  const cancel = new AbortController();
  let next = 0;
  const stopped = () => state.refused || state.rateLimited || state.unauthorized || state.timedOut;
  const worker = async () => {
    while (next < ids.length && !stopped()) {
      const id = ids[next]; next += 1;
      try {
        const got = (await spotify.getTrackById(token, id, { signal: cancel.signal })) ?? emptyEntry(id);
        if (!state.timedOut) answers.set(id, got);
      } catch (err) {
        if (state.timedOut) return; // cancelled by the deadline: nothing more is counted
        const status = err?.response?.status;
        if (err?.code === 'spotify_rate_limited') state.rateLimited = { sec: Math.max(1, Math.ceil((err.retryAfterMs ?? 1000) / 1000)) };
        else if (status === 401) state.unauthorized = err;
        else if (status === 403) state.refused = true;
        else state.failed += 1; // a 5xx, a timeout, a network error: this track stays unnamed
      }
    }
  };
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(() => { state.timedOut = true; cancel.abort(); resolve(); }, budgetMs);
  });
  try {
    await Promise.race([Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker)), deadline]);
  } finally {
    clearTimeout(timer);
  }
  if (state.unauthorized && !state.timedOut) throw state.unauthorized;
  return { answers: new Map(answers), ...state }; // a copy: a request that lands after the deadline changes nothing
}

function classify(err) {
  if (err?.closed) return err;
  if (err?.code === 'spotify_not_connected') return closedError('SPOTIFY_NOT_CONNECTED');
  if (err?.code === 'reconnect_required') return closedError('RECONNECT_REQUIRED');
  if (err?.code === 'insufficient_scope' || err?.code === 'endpoint_rejected') return closedError('SPOTIFY_REFUSED');
  if (err?.response?.status === 401) return closedError('RECONNECT_REQUIRED');
  return closedError('SPOTIFY_UNAVAILABLE');
}

module.exports = { fetchTitles, PAGE_DEFAULT, PAGE_MAX, CONCURRENCY, DEADLINE_MS, DEADLINE_GRACE_MS, BUDGET_TRACKS, _resetBudget };
