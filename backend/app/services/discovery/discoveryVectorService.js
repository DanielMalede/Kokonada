// backend/app/services/discovery/discoveryVectorService.js
'use strict';

const vectorIndex = require('../vector/vectorIndex');
const embeddingSpace = require('../vector/embeddingSpace');
const idfStats = require('../vector/idfStats');
const trackCatalogRepo = require('../../repositories/trackCatalogRepo');
const audioFeatureRepo = require('../../repositories/audioFeatureRepo');
const { buildTargetVector } = require('./targetVector');
const { withVectorBudget, withVectorBudgetTimed, firstNonEmpty } = require('./withVectorBudget');
const { withinBand } = require('../selection/biosonicBand');
const { featuresOf } = require('../features/featureProvider');
const mmr = require('../selection/mmr');
const { lambdaFor } = require('../selection/variety');

const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const fin = (v) => Number.isFinite(Number(v));

// DISCOVERY_BAND_OVERFETCH env footgun clamp (resilience audit L1/L2). num() alone lets
// Number("")/"0"/negative through as < 2 → queryNear(k·~0) → 1 candidate (worse than the
// no-band default 6); and an unbounded value blows numCandidates (= k·overfetch·10 in the
// Atlas adapter) past Atlas's 10 000 cap → the aggregate throws → discovery silently OFF.
// FLOOR: anything not a finite number >= 2 → the default 12. CEILING: 16, because with the
// adapter's numCandidates = k·10 and discovery k <= 50, 16·50·10 = 8 000 stays well within
// the 10 000 cap (at the operational k=30 it is 4 800). (16 not 40: 40 already blows the
// cap at k>=25 — a "max" that reproduces the very bug this guards.)
const BAND_OVERFETCH_DEFAULT = 12;
const BAND_OVERFETCH_MIN = 2;
const BAND_OVERFETCH_MAX = 16;
function bandOverfetch() {
  const raw = Number(process.env.DISCOVERY_BAND_OVERFETCH);
  if (!Number.isFinite(raw) || raw < BAND_OVERFETCH_MIN) return BAND_OVERFETCH_DEFAULT;
  return Math.min(BAND_OVERFETCH_MAX, raw);
}

// DISCOVERY_MIN_COSINE floor parse (same env-footgun class as bandOverfetch): a BLANK or
// non-finite value falls back to the default rather than Number('')===0 silently DISABLING the
// floor; an explicit '0' is honored (opt-out). Clamped to [0,1]. Only the env DEFAULT flows
// through here — an explicit opts.minCosine still wins via destructuring.
function minCosineDefault(d = 0.3) {
  const raw = process.env.DISCOVERY_MIN_COSINE;
  if (raw === undefined || String(raw).trim() === '') return d;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d;
}

// BE-381: a COLD first $vectorSearch can miss DISCOVERY_QUERY_BUDGET_MS (prod 2026-12-09: 2502 ms,
// indexReady=false, then the same request 2.5 h later answered in 1.8 s). Since OPS-587 the taste
// library is empty, so vector discovery is the ONLY candidate source and one missed budget means no
// playlist. A TIMEOUT (not an empty result, not a rejection) is retried once with a longer budget,
// and the abandoned first query keeps racing it (first non-empty answer wins), so a first answer at
// 2.6 s is used, not thrown away. The retry's own worst case is 2500 + 8000 ms of discovery, but it
// SHARES the generation's 18 s AI budget (GENERATION_AI_BUDGET_MS) with the LLM call that runs
// before it (geminiEngine: 5 s per attempt, up to 3 retries on 429). So the margin is real only when
// the LLM answers first time (~5 s + 10.5 s < 18 s); one 429 retry plus a cold double miss can pass
// 18 s, and then the generation falls to gen_budget / the deterministic fallback, as it did before
// this retry existed (never worse). 0 = retry off.
const RETRY_BUDGET_DEFAULT_MS = 6000;
const RETRY_BUDGET_MAX_MS = 8000;
function retryBudgetMs(env = process.env) {
  const raw = env.DISCOVERY_QUERY_RETRY_BUDGET_MS;
  if (raw === undefined || String(raw).trim() === '') return RETRY_BUDGET_DEFAULT_MS;
  const n = Number(raw);
  if (!Number.isFinite(n)) return RETRY_BUDGET_DEFAULT_MS;
  return Math.min(RETRY_BUDGET_MAX_MS, Math.max(0, n));
}

