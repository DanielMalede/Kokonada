'use strict';

// "כמה גיוון" on the Spotify path (VECTOR_DISCOVERY off). That path has no audio features: what the listener hears is
// decided by WHICH candidates come back. Today a pass searches every playlist query, reads the first playlist (about 60
// tracks of one mood and one hand), and tops up from genre search only when that falls short; so a step that only
// re-weighted the final pick changed nothing (the pool was the same). The five steps instead change what is asked for
// and how the answers are ordered and dropped, inside today's request budget:
//
//   very_close  one playlist query, the first playlist read in full (what today reads); one genre
//   close       the same single read; two genres
//   middle      today, exactly (no plan)
//   varied      two queries (two different hands), two reads taken in turn; at most 3 per artist; four genres
//   very_varied two queries, three reads taken in turn; at most 2 per artist; five genres
//
// The close steps cannot be narrower than today on this path: today's pass already reads the narrowest source there is, one
// playlist, so below middle only the genre top-up (rare) narrows. The range of the control on this path is today and wider.
//
// Budget: searches + reads never exceed what today's pass spends when its first playlist is long enough (the queries'
// count + 1), and a genre top-up always spends the same six pages of ten whatever the number of genres (today's three
// genres take 2 + 2 + 2). Nothing about the person is added: the genres added come from the mood's own allow list (or,
// when the person locked styles, only from those styles), and a style the person excluded is neither added nor kept.

const { toDiscoveryQuery } = require('./discoveryQuery');
const { styleKeys, textNamesStyle } = require('./styleWords');

const MAX_ARTISTS = 50; // spotify.getArtistsGenres' batch
const PAGE = 10; // Spotify's search page since February 2026
const DEFAULT_LIMIT = 60;
const SEED_COUNT = Object.freeze({ very_close: 1, close: 2, varied: 4, very_varied: 5 });
const CAP = Object.freeze({ very_close: Infinity, close: Infinity, varied: 3, very_varied: 2 });

const lower = (v) => String(v).toLowerCase().trim();
const words = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x.trim()).map(lower) : []);

const split = (total, n) => Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));

/**
 * What a step spends of today's request budget, or null for today itself (null, `middle`, anything unknown).
 * `slope` (BE-815, a set that goes softer or livelier): the start's mood and the end's need a search and a read each, at every step,
 * middle included; the widest step reads one more playlist of the start. `retries`: what today's ceiling leaves for the start's
 * second words, when its first find no playlist.
 * @returns {null | { variety: string, searches: number, reads: number, retries?: number, spread: boolean, cap: number, seeds: number | null }}
 */
function planFor(variety, query, { slope = false } = {}) {
  if (slope && (query?.playlist_queries ?? []).length > 0) {
    const ceiling = query.playlist_queries.length + 1;
    const reads = variety === 'very_varied' && ceiling >= 5 ? 3 : 2;
    const retries = Math.max(0, Math.min(1, ceiling - 2 - reads));
    return { variety, searches: 2, reads, retries, spread: true, cap: CAP[variety] ?? Infinity, seeds: SEED_COUNT[variety] ?? null };
  }
  if (!Object.hasOwn(SEED_COUNT, variety)) return null;
  const q = (query?.playlist_queries ?? []).length;
  const budget = q === 0 ? 0 : q + 1; // today: q searches and one read
  const searches = Math.min(variety === 'varied' || variety === 'very_varied' ? 2 : 1, q);
  const wantReads = { very_close: 1, close: 1, varied: 2, very_varied: 3 }[variety];
  const reads = q === 0 ? 0 : Math.max(1, Math.min(wantReads, budget - searches));
  return { variety, searches, reads, spread: variety === 'varied' || variety === 'very_varied', cap: CAP[variety], seeds: SEED_COUNT[variety] };
}

/**
 * The genre top-up as a fixed number of pages: ceil(limit / 10) pages of ten, shared out over the genres (the first, the
 * most relevant, takes the odd page). One genre reads six pages deep, five genres read one or two pages each.
 */
function genreQuotas(genreCount, limit = DEFAULT_LIMIT) {
  if (!(genreCount > 0)) return [];
  const pages = Math.ceil(limit / PAGE);
  return split(pages, genreCount).map((p) => p * PAGE);
}

