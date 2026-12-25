'use strict';

const { STYLE_GENRES, styleKeys, styleWordsOf, textNamesStyle, stripStyleWords } = require('./discovery/styleWords');

// ─────────────────────────────────────────────────────────────────────────────
// Mood descriptors — the backend half of the strict, zero-tolerance vibe matcher.
//
// The frontend sends only raw emotion taps ({x, y}[]) over the `emotion_update`
// socket event (see frontend/src/lib/moods.ts). To keep that socket contract
// unchanged, the backend RE-DERIVES which mood preset was pressed from the nearest
// tap coordinate, then injects an extreme, mood-specific set of allow/exclude
// genres + search keywords. This is what makes every mode act as a STRICT SONIC
// FILTER rather than a soft bias: a ballad never survives an INTENSE generation,
// because `intense.exclude_genres` hard-drops acoustic/ballad genres downstream.
//
// IMPORTANT: MOODS must stay in sync with frontend/src/lib/moods.ts. x = valence
// (-1 unpleasant … +1 pleasant), y = arousal (-1 calm … +1 energetic).
//
// Audio-feature caveat: Spotify killed /audio-features, so tracks carry no per-track
// energy/tempo. The filter is therefore enforced at the GENRE + KEYWORD level — it
// reliably excludes whole off-vibe genres, but cannot judge a single track's energy.
// ─────────────────────────────────────────────────────────────────────────────

const MOODS = [
  { key: 'focus',    x: 0.35, y: 0.25 },
  { key: 'energize', x: 0.6,  y: 0.85 },
  { key: 'calm',     x: 0.45, y: -0.55 },
  { key: 'unwind',   x: 0.2,  y: -0.35 },
  { key: 'uplift',   x: 0.8,  y: 0.4 },
  { key: 'intense',  x: 0.1,  y: 0.95 },
];

// Each mood is deliberately EXTREME and specific so the genre filter bites hard.
//   allow_genres     — strict on-vibe allow-list (also seeds the Spotify search)
//   exclude_genres   — off-vibe genres hard-excluded from familiar + discovery
//   mood_keywords    — extreme free-text descriptors that drive the Spotify search
//   playlist_queries — vibe-playlist search terms for Layer-1 sourcing: pull tracks
//                      from curated playlists (e.g. "beast mode") whose human/algorithmic
//                      curation already encodes energy+tempo, independent of genre tag.
//                      The candidate pool is later STRICT-personalized to the user's taste.
//   energy_floor     — coarse 0–1 energy target (LLM hint + no-AI fallback math)
//   valence_hint     — coarse 0–1 valence target (same)
const MOOD_DESCRIPTORS = {
  focus: {
    allow_genres:   ['instrumental', 'ambient', 'classical', 'lo-fi', 'post-rock', 'minimal techno'],
    exclude_genres: ['hardcore', 'metalcore', 'trap', 'reggaeton', 'pop punk', 'screamo'],
    mood_keywords:  ['focus', 'concentration', 'instrumental', 'steady'],
    playlist_queries: ['deep focus', 'instrumental study', 'concentration', 'focus flow'],
    energy_floor:   0.35,
    valence_hint:   0.55,
  },
  energize: {
    allow_genres:   ['dance', 'electronic', 'house', 'pop', 'electropop', 'nu-disco'],
    exclude_genres: ['ambient', 'sleep', 'slowcore', 'drone', 'lullaby', 'dark ambient'],
    mood_keywords:  ['upbeat', 'driving', 'energetic', 'momentum'],
    playlist_queries: ['energy booster', 'power workout', 'upbeat hits', 'cardio'],
    energy_floor:   0.8,
    valence_hint:   0.75,
  },
  calm: {
    allow_genres:   ['ambient', 'acoustic', 'classical', 'lo-fi', 'chillout', 'piano'],
    exclude_genres: ['metal', 'hardcore', 'drum and bass', 'edm', 'trap', 'punk', 'dubstep'],
    mood_keywords:  ['calm', 'relaxing', 'mellow', 'soothing'],
    playlist_queries: ['peaceful piano', 'calm vibes', 'relaxing', 'ambient chill'],
    energy_floor:   0.1,
    valence_hint:   0.6,
  },
  unwind: {
    allow_genres:   ['acoustic', 'lo-fi', 'soul', 'chillout', 'singer-songwriter', 'downtempo'],
    exclude_genres: ['metal', 'hardcore', 'drum and bass', 'edm', 'big room', 'speedcore'],
    mood_keywords:  ['soft', 'wind-down', 'low-key', 'relaxed'],
    playlist_queries: ['wind down', 'chill evening', 'acoustic chill', 'late night vibes'],
    energy_floor:   0.2,
    valence_hint:   0.5,
  },
  uplift: {
    allow_genres:   ['pop', 'indie pop', 'soul', 'funk', 'disco', 'gospel'],
    exclude_genres: ['doom metal', 'black metal', 'sludge', 'dark ambient', 'industrial', 'death metal'],
    mood_keywords:  ['bright', 'hopeful', 'uplifting', 'feel-good'],
    playlist_queries: ['feel good', 'happy hits', 'good vibes', 'mood booster'],
    energy_floor:   0.6,
    valence_hint:   0.9,
  },
  intense: {
    allow_genres:   ['metal', 'hardcore', 'drum and bass', 'punk', 'hard rock', 'dubstep', 'trap metal'],
    exclude_genres: ['ambient', 'acoustic', 'classical', 'lo-fi', 'singer-songwriter', 'soft rock', 'easy listening'],
    mood_keywords:  ['aggressive', 'high-energy', 'full-throttle', 'heavy', 'adrenaline'],
    playlist_queries: ['beast mode', 'adrenaline workout', 'metal workout', '180 bpm running'],
    energy_floor:   0.9,
    valence_hint:   0.5,
  },
};