// DISCOVERY_QUERY_BUDGET_MS clamp (BE-381 RA-8, same footgun class as the retry budget): num() alone
// turned a blank value into 0 and a value above 2^31-1 into a 1 ms timer, so EVERY first query timed
// out. Blank, garbage, < 1 (a sub-millisecond budget is a typo, not a choice) -> the default 2500;
// otherwise capped at 8000, the retry ceiling (a first budget above it would make the retry moot).
const QUERY_BUDGET_DEFAULT_MS = 2500;
const QUERY_BUDGET_MAX_MS = 8000;
function queryBudgetMs(env = process.env) {
  const raw = env.DISCOVERY_QUERY_BUDGET_MS;
  if (raw === undefined || String(raw).trim() === '') return QUERY_BUDGET_DEFAULT_MS;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return QUERY_BUDGET_DEFAULT_MS;
  return Math.min(QUERY_BUDGET_MAX_MS, n);
}

// Band-aware only fires when the flag is ON at call time AND the targets object carries
// a gate withinBand actually applies — a bpm window (center + width, or an activity-wide
// window), an energy floor/ceiling, or a texture-intent class. Anything else → no-op guard.
const bandAwareEnabled = () => process.env.DISCOVERY_BAND_AWARE === 'true';
function hasUsableBand(t) {
  if (!t || typeof t !== 'object') return false;
  const bpm = fin(t.bpmCenter) && (t.activityDriven === true || fin(t.bpmWidth));
  const energy = fin(t.energyFloor) && fin(t.energyCeiling);
  const texture = t.activityIntensity === 'high' || t.activityIntensity === 'low';
  return bpm || energy || texture;
}

// featuresOf (the shared feature projection discovery and the pipeline both judge the band
// on) lives in featureProvider so the two can never drift — resilience audit M1.

// DORMANT genre-relevance seam. The stored/searched vector is now ALWAYS genre-free (the
// embedding.worker.js dilution fix), so genre relevance is a SEPARATE, EXPLICIT term — reusing
// mmr.js's proven Jaccard blend pattern, not a second embedding/Atlas index. Small, env-tunable
// weight, footgun-clamped to [0, GENRE_WEIGHT_MAX] (same guard class as bandOverfetch/minCosineDefault).
// CEILING 0.5 (not 1.0) is deliberate: a full-1.0 weight would let a perfect genre match equal an entire
// cosine unit and dominate feature relevance — a scoring-layer echo of the very dilution this fix removes.
// Whoever ACTIVATES this seam (passes queryGenres) must still empirically validate the blend, like #135.
const GENRE_WEIGHT_DEFAULT = 0.15;
const GENRE_WEIGHT_MAX = 0.5;
function genreWeight() {
  const raw = process.env.DISCOVERY_GENRE_WEIGHT;
  // Blank/undefined → default (Number('')===0 would otherwise silently DISABLE the boost — the same
  // footgun minCosineDefault guards against). A set numeric value is clamped to [0, GENRE_WEIGHT_MAX].
  if (raw === undefined || String(raw).trim() === '') return GENRE_WEIGHT_DEFAULT;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(GENRE_WEIGHT_MAX, Math.max(0, n)) : GENRE_WEIGHT_DEFAULT;
}

// Blends a feature cosine with an OPTIONAL genre-Jaccard boost. Dormancy invariant: when
// queryGenreSet is empty (every current caller — no one passes `queryGenres` to find() yet),
// this returns featureCosine UNCHANGED, byte-identical to pre-seam behavior. Exported for direct
// unit testing of the blend math (ranking-order tests alone can't pin exact values).
function _scoreTotal(featureCosine, candidateGenres, queryGenreSet) {
  if (!queryGenreSet || !queryGenreSet.size) return featureCosine;
  const candidateSet = new Set((candidateGenres || []).map(g => String(g).toLowerCase()));
  return featureCosine + genreWeight() * mmr._jaccardSets(queryGenreSet, candidateSet);
}