/**
 * The query a step sends: fewer seed genres for the close steps, more (from the allowed ones) for the varied steps. The
 * playlist queries and mood words are the query's own and never change.
 * @param query   the DiscoveryQuery the generation built
 * @param opts    { variety, params, styles, excludeStyles, styleWords }  `params` is read for its allow_genres and
 *                exclude_genres only; `styles` / `excludeStyles` are the plan's closed style keys, `styleWords` maps them to genre words
 */
function shapeQuery(query, { variety, params = {}, styles = [], excludeStyles = [], styleWords = {} } = {}) {
  if (!Object.hasOwn(SEED_COUNT, variety)) return query;
  const n = SEED_COUNT[variety];
  const wordOf = (key) => (Object.hasOwn(styleWords, key) ? lower(styleWords[key]) : null);
  const excluded = new Set([...words(params.exclude_genres), ...(Array.isArray(excludeStyles) ? excludeStyles : []).map(wordOf).filter(Boolean)]);
  const locked = [...new Set((Array.isArray(styles) ? styles : []).map(wordOf).filter((w) => w && !excluded.has(w)))];
  // BE-835: an excluded style is met by its word inside a seed too ("heavy metal" is metal), as it is in the songs that come back.
  const excludedKeys = styleKeys(excludeStyles);
  const namesExcluded = (g) => excludedKeys.length > 0 && textNamesStyle(g, excludedKeys);

  // The styles the person chose lead the seeds at every step, also when the mood's own seeds hold none of them; so the narrowest step
  // keeps the first chosen style rather than the mood's first genre.
  let seeds = [...query.seed_genres].filter((g) => !excluded.has(lower(g)) && !namesExcluded(g));
  if (locked.length) seeds = [...locked, ...seeds.filter((g) => !locked.includes(lower(g)))];
  if (seeds.length < n) {
    const pool = (locked.length ? locked : words(params.allow_genres)).filter((g) => !excluded.has(g) && !namesExcluded(g));
    const have = new Set(seeds.map(lower));
    for (const g of pool) {
      if (seeds.length >= n) break;
      if (!have.has(g)) { seeds.push(g); have.add(g); }
    }
  }
  return toDiscoveryQuery({ seed_genres: seeds.slice(0, n), mood_keywords: query.mood_keywords, playlist_queries: query.playlist_queries });
}

const artistKeyOf = (t) => t?.artists?.[0]?.id ?? t?.artists?.[0]?.name ?? null;

/**
 * The lists the reads returned, as one candidate list: in turn from each list when the plan spreads (so the head mixes
 * the hands), else one after the other; a track once; an artist's tracks past the cap moved behind the rest, never
 * dropped while there is room; cut to `limit`.
 */
function shapePool(lists, plan, limit = DEFAULT_LIMIT) {
  const sources = (lists ?? []).map((l) => (Array.isArray(l) ? l : []));
  const ordered = [];
  if (plan.spread) {
    for (let i = 0; sources.some((s) => i < s.length); i++) for (const s of sources) if (i < s.length) ordered.push(s[i]);
  } else {
    for (const s of sources) ordered.push(...s);
  }
  const seen = new Set();
  const kept = [];
  const over = [];
  const per = new Map();
  for (const t of ordered) {
    if (!t?.id || seen.has(t.id)) continue;
    seen.add(t.id);
    const a = artistKeyOf(t);
    const n = a === null ? 0 : per.get(a) ?? 0;
    if (a !== null) per.set(a, n + 1);
    (n < plan.cap ? kept : over).push(t);
  }
  // The pool keeps its tracks whatever number of artists they name. The artist genres are read 50 ids to a request, and that limit sits
  // where the ids are read (tagSpotifyDiscovery, lead artists first); trimming the pool here kept 17 of 60 three-artist tracks (RA-313).
  return [...kept, ...over].slice(0, limit);
}

// How many distinct tracks the reads hold, before any artist cap: what decides whether the playlist is full. A pool the cap
// trimmed below the limit is still a full playlist, and asking the genre search to fill it only spends requests (RA-303).
function distinctCount(lists) {
  const seen = new Set();
  for (const l of lists ?? []) if (Array.isArray(l)) for (const t of l) if (t?.id) seen.add(t.id);
  return seen.size;
}

module.exports = { planFor, genreQuotas, shapeQuery, shapePool, distinctCount, artistKeyOf, SEED_COUNT, CAP };