// BE-417: the mood one step softer and one step livelier than each mood, and the playlist search that brings its songs.
// Closed, and only words already above. `focus` is nobody's neighbour: its words ask for study music.
const STEER_NEIGHBOURS = Object.freeze({
  calm:     Object.freeze({ softer: null, livelier: Object.freeze({ mood: 'unwind', query: 'acoustic chill' }) }),
  unwind:   Object.freeze({ softer: Object.freeze({ mood: 'calm', query: 'calm vibes' }), livelier: Object.freeze({ mood: 'uplift', query: 'good vibes' }) }),
  focus:    Object.freeze({ softer: Object.freeze({ mood: 'calm', query: 'ambient chill' }), livelier: Object.freeze({ mood: 'uplift', query: 'good vibes' }) }),
  uplift:   Object.freeze({ softer: Object.freeze({ mood: 'unwind', query: 'chill evening' }), livelier: Object.freeze({ mood: 'energize', query: 'upbeat hits' }) }),
  energize: Object.freeze({ softer: Object.freeze({ mood: 'uplift', query: 'feel good' }), livelier: Object.freeze({ mood: 'intense', query: 'adrenaline workout', withoutMetal: 'cardio' }) }),
  intense:  Object.freeze({ softer: Object.freeze({ mood: 'energize', query: 'power workout' }), livelier: null }),
});

/**
 * The neighbour of a mood on one side (-1 softer, 1 livelier), or null when there is none. The set's own choices shape
 * the words: the first chosen style that is not excluded goes before them; nothing else is read (no reading, no offer).
 * @returns {null | { mood: string, level: number, query: string }}
 */
function neighbourOf(moodKey, side, { styles = [], excludeStyles = [] } = {}) {
  if (!Object.hasOwn(STEER_NEIGHBOURS, moodKey ?? '')) return null;
  const next = STEER_NEIGHBOURS[moodKey][side < 0 ? 'softer' : 'livelier'];
  if (!next) return null;
  const excluded = styleKeys(excludeStyles);
  const base = next.withoutMetal && excluded.includes('metal') ? next.withoutMetal : next.query;
  // BE-835: a style the person excluded is not in the words either ("ambient chill" without ambient is "chill"); a mood's own word stands in
  // when nothing is left.
  const words = stripStyleWords(base, excluded) || MOOD_DESCRIPTORS[next.mood].mood_keywords[0];
  const style = styles.find((s) => Object.hasOwn(STYLE_GENRES, s) && !excluded.includes(s));
  return { mood: next.mood, level: MOOD_DESCRIPTORS[next.mood].energy_floor, query: style ? `${STYLE_GENRES[style]} ${words}` : words };
}