// Spotify-independent discovery: match the mood/target vector against our corpus, exclude
// the user's library, threshold, diversify (MMR), hydrate. ENHANCEMENT — returns [] on any
// failure and never throws into the generation path.
async function find(opts = {}) {
  const {
    targetFeatures = {}, seedGenres = [], excludeCanonicalKeys = new Set(),
    targets = null,
    // "כמה גיוון": null (the v2 path, and every caller before the field) is exactly today's pick, with no extra read.
    variety = null,
    queryGenres = [], // dormant genre-relevance seam — no current caller passes this (see _scoreTotal)
    k = num(process.env.DISCOVERY_K, 30),
    overfetch = num(process.env.DISCOVERY_OVERFETCH, 6),
    // Low FLOOR guard, not the primary gate. The starvation root cause was the genre-seeded
    // target (fixed in discoveryFetch), not this value — with a feature-only target the corpus
    // cosines cluster ~0.99, so this only rejects genuinely near-orthogonal hits; the
    // un-relaxable biosonic band (withinBand) + MMR + exclude-library are the real quality gates.
    // Lowered 0.5 → 0.3 purely to remove a stale genre-era floor; band-aware carries mood.
    minCosine = minCosineDefault(),
    budgetMs = queryBudgetMs(),
  } = opts || {};
  const t0 = Date.now();
  // An unknown step serves like no variety: this call never throws into the generation (a typo upstream must not
  // switch discovery off). A fixed line, no value.
  let lambda = lambdaFor(null);
  let useVariety = false;
  if (variety != null) {
    try { lambda = lambdaFor(variety); useVariety = true; } catch { console.warn('[discovery] variety refused, served as none'); }
  }
  // Band-aware post-filter: when ON, over-fetch more (the band drops candidates) and align
  // to the SAME band the pipeline enforces so survivors are not all discarded downstream.
  const bandAware = bandAwareEnabled() && hasUsableBand(targets);
  const effOverfetch = bandAware ? bandOverfetch() : overfetch;
  // One parseable structured metric per call, on EVERY return path. Wrapped so the metric
  // itself can NEVER throw and NEVER changes find's return value (enhancement contract).
  // bandKept = in-band survivors (band-aware path); -1 when the band filter did not run.
  // NAMED bandKept (not banded) so it never conflates with the pipeline's [selection.v2]
  // banded= (pool tracks passing the band) — two different numbers on two different lines.
  let retried = 0; // 1 once the cold-start retry ran (BE-381); a count, never user data
  const emit = (candidates, hits, kept, bandKept = -1) => {
    try {
      console.log(`[discovery] candidates=${candidates?.length ?? 0} hits=${hits?.length ?? 0} kept=${kept?.length ?? 0} bandKept=${bandKept} latencyMs=${Date.now() - t0} indexReady=${(hits?.length ?? 0) > 0} retried=${retried}`);
    } catch { /* metric must never affect delivery */ }
  };
  try {
    // ONE resolution of the live space, used for BOTH the query vector and the index it is
    // searched against (W4-014). Reading the flag twice — once here, once inside the adapter —
    // would be a latent half-flip: a 135-dim vector against a 70-dim index throws, the catch
    // below degrades to [], and discovery is silently OFF with no error anywhere.
    const version = embeddingSpace.readVersion();
    // The IDF table is only meaningful in v2 AND only when the caller seeded genres; resolving it
    // otherwise would be a corpus read on the serving path for nothing. When it IS needed it is
    // budget-bounded like every other query here: `peek` is cached for 6h, but the call that
    // MISSES that cache computes document frequencies over the whole mbid slice, and that scan
    // must never land on a user's generation unbounded. On timeout the genre block degrades to
    // zero (an audio-only query, still a correct point in the space) rather than blocking.
    const idf = version === 'v2' && seedGenres?.length
      ? await withVectorBudget(idfStats.peek(), Math.min(budgetMs, 500), null)
      : null;
    const target = buildTargetVector(targetFeatures, seedGenres, { version, idf });
    // v2 abstains (null) on a target with no evidence at all. Searching with a zero/absent
    // vector would rank the corpus arbitrarily rather than not at all.
    if (!Array.isArray(target) || !target.length) { emit([], [], []); return []; }
    const queryOpts = { k: Math.max(1, k * effOverfetch), version };
    const firstP = Promise.resolve(vectorIndex.queryNear(target, queryOpts));
    let { value: hits, timedOut } = await withVectorBudgetTimed(firstP, budgetMs, []);
    if (timedOut) {
      const retryMs = retryBudgetMs();
      if (retryMs > 0) {
        retried = 1;
        // The abandoned first query is still in flight (it cannot be cancelled; the adapter caps it
        // with maxTimeMS). Race it against the retry under the retry budget: the first NON-EMPTY
        // answer wins, so a late first answer is used and an empty/failed retry cannot beat it.
        const retryP = Promise.resolve(vectorIndex.queryNear(target, queryOpts));
        ({ value: hits } = await withVectorBudgetTimed(firstNonEmpty([firstP, retryP], []), retryMs, []));
      }
    }
    // Threshold + exclude familiar (by canonicalKey).
    const kept = (hits || []).filter(h =>
      h && num(h.score, 0) >= minCosine && !excludeCanonicalKeys.has(h.canonicalKey));
    if (!kept.length) { emit([], hits, kept); return []; }

    // Band post-filter (flag ON + usable band). ONE feature batch for the kept candidates,
    // then drop anything the pipeline's un-relaxable band would drop — withinBand VERBATIM,
    // on the pipeline's feature shape. Featureless candidates (no doc) pass, exactly as
    // withinBand/filterBand treat them. Hydrating ONLY survivors cuts catalog reads vs today.
    let survivors = kept;
    let bandKept = -1;
    let featureMap = null; // the band's batch, reused by the variety similarity below
    if (bandAware) {
      featureMap = await audioFeatureRepo.getMany(kept.map(h => h.recordingKey));
      survivors = kept.filter(h => withinBand({ features: featuresOf(featureMap.get(h.recordingKey)) }, targets));
      bandKept = survivors.length;
      if (!survivors.length) { emit([], hits, kept, bandKept); return []; } // starve, never widen the band
    }

    // Hydrate metadata; drop only the truly unplayable. A candidate survives when it has a
    // URI OR is translatable (has BOTH title and artist) — a YouTube-corpus track carries
    // uri:null but is resolved to a Spotify URI at serve time via search (translateToSpotify).
    // ACCEPTED (audit): the feature getMany above + this catalog getMany are single indexed $in batches (not N+1), bounded by the outer AI_BUDGET_MS, not this call's budgetMs.
    const meta = await trackCatalogRepo.getMany(survivors.map(h => h.recordingKey));
    const queryGenreSet = new Set((Array.isArray(queryGenres) ? queryGenres : []).map(g => String(g).toLowerCase()));
    const candidates = [];
    for (const h of survivors) {
      const m = meta.get(h.recordingKey);
      if (!m) continue;
      const translatable = Boolean(m.title && m.artist); // enough to resolve to Spotify via search at serve time
      if (!m.uri && !translatable) continue;             // truly unplayable: no URI and nothing to search with
      candidates.push({ track: {
        id: m.recordingKey, recordingKey: m.recordingKey, canonicalKey: m.canonicalKey,
        uri: m.uri ?? null, title: m.title, artist: m.artist, genres: m.genres || [], isDiscovery: true,
      }, total: _scoreTotal(num(h.score, 0), m.genres, queryGenreSet) });
    }
    if (!candidates.length) { emit(candidates, hits, kept, bandKept); return []; }

    // With a variety the candidates carry the audio features the band already reads, so the similarity MMR
    // spends the choice on sees more than "same artist" and a sliver of genre (the corpus is ~98% genre-less).
    // The features sit on a copy used for the pick only: the tracks returned are the same objects as without it.
    let pickFrom = candidates;
    let original = null;
    if (useVariety) {
      let features = featureMap;
      if (!features) {
        try { features = await audioFeatureRepo.getMany(survivors.map(h => h.recordingKey)); } catch { features = null; } // a failed read serves without
      }
      if (features) {
        original = new Map();
        pickFrom = candidates.map((c) => {
          const withFeatures = { ...c.track, features: featuresOf(features.get(c.track.recordingKey)) };
          original.set(withFeatures, c.track);
          return { track: withFeatures, total: c.total };
        });
      }
    }

    // MMR diversify to k (reuses the hardened selector).
    const result = mmr.select(pickFrom, { k, lambda }).map(s => (original ? original.get(s.track) : s.track));
    emit(candidates, hits, kept, bandKept);
    return result;
  } catch {
    emit([], undefined, []); // indexReady=false — a budget/throw means the index served nothing
    return []; // enhancement contract: any failure → no discovery, delivery unaffected
  }
}

module.exports = { find, _scoreTotal, _retryBudgetMs: retryBudgetMs, _queryBudgetMs: queryBudgetMs };
