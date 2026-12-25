'use strict';

const crypto           = require('crypto');
const { getRedis }     = require('../config/redis');
const { captureException } = require('../config/sentry');
const { DEFAULT_LLM_MODEL } = require('../config/llmProvider');
const { chatJson, failureMessage, LlmTruncatedError } = require('./llmCall');
const { applyMoodFallback } = require('./moodDescriptors');
const { toDiscoveryQuery } = require('./discovery/discoveryQuery');
const { isVocab, VOCAB } = require('../contracts/wire');

const REQUIRED_FIELDS = [
  'target_bpm', 'target_energy', 'target_valence',
  'target_acousticness', 'seed_artists', 'seed_genres',
];

// Coarse tempo/energy bands the MANUAL mood flow targets — derived by the LLM from the
// user's Mode + optional free-text (the free-text wins). Decoupled from the real-time
// HR/biometric path, which keeps its own BPM logic. The critic keeps only tracks that
// sit in this band; an invalid/missing value is filled deterministically downstream.
const TEMPO_CATEGORIES = ['resting', 'active', 'peak'];

const LLM_TIMEOUT_MS = 5_000;

// One default shared with llmClient (config/llmProvider); override with LLM_MODEL
// globally, or per call. Resolved ONCE per call so the cache key and the request name
// the same model.
const _resolveModel = (override = null) => override || process.env.LLM_MODEL || DEFAULT_LLM_MODEL;

// Generation against the VETTED OpenAI-compatible provider (Groq via LLM_API_KEY).
// Wave-0 egress containment: the old silent fallback to Google Gemini's free tier —
// training-eligible, no Zero-Data-Retention — is REMOVED. With no vetted key configured
// we throw, so the caller degrades to the deterministic mood/BPM path (applyMoodFallback)
// rather than ever reaching an unvetted endpoint. Returns the raw text.
async function _generate(prompt, { model: modelOverride = null, timeoutMs = LLM_TIMEOUT_MS } = {}) {
  const llmKey = process.env.LLM_API_KEY || process.env.GROQ_API_KEY;
  if (!llmKey) {
    throw new Error('No vetted LLM provider configured (set LLM_API_KEY) — refusing to call an unvetted endpoint');
  }
  const model   = _resolveModel(modelOverride);
  // Groq's free tier caps tokens-per-minute. Under load, generation 429s and — without a
  // retry — the whole playlist silently collapses to the static fallback (the "tracks=10,
  // ignores the activity" symptom). chatJson rides out the 429 honoring Retry-After;
  // 4xx/5xx and timeouts still fail fast to the caller's fallback. It also writes the one
  // `[llm]` log line for this call.
  const maxRetries = (() => { const n = parseInt(process.env.LLM_MAX_RETRIES ?? '', 10); return Number.isFinite(n) && n >= 0 ? n : 3; })();
  try {
    // The prompts already demand strict JSON; json_object mode guarantees it.
    return await chatJson({ via: 'geminiEngine', key: llmKey, model, prompt, temperature: 0.7, timeoutMs, maxRetries });
  } catch (err) {
    if (err instanceof LlmTruncatedError) {
      captureException(err, { scope: 'llm', model });
      throw err;
    }
    // Name the real reason (e.g. status=404 code=model_decommissioned) instead of axios's opaque
    // "Request failed with status code 404" — from the status and error CODE only, never the
    // provider's message text, which can quote the prompt back.
    const failure = new Error(failureMessage(model, err));
    // Report LLM outages/timeouts so a provider going down — which silently degrades every
    // playlist to the static fallback — is visible. SANITIZED: the raw axios error carries
    // config.headers.Authorization (the key), config.data (the prompt) and request._header;
    // only the wrapper message, the model and the status leave the process.
    captureException(failure, { scope: 'llm', model, status: err.response?.status ?? null });
    throw failure;
  }
}

// ── Response validation ────────────────────────────────────────────────────────

/**
 * Parses and strictly validates the raw string returned by Gemini.
 * Throws a descriptive error on any schema violation so the caller can
 * fall back gracefully rather than propagating corrupt data downstream.
 * @param {string} raw
 * @returns {{ target_bpm, target_energy, target_valence, target_acousticness, seed_artists, seed_genres }}
 */