// ── Helpers ─────────────────────────────────────────────────────────────────────

function _uniqLower(arr) {
  return [...new Set((arr || []).map((s) => String(s).toLowerCase().trim()).filter(Boolean))];
}

// Coarse tempo/energy bands for the manual mood flow. Kept in sync with the LLM's
// tempo_category enum (geminiEngine TEMPO_CATEGORIES). Used to derive a deterministic
// fallback band from a mood's energy_floor when the LLM didn't return a valid one.
const TEMPO_CATEGORIES = ['resting', 'active', 'peak'];
function _categoryFromEnergy(energy) {
  if (!Number.isFinite(energy) || energy <= 0.34) return 'resting';
  if (energy <= 0.66) return 'active';
  return 'peak';
}

/**
 * Re-derive the pressed mood from raw taps using nearest-neighbour on the LAST tap
 * (mirrors frontend `moodForTap` / `selectedMoodKey`). Returns null when there is
 * no usable mood — e.g. the heart-rate branch, which sends no taps.
 */
function resolveMoodKey(taps) {
  if (!Array.isArray(taps) || taps.length === 0) return null;
  const tap = taps[taps.length - 1];
  if (!tap || !Number.isFinite(tap.x) || !Number.isFinite(tap.y)) return null;

  let bestKey = null;
  let bestDist = Infinity;
  for (const m of MOODS) {
    const d = (m.x - tap.x) ** 2 + (m.y - tap.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestKey = m.key;
    }
  }
  return bestKey;
}

// Coarse, deterministic mapping from a mood's energy_floor → audio targets. Used
// as an LLM hint and as the maths behind the no-AI deterministic fallback.
function _descriptorTargets(desc) {
  const energy = desc.energy_floor;
  return {
    target_bpm:          Math.round(70 + energy * 90),     // ~70–160 bpm
    target_energy:       energy,
    target_valence:      desc.valence_hint,
    target_acousticness: Math.max(0, Math.min(1, 1 - energy)),
  };
}

/**
 * Rigid normaliser applied AFTER the LLM call. Enforces the strict vibe so a stray
 * off-vibe LLM pick is overridden, not trusted:
 *   - no mood (HR branch / empty taps) → params returned untouched
 *   - empty custom text → OVERRIDE seed_genres + mood_keywords with the mood's
 *     strict descriptors (on-taste allow genres preferred, else the allow-list)
 *   - custom text present → MERGE the mood vibe into the LLM picks so the free text
 *     is still constrained by the strict mood
 * Always attaches `exclude_genres` for the mixer's hard filter. Never mutates input.
 */
