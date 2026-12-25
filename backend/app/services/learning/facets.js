'use strict';

// The facet grammar of the learning ledger (D-05, ADR-0019): `<cond>.<target>`.
//   cond:   tap.<pos_low|pos_high|neg_low|neg_high|neutral> · ctx.<contextKey> · time.<morning|midday|evening|night>
//           · style.<styleKey> · after.<too_soft|too_lively>
//   target: energy · tempo · acoustic · start · fit
// There is no slot for a heart rate, a body word, an offer, a skip, "לא הסגנון", "ואיך עכשיו?", a track or an
// artist, so none can ever be a row. Pure: no I/O.

const { VOCAB } = require('../../contracts/wire');
const { centroid } = require('../set/line');

const QUADRANTS = Object.freeze(['pos_low', 'pos_high', 'neg_low', 'neg_high', 'neutral']);
const TIMES = Object.freeze(['morning', 'midday', 'evening', 'night']);
const AFTER = Object.freeze(['too_soft', 'too_lively']);
const TARGETS = Object.freeze(['energy', 'tempo', 'acoustic', 'start', 'fit']);

const alt = (xs) => xs.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const FACET_RE = new RegExp(
  `^(?:tap\\.(?:${alt(QUADRANTS)})|ctx\\.(?:${alt(VOCAB.contextKey)})|time\\.(?:${alt(TIMES)})`
  + `|style\\.(?:${alt(VOCAB.styleKey)})|after\\.(?:${alt(AFTER)}))\\.(?:${alt(TARGETS)})$`,
);

const isFacetKey = (k) => typeof k === 'string' && FACET_RE.test(k);

/** Every facet key the grammar allows: the closed set a stored pseudonym is mapped back through (SEC-379-5). */
const ALL_FACET_KEYS = Object.freeze([
  ...QUADRANTS.map((q) => `tap.${q}`), ...VOCAB.contextKey.map((c) => `ctx.${c}`), ...TIMES.map((t) => `time.${t}`),
  ...VOCAB.styleKey.map((s) => `style.${s}`), ...AFTER.map((a) => `after.${a}`),
].flatMap((cond) => TARGETS.map((t) => `${cond}.${t}`)).filter(isFacetKey));

const NEUTRAL_R = 0.2;

function tapQuadrant(taps) {
  const { x, y } = centroid(taps);
  if (Math.abs(x) < NEUTRAL_R && Math.abs(y) < NEUTRAL_R) return 'neutral';
  return `${x >= 0 ? 'pos' : 'neg'}_${y >= 0 ? 'high' : 'low'}`;
}

/** Bucket of the hour at `date`, in the user's offset (minutes east of UTC; the server's when unknown). */
function timeBucket(date, tzOffsetMin = null) {
  const d = new Date(date);
  const offset = Number.isFinite(tzOffsetMin) ? tzOffsetMin : -d.getTimezoneOffset();
  const h = (((d.getUTCHours() * 60 + d.getUTCMinutes() + offset) / 60) % 24 + 24) % 24;
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 17) return 'midday';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/** The conditions a moment had: its taps' quadrant, its context, its hour, its styles. */
function condsOf({ taps, contextKey = null, styles = [], createdAt, tzOffsetMin = null }) {
  const out = [`tap.${tapQuadrant(taps)}`];
  if (contextKey && VOCAB.contextKey.includes(contextKey)) out.push(`ctx.${contextKey}`);
  if (createdAt) out.push(`time.${timeBucket(createdAt, tzOffsetMin)}`);
  for (const s of styles || []) if (VOCAB.styleKey.includes(s)) out.push(`style.${s}`);
  return out;
}

/** The copy key "מה Kokonada למדה" renders for a folded facet; the server sends no sentence. */
function copyKeyOf(facetKey, value) {
  const target = facetKey.slice(facetKey.lastIndexOf('.') + 1);
  let word;
  if (target === 'fit') word = value > 0 ? 'fits' : value < 0 ? 'misses' : 'mixed';
  else word = value > 0 ? 'livelier' : value < 0 ? 'softer' : 'steadier';
  return `learned.${facetKey}.${word}`;
}

module.exports = { FACET_RE, isFacetKey, ALL_FACET_KEYS, tapQuadrant, timeBucket, condsOf, copyKeyOf, QUADRANTS, TIMES, TARGETS };