function _parseAndValidate(raw) {
  // Empty / non-string responses (model returned nothing, a safety block, or a
  // timeout surfaced an undefined body) must fail loudly so the caller falls
  // back — never let them crash on `raw.slice` inside the catch below.
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error('Gemini returned an empty response');
  }

  let parsed;
  try {
    // Strip markdown code fences Gemini sometimes wraps responses in
    const cleaned = raw.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`Gemini returned invalid JSON: ${raw.slice(0, 120)}`);
  }

  for (const field of REQUIRED_FIELDS) {
    if (parsed[field] === undefined || parsed[field] === null) {
      throw new Error(`Gemini response missing required field: ${field}`);
    }
  }

  const inRange = (v) => typeof v === 'number' && v >= 0 && v <= 1;

  // `typeof NaN === 'number'`, so an unconstrained check would let NaN / Infinity
  // / absurd tempos (negative, 9999) through into the recommendations call.
  if (typeof parsed.target_bpm !== 'number' || !Number.isFinite(parsed.target_bpm)
      || parsed.target_bpm < 30 || parsed.target_bpm > 250) {
    throw new Error('target_bpm must be a finite number between 30 and 250');
  }
  if (!inRange(parsed.target_energy)) {
    throw new Error('target_energy must be a number between 0 and 1');
  }
  if (!inRange(parsed.target_valence)) {
    throw new Error('target_valence must be a number between 0 and 1');
  }
  if (!inRange(parsed.target_acousticness)) {
    throw new Error('target_acousticness must be a number between 0 and 1');
  }
  if (!Array.isArray(parsed.seed_artists)) {
    throw new Error('seed_artists must be an array');
  }
  if (!Array.isArray(parsed.seed_genres)) {
    throw new Error('seed_genres must be an array');
  }
  // mood_keywords is the post-audio-features mood signal (e.g. ["calm","lo-fi"]).
  // Optional for back-compat — only validated when the model returns it, and never
  // injected as a default so callers that expect the bare param set stay unaffected.
  if (parsed.mood_keywords !== undefined && !Array.isArray(parsed.mood_keywords)) {
    throw new Error('mood_keywords must be an array');
  }
  // tempo_category — coarse target band (resting/active/peak) the critic matches against.
  // Optional and LENIENT: an invalid value is dropped (never thrown) so a stray pick can't
  // blank a whole generation — applyMoodFallback then derives one from the mood's energy.
  if (parsed.tempo_category !== undefined && !TEMPO_CATEGORIES.includes(parsed.tempo_category)) {
    delete parsed.tempo_category;
  }

  return parsed;
}

// ── Prompt builder ─────────────────────────────────────────────────────────────

// The 15 style keys as the genre words the model reads (wire.js styleKey; spec r16). They replace the
// mood descriptors' genre lists and any taste profile (R-21).
const STYLE_GENRES = Object.freeze({
  pop: 'pop', rock: 'rock', indie: 'indie', elec: 'electronic', hiphop: 'hip hop', rnb: 'r&b', jazz: 'jazz',
  class: 'classical', amb: 'ambient', folk: 'folk', isr: 'israeli', mizr: 'mizrahi', latin: 'latin',
  metal: 'metal', world: 'world music',
});