function applyMoodFallback(params, taps, textPrompt, musicProfile = {}, { styles = [], excludeStyles = [] } = {}) {
  const key = resolveMoodKey(taps);
  if (!key) return params;

  const desc = MOOD_DESCRIPTORS[key];
  // BE-835: the person's styles reach the asks. A style they excluded is in none of the words (seeds, allow-list, playlist searches,
  // keywords) and is named in `exclude_styles` for the filter that follows; the styles they chose lead the seeds and begin the searches.
  const excludedKeys = styleKeys(excludeStyles);
  const chosenKeys = styleKeys(styles).filter((k) => !excludedKeys.includes(k));
  const chosenWords = styleWordsOf(chosenKeys);
  const keepWord = (w) => !excludedKeys.length || !textNamesStyle(w, excludedKeys);
  const allowAll = _uniqLower(desc.allow_genres);
  const allow = allowAll.filter(keepWord);
  const topGenres = _uniqLower(musicProfile.topGenres);
  const onTaste = allow.filter((g) => topGenres.includes(g));
  const mix = (list) => _uniqLower([...chosenWords, ...list]);
  const hasText = typeof textPrompt === 'string' && textPrompt.trim().length > 0;

  const out = { ...params };
  // Tempo band: trust the LLM's pick (it factored the free-text override) when valid,
  // else derive deterministically from the mood's energy_floor. Drives the Tempo Critic.
  out.tempo_category = TEMPO_CATEGORIES.includes(params.tempo_category)
    ? params.tempo_category
    : _categoryFromEnergy(desc.energy_floor);
  out.exclude_genres = _uniqLower([...(params.exclude_genres || []), ...desc.exclude_genres, ...styleWordsOf(excludedKeys)]);
  if (excludedKeys.length) out.exclude_styles = excludedKeys;
  if (chosenKeys.length) out.chosen_styles = chosenKeys; // BE-897: read by the score; never sent (toDiscoveryQuery's allow-list)
  // The FULL on-vibe allow-list (seed_genres is capped at 3); the mixer uses this to
  // judge which familiar library tracks are strictly eligible for an on-vibe mood.
  out.allow_genres = allow.length ? allow : allowAll;
  // Layer-1 sourcing seed: the vibe-playlist search terms for this mood. Present only
  // when a mood is resolved (the HR branch returns early above), so the discovery
  // fetcher knows to source from curated playlists instead of plain genre search.
  const queries = _uniqLower(desc.playlist_queries).map((q) => stripStyleWords(q, excludedKeys)).filter(Boolean);
  const queriesOf = queries.length ? queries : [_uniqLower(desc.mood_keywords)[0]];
  // The chosen styles begin the searches in turn (query i takes style i mod n), so two styles are both asked for inside today's count.
  out.playlist_queries = chosenWords.length ? queriesOf.map((q, i) => `${chosenWords[i % chosenWords.length]} ${q}`) : queriesOf;

  const keywords = _uniqLower(desc.mood_keywords).filter(keepWord);
  if (!hasText) {
    out.seed_genres   = mix(onTaste.length ? onTaste : allow).slice(0, 3);
    out.mood_keywords = keywords.slice(0, 4);
  } else {
    out.seed_genres   = mix([...(params.seed_genres || []).filter(keepWord), ...(onTaste.length ? onTaste : allow)]).slice(0, 3);
    out.mood_keywords = _uniqLower([...(params.mood_keywords || []).filter(keepWord), ...keywords]).slice(0, 4);
  }

  // A strict mood must never collapse to an empty genre seed (Spotify discovery
  // early-returns [] on no genres), so guarantee at least the allow-list.
  if (out.seed_genres.length === 0) out.seed_genres = (allow.length ? allow : allowAll).slice(0, 3);
  return out;
}

/**
 * Build a COMPLETE, schema-valid aiParams object purely from the mood — no LLM.
 * Used when the LLM is unavailable (timeout / 429) so a mood generation stays
 * strictly on-vibe instead of falling back to off-vibe top-affinity tracks.
 * Returns null when there is no resolvable mood (caller keeps its own fallback).
 */
function buildMoodParams(taps, musicProfile = {}, choice = {}) {
  const key = resolveMoodKey(taps);
  if (!key) return null;

  const base = {
    ..._descriptorTargets(MOOD_DESCRIPTORS[key]),
    seed_artists:  [],
    seed_genres:   [],
    mood_keywords: [],
  };
  // BE-669: `context` (a chosen context key) counts as intent exactly as it does after a model answer: the strict mood merges.
  const context = typeof choice.context === 'string' ? choice.context : '';
  return applyMoodFallback(base, taps, context, musicProfile, choice);
}

// ── Mood coordinates + synthetic bio moods (variance engine, Phase 3) ─────────

// Coarse HR banding for the synthetic bio moodKey. Personal HR zones refine
// this in the biosonic phase; these fixed cuts keep the key deterministic.
//
// The lower bound of each band, and the ONE definition of the cuts. D11's lesson was that a
// trigger keyed on anything other than what the buffer is keyed by disagrees with the buffer;
// a consumer that needs to reason ABOUT a cut (W4-D05's release margin measures from one)
// reads it here rather than hand-copying 90/120 into a second place that can drift.
// `resting` has no lower cut — it starts at the first physiologically usable reading.
const BAND_LOWER_CUT = Object.freeze({ resting: null, active: 90, peak: 120 });

function bandFromHeartRate(hr) {
  const n = Number(hr);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < BAND_LOWER_CUT.active) return 'resting';
  if (n < BAND_LOWER_CUT.peak) return 'active';
  return 'peak';
}

const _BIO_BAND_ENERGY = { resting: 0.2, active: 0.6, peak: 0.9 };

/**
 * Deterministic mood identity for the heart-rate branch: `bio:<band>:<activity>`
 * (e.g. bio:peak:running). Built ONLY from biometric inputs — never LLM output —
 * so the same physiological state always maps to the same per-mood blacklist.
 * Returns null without a usable HR (callers degrade to legacy behavior).
 */
function syntheticBioMoodKey(heartRate, activity) {
  const band = bandFromHeartRate(heartRate);
  if (!band) return null;
  const act = String(activity ?? '').trim().toLowerCase() || 'unknown';
  return `bio:${band}:${act}`;
}

/**
 * Every moodKey (preset or bio:*) maps into (energy, valence) ∈ [0,1]² — the
 * space the exposure-decay scorer measures mood distance in. Presets derive
 * from the MOODS tap table (x = valence, y = arousal); bio keys take energy
 * from the tempo band with neutral valence; unknown keys sit at the center.
 */
function moodCoords(moodKey) {
  const preset = MOODS.find((m) => m.key === moodKey);
  if (preset) return { energy: (preset.y + 1) / 2, valence: (preset.x + 1) / 2 };
  if (typeof moodKey === 'string' && moodKey.startsWith('bio:')) {
    const band = moodKey.split(':')[1];
    return { energy: _BIO_BAND_ENERGY[band] ?? 0.5, valence: 0.5 };
  }
  return { energy: 0.5, valence: 0.5 };
}

// ── Wave-0 egress containment: server-side vitals → target bands ──────────────
// Special-category vitals (HR/HRV/SpO2/body-battery/readiness/sleep) are decrypted in
// worker scope and mapped to a COARSE physiological band + audio targets DETERMINISTICALLY
// — they never cross the LLM boundary. Reuses computeStateVector's deterministic label
// (already carried on the biometric context) with an HR-ratio / absolute-HR fallback.

// The deterministic state label (from medicalProfileService.computeStateVector) → coarse
// tempo band. High-stress/exhaustion de-escalate to a calmer band; exertion pushes to peak.
// W4-006 (seam half): DERIVED from the taxonomy rather than hand-written.
//
// `stateBandTable()` emits a STRICT SUPERSET of the nine entries that used to live here — every
// legacy label keeps the exact band it resolved to (pinned in `wave4.stateSeam.test.js` against a
// written-out record of the pre-W4-006 table, not against the taxonomy itself), and every
// taxonomy id is added alongside. That is what lets a state label steer the band without any
// label ever reaching a prompt or a log: the lookup stays a CLOSED table (§0.2.2, R10).
//
// The fallback state contributes no entry on purpose, so "nothing in particular stands out"
// falls through to the heart rate instead of asserting a band of its own.
// Required LAZILY and memoized, which is load-bearing rather than stylistic: the module graph
// closes a cycle here — stateTaxonomy -> affectEngine -> translate -> moodDescriptors -> back —
// so an eager top-level require resolves to a half-initialised taxonomy and `stateBandTable` is
// `undefined` at load time. Deferring to first USE is the same fix `baselines._scheduleRefresh`
// and `affectEngine`'s chronobiology import already use in this tree.
let _bandTable = null;
function _stateToBand() {
  if (_bandTable === null) {
    _bandTable = require('../agents/runtime/knowledge/stateTaxonomy').stateBandTable();
  }
  return _bandTable;
}

/**
 * Coarse physiological band ('resting' | 'active' | 'peak') from a biometric context,
 * or null when there is no usable signal. Prefers the deterministic state label, then
 * the HR ratio, then absolute HR. NEVER sent to the LLM — steers targets server-side only.
 */