const cleanStyles = (list) => (Array.isArray(list) ? [...new Set(list.filter((k) => isVocab('styleKey', k)))] : []);
const isAxis = (n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1;

/**
 * The ONLY generation prompt (DEC-215, R-20…R-22). It carries exactly four facts the user chose — the taps, the
 * context, the styles and the excluded styles — and fixed instructions. Nothing else of the user can enter it:
 * the builder takes no other argument. No note or anything derived from one, no heart rate or anything derived
 * from health data (BE-221), no taste profile, no artist or track (Spotify Content, ADR-0011).
 */
function _buildEmotionPrompt({ taps = [], contextKey = null, styles = [], excludeStyles = [] } = {}) {
  const points = (Array.isArray(taps) ? taps : []).filter((t) => t && isAxis(t.x) && isAxis(t.y)).slice(0, 3).map((t) => ({ x: t.x, y: t.y }));
  const ctx = contextKey && isVocab('contextKey', contextKey) ? contextKey : null;
  const avoid = cleanStyles(excludeStyles);
  const chosen = cleanStyles(styles).filter((k) => !avoid.includes(k));
  const allowedKeys = chosen.length ? chosen : VOCAB.styleKey.filter((k) => !avoid.includes(k));
  const allowed = allowedKeys.map((k) => STYLE_GENRES[k]).join(', ');
  const avoidLine = avoid.length ? `\nStyles the listener does not want: ${avoid.map((k) => STYLE_GENRES[k]).join(', ')}.` : '';

  return `You are an expert musicologist choosing music for one listening session.

The listener marked these points on an emotion wheel (x = valence, y = arousal, each from -1 to 1):
${JSON.stringify(points)}
${ctx ? `The listener chose this context: ${ctx}.` : 'The listener chose no context.'}
Styles to draw from: ${allowed}.${avoidLine}

Determine the musical parameters that fit the marked points${ctx ? ' and the chosen context' : ''}. Output ONLY a valid JSON object, no explanation, no markdown, with exactly these fields:
{
  "target_bpm": <number, beats per minute>,
  "target_energy": <number 0-1>,
  "target_valence": <number 0-1>,
  "target_acousticness": <number 0-1>,
  "seed_artists": <always an empty array>,
  "seed_genres": <array of 1-3 genres chosen ONLY from this list: ${allowed}>,
  "mood_keywords": <array of 2-4 short search descriptors for the mood, e.g. "calm", "uplifting", "late night">,
  "tempo_category": <exactly one of "resting" | "active" | "peak">
}`;
}

// ── Gemini call ────────────────────────────────────────────────────────────────

// DATA EGRESS NOTE (audit F16): prompts are sent to the VETTED provider (Groq) — list it
// as a sub-processor in the privacy policy / DPA. Prompts carry NO name/email/userId, NO health
// information or anything derived from it (BE-221), NO note or anything derived from one, and NO
// Spotify Content — only the tapped emotion coords, the chosen context and the chosen styles (DEC-215). The Redis cache key is
// `gemini:<model>:md5(prompt)` and the cached VALUE is only the derived AI params (target_bpm, etc.); the md5 is not reversible. The model is
// in the key so a model switch never replays the previous model's params for the 24 h TTL.
async function _callLlm(prompt) {
  const redis = getRedis();
  const model = _resolveModel();
  let cacheKey = null;

  if (redis) {
    cacheKey = `gemini:${model}:${crypto.createHash('md5').update(prompt).digest('hex')}`;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch { /* cache miss — proceed to API */ }
  }

  const parsed = _parseAndValidate(await _generate(prompt, { model }));

  if (redis && cacheKey) {
    redis.setex(cacheKey, 86_400, JSON.stringify(parsed)).catch(() => {});
  }

  return parsed;
}

// ── Public pipeline ────────────────────────────────────────────────────────────

/**
 * The set's generation (DEC-208, DEC-215). The prompt is built from the taps, the context and the styles only;
 * the model's answer is then completed locally from the mood the taps resolve to (applyMoodFallback), which
 * never leaves the process. A heart rate, stored vitals, a note or a taste profile handed in by an older caller
 * is never read: there is no parameter for any of them.
 *
 * The discovery port is called positionally as `fetchTracks(params, query)` (BE-231): `params` are the local
 * targets the results are filtered by; `query` is the health-free DiscoveryQuery a provider request is built from.
 *
 * @param {{ musicProfile, taps?, emotionTaps?, contextKey?, activity?, styles?, excludeStyles?, fetchTracks }} opts
 *   `emotionTaps` and `activity` are the legacy names (request_playlist); `activity` counts only when it is a
 *   closed context key.
 * @returns {Promise<{ params, query, tracks }>}  `query` is the very DiscoveryQuery the port was called with, so a
 *   caller that must ask the same source again (BE-661's one refresh) sends the same health-free lists, never a rebuilt one.
 */
async function buildEmotionPlaylist({ musicProfile, taps, emotionTaps, contextKey = null, activity = null, styles = [], excludeStyles = [], fetchTracks }) {
  const points = Array.isArray(taps) ? taps : (Array.isArray(emotionTaps) ? emotionTaps : []);
  const ctx = contextKey ?? (isVocab('contextKey', activity) ? activity : null);
  const prompt = _buildEmotionPrompt({ taps: points, contextKey: ctx, styles, excludeStyles });
  const rawParams = await _callLlm(prompt);
  // A chosen context counts as custom intent so the strict mood MERGES rather than overrides, as the chip did.
  const params = applyMoodFallback(rawParams, points, ctx || '', musicProfile);
  const query = toDiscoveryQuery(params);
  return { params, query, tracks: await fetchTracks(params, query) };
}

// ── LLM genre backfill ─────────────────────────────────────────────────────────
// DEC-215 / R-22: no artist name may reach the LLM. The catalogue ingest no longer calls this
// (globalIngest._inferGenresDefault infers nothing). Its one remaining caller is the library backfill in
// musicProfileService.buildProfile, whose allowlist is EMPTY while YOUTUBE_EGRESS_ENABLED is false (which it
// must stay), so no name is ever passed. Deleting it outright waits on the owner's (c) update of
// docs/PRIVACY_DECLARATIONS.md, which cites that sealed line as evidence.
// Spotify increasingly returns EMPTY `genres` arrays for artists, leaving a user's
// genreSet empty so the mood filters can't differentiate. This asks the LLM (Groq)
// for each artist's genres ONCE at profile-build time (background, off the latency-
// sensitive generation path), so generation stays fast AND moods work. Fails open to
// an empty map so a missing/slow LLM never blocks the profile build.
// Cover a WIDE slice of the library so genreSet is rich enough for moods to truly
// diverge (the thin genreSet=4 made every mood feel identical). Batched so a large
// set still resolves within the LLM timeout; batches run in parallel and fail open
// independently.
const MAX_BACKFILL_ARTISTS = Number(process.env.GENRE_BACKFILL_MAX_ARTISTS) || 200;
const BACKFILL_BATCH       = Number(process.env.GENRE_BACKFILL_BATCH) || 40;

async function _inferArtistGenresBatch(names) {
  const prompt = `You are a music genre expert. For each artist below, list 3-6 SPECIFIC sub-genres as short lowercase tags — prefer precise tags ("indie pop", "deep house", "trap metal", "neo-soul", "post-punk") over broad ones ("pop", "rock"). Output ONLY a JSON object whose keys are the EXACT artist names given and whose values are arrays of genre strings — no commentary, no markdown.

Artists:
${names.map((n) => `- ${n}`).join('\n')}`;
  const raw = await _generate(prompt);
  const cleaned = String(raw).replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  return JSON.parse(cleaned);
}

async function inferArtistGenres(artistNames = []) {
  const names = [...new Set((artistNames || []).filter(Boolean))].slice(0, MAX_BACKFILL_ARTISTS);
  if (names.length === 0) return {};

  // The prompt asks for "EXACT artist names" as JSON keys, but the model does not reliably honor
  // that (observed live: Groq consistently lowercases keys regardless of instruction) — a caller
  // doing out[originalCaseName] would silently miss every entry. Map back to the caller's own
  // exact-case input via case-insensitive matching so this function's contract (keyed by the
  // caller's original strings) holds regardless of how the model cases its response.
  const byLower = new Map(names.map(n => [n.toLowerCase().trim(), n]));

  const batches = [];
  for (let i = 0; i < names.length; i += BACKFILL_BATCH) batches.push(names.slice(i, i + BACKFILL_BATCH));

  const out = {};
  const results = await Promise.allSettled(batches.map(_inferArtistGenresBatch));
  for (const r of results) {
    if (r.status !== 'fulfilled' || !r.value) {
      if (r.status === 'rejected') console.warn(`[musicProfile] genre backfill batch failed: ${r.reason?.message}`);
      continue;
    }
    for (const [name, genres] of Object.entries(r.value)) {
      if (Array.isArray(genres)) {
        const clean = genres.filter((g) => typeof g === 'string' && g.trim()).map((g) => g.toLowerCase().trim());
        if (clean.length) {
          const original = byLower.get(String(name).toLowerCase().trim()) ?? name;
          out[original] = [...new Set(clean)];
        }
      }
    }
  }
  return out;
}

module.exports = {
  buildEmotionPlaylist,
  inferArtistGenres,
  // Exported for unit testing
  _parseAndValidate,
  _buildEmotionPrompt,
  STYLE_GENRES,
  TEMPO_CATEGORIES,
};