function biometricBand(ctx) {
  if (!ctx) return null;
  const byLabel = _stateToBand()[ctx.stateLabel];
  if (byLabel) return byLabel;
  if (Number.isFinite(ctx.hrRatio)) {
    if (ctx.hrRatio >= 1.4) return 'peak';
    if (ctx.hrRatio <= 1.1) return 'resting';
    return 'active';
  }
  return bandFromHeartRate(ctx.heartRate);
}

const _clamp01  = (v) => Math.max(0, Math.min(1, v));
const _clampBpm = (v) => Math.max(30, Math.min(250, Math.round(v)));

/**
 * Deterministic post-LLM modulation: blend the LLM's audio targets toward the
 * physiological band the vitals imply. Returns the params unchanged when there is no
 * usable biometric signal. Never mutates the input.
 */
function applyBiometricBands(params, ctx) {
  const band = biometricBand(ctx);
  if (!band) return params;
  return _blendTowardBand(params, band);
}

function _blendTowardBand(params, band) {
  const bandEnergy = _BIO_BAND_ENERGY[band];        // resting .2 / active .6 / peak .9
  const bandBpm    = 70 + bandEnergy * 90;          // ~88 / 124 / 151 (mirrors _descriptorTargets)
  const out = { ...params };
  if (Number.isFinite(params.target_bpm))
    out.target_bpm = _clampBpm(0.5 * params.target_bpm + 0.5 * bandBpm);
  if (Number.isFinite(params.target_energy))
    out.target_energy = _clamp01(0.5 * params.target_energy + 0.5 * bandEnergy);
  if (Number.isFinite(params.target_acousticness))
    out.target_acousticness = _clamp01(0.5 * params.target_acousticness + 0.5 * (1 - bandEnergy));
  if (Number.isFinite(params.target_valence))
    out.target_valence = _clamp01(0.8 * params.target_valence + 0.2 * 0.5); // band implies energy, not pleasantness
  return out;
}

// BE-221 — the heart-rate branch's params, built here with NO LLM call. The owner's ruling
// (class c, 2026-10-27): no health information, and nothing derived from it, reaches Groq, and a
// band derived from a reading is derived from it. So the branch that used to ask the model to
// "match a <band> intensity" takes the band's own targets instead: the same bpm/energy/acousticness
// formula applyBiometricBands blends toward, a neutral valence, the user's top genres and a CLOSED
// per-band keyword list. On the same context applyBiometricBands would be a fixed point of these
// params, so adjustBiometricPlaylist does not re-apply it (RA-6 on #279); the W4-016 kill switch
// keeps its meaning through the context the caller passes.
const _BIO_BAND_KEYWORDS = Object.freeze({
  resting: Object.freeze(['calm', 'mellow', 'soft']),
  active:  Object.freeze(['upbeat', 'groovy', 'steady']),
  peak:    Object.freeze(['energetic', 'driving', 'high-energy']),
});

function buildBioParams(ctx, musicProfile = {}) {
  // No usable signal: the active band, the default the old prompt fell back to. An own-key check,
  // not truthiness: a state label naming an Object.prototype key ("constructor") would otherwise
  // resolve through the lookup to a function and yield NaN targets (RA-7 on #279).
  const b = biometricBand(ctx);
  const band = Object.hasOwn(_BIO_BAND_ENERGY, b) ? b : 'active';
  const e = _BIO_BAND_ENERGY[band];
  return {
    target_bpm:          _clampBpm(70 + e * 90),
    target_energy:       e,
    target_valence:      0.5,
    target_acousticness: _clamp01(1 - e),
    seed_artists:        [],
    seed_genres:         ((musicProfile && musicProfile.topGenres) || []).slice(0, 2),
    mood_keywords:       [..._BIO_BAND_KEYWORDS[band]],
  };
}

// Wave-0 hardening (H1): the client-supplied activity chip is untrusted and is
// interpolated into the LLM prompt. Validate it against the KNOWN preset enum so a
// non-standard client can never inject arbitrary free-text (undermining the closed-
// vocabulary guarantee). A missing value → null (omit the line); an unrecognized value
// → 'unknown' (never the raw string).
const ACTIVITY_PRESETS = ['resting', 'walking', 'running', 'cycling', 'swimming', 'strength', 'unknown'];
const _ACTIVITY_ALIASES = {
  rest: 'resting', idle: 'resting', still: 'resting',
  walk: 'walking', stroll: 'walking', hike: 'walking', hiking: 'walking',
  run: 'running', jog: 'running', jogging: 'running', sprint: 'running', cardio: 'running',
  cycle: 'cycling', bike: 'cycling', biking: 'cycling', spinning: 'cycling',
  swim: 'swimming',
  strength_training: 'strength', 'strength training': 'strength',
  weights: 'strength', lifting: 'strength', gym: 'strength', workout: 'strength', hiit: 'strength',
};

function normalizeActivity(activity) {
  if (typeof activity !== 'string' || !activity.trim()) return null;
  const key = activity.toLowerCase().trim();
  if (ACTIVITY_PRESETS.includes(key)) return key;
  if (_ACTIVITY_ALIASES[key]) return _ACTIVITY_ALIASES[key];
  return 'unknown';
}

// ── Wave-0 egress containment: free-text note → structured intent (T0.2) ──────
// Deterministic, zero-LLM, CLOSED-VOCABULARY extraction. Only canonical tags already
// in our lexicon are emitted, so arbitrary user text (or PII) can never leak through.

// HX-7: no work, study or focus context is derived from free text (DEC-062, DEC-103 and the owner's
// ruling on free-text focus). "focus" and "focused" remain music-mood keywords in _VIBE_LEXICON.
const _ACTIVITY_LEXICON = Object.freeze([
  { words: ['run', 'running', 'jog', 'jogging', 'sprint', 'cardio', '5k', '10k', 'marathon'], phrases: [],                             activity: 'running',  tempo: 'peak' },
  { words: ['gym', 'workout', 'lifting', 'weights', 'hiit', 'training'],                       phrases: ['work out', 'working out'],     activity: 'workout',  tempo: 'peak' },
  { words: ['dance', 'dancing', 'party', 'clubbing'],                                          phrases: [],                             activity: 'party',    tempo: 'peak' },
  { words: ['walk', 'walking', 'stroll', 'hike', 'hiking'],                                    phrases: [],                             activity: 'walking',  tempo: 'active' },
  { words: ['commute', 'commuting', 'driving', 'drive'],                                       phrases: ['on the train'],                activity: 'commute',  tempo: 'active' },
  { words: ['sleep', 'sleeping', 'bedtime', 'bed'],                                            phrases: ['wind down', 'winding down', 'before bed'], activity: 'sleep', tempo: 'resting' },
  { words: ['meditate', 'meditating', 'meditation', 'yoga', 'breathe', 'breathing', 'relax', 'relaxing', 'unwind'], phrases: [],         activity: 'relaxing', tempo: 'resting' },
].map((row) => Object.freeze({ ...row, words: Object.freeze([...row.words]), phrases: Object.freeze([...row.phrases]) })));

// Free-text synonyms → our OWN canonical mood tags (never the user's words).
const _VIBE_LEXICON = {
  calm: 'calm', calming: 'calm', peaceful: 'calm',
  chill: 'mellow', chilled: 'mellow', mellow: 'mellow',
  relax: 'relaxing', relaxing: 'relaxing', soothing: 'soothing',
  sad: 'melancholy', melancholy: 'melancholy', blue: 'melancholy',
  happy: 'uplifting', joyful: 'uplifting', uplifting: 'uplifting', upbeat: 'upbeat',
  energetic: 'energetic', energy: 'energetic', pumped: 'energetic', hype: 'high-energy',
  intense: 'aggressive', aggressive: 'aggressive', angry: 'aggressive', heavy: 'heavy',
  focus: 'focus', focused: 'focus', concentrate: 'concentration',
  bright: 'bright', hopeful: 'hopeful', driving: 'driving',
};

// BE-229 — the owner's ruling of 2026-10-28: a sleep intent the user writes in a note is medical
// information, so it never reaches the LLM. promptSafeActivity is the only way the prompt builder
// may read a note's intent activity; it withholds the sleep class and passes every other tag
// through (the ruling names sleep only). The withheld intent's music effect is applied after the
// model returns (applyIntentBand on its tempo band), the way its tempoCategory already was.
const _PROMPT_WITHHELD_ACTIVITIES = Object.freeze(['sleep']);
function promptSafeActivity(activity) {
  return _PROMPT_WITHHELD_ACTIVITIES.includes(activity) ? null : activity;
}

// Deterministic post-return blend toward a closed tempo band ('resting' | 'active' | 'peak'), the
// same blend applyBiometricBands makes for a body in that band. Anything else (null, an unknown
// name, an Object.prototype key) returns the params untouched. Never mutates the input.
function applyIntentBand(params, band) {
  if (!Object.hasOwn(_BIO_BAND_ENERGY, band)) return params;
  return _blendTowardBand(params, band);
}

// `activity` and `tempoCategory` come from the FIRST lexicon row that matches; they shape the music
// locally. `promptActivity` is the first row that matches AND passes promptSafeActivity — the only
// note activity the prompt may carry (BE-261): taking the first match there let the sleep row, which
// precedes the relaxing row, mask it, so "relax before bed" sent a keyword without its activity.
function extractIntent(text) {
  const out = { keywords: [], activity: null, promptActivity: null, tempoCategory: null };
  if (typeof text !== 'string' || !text.trim()) return out;
  const lower = text.toLowerCase();
  const words = new Set(lower.split(/[^a-z0-9]+/).filter(Boolean));

  for (const a of _ACTIVITY_LEXICON) {
    const hit = a.words.some((w) => words.has(w)) || a.phrases.some((p) => lower.includes(p));
    if (!hit) continue;
    if (out.activity === null) { out.activity = a.activity; out.tempoCategory = a.tempo; }
    if (promptSafeActivity(a.activity) !== null) { out.promptActivity = a.activity; break; }
  }

  const kw = new Set();
  // Descriptor keywords present verbatim (already canonical).
  for (const key of Object.keys(MOOD_DESCRIPTORS)) {
    for (const k of MOOD_DESCRIPTORS[key].mood_keywords) {
      if (k.includes(' ') ? lower.includes(k) : words.has(k)) kw.add(k);
    }
  }
  // Synonym → canonical mapping.
  for (const [syn, canon] of Object.entries(_VIBE_LEXICON)) if (words.has(syn)) kw.add(canon);
  out.keywords = [...kw];
  return out;
}

module.exports = {
  MOODS,
  MOOD_DESCRIPTORS,
  STEER_NEIGHBOURS,
  neighbourOf,
  TEMPO_CATEGORIES,
  resolveMoodKey,
  applyMoodFallback,
  buildMoodParams,
  bandFromHeartRate,
  BAND_LOWER_CUT,
  syntheticBioMoodKey,
  moodCoords,
  biometricBand,
  applyBiometricBands,
  buildBioParams,
  extractIntent,
  normalizeActivity,
  promptSafeActivity,
  applyIntentBand,
  // Read-only, so a test sweeps the lexicon's own rows rather than a hand-copied list (RA-4 on #281).
  _ACTIVITY_LEXICON,
};

// Exported additively for the W4-006 taxonomy, which is now the SOURCE of this projection rather
// than merely an extension of it. A getter, not a value, because the table is built lazily to
// break the require cycle above — and because handing out the memoized object itself lets a
// caller mutate the live lookup, which for a closed-vocabulary table is exactly the property it
// is supposed to have. The suite pins the superset guarantee against the real table this way,
// rather than against a copy of it that could drift (the ACTIVITY_EXERTION_FLOOR precedent).
Object.defineProperty(module.exports, '_STATE_TO_BAND', {
  enumerable: true,
  get: () => ({ ..._stateToBand() }),
});
