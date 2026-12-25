'use strict';

// BE-417: the songs a press can choose from (D-07 `...:pool`): the built ones first, in their built order, then a reserve.
// Append-once: after the build only the reserve adds to it, at the end, so an index never changes its song. It lives in
// the live store only, for the set's life; never in Mongo, a log, a prompt or the discovery cache, and `side` and `level`
// never leave the server. No receipt, embedding, heart value or word derived from one is in it.

const { artOf } = require('../../utils/trackArt');
const { canonicalKey } = require('../identity/trackIdentity');
const { MOOD_DESCRIPTORS } = require('../moodDescriptors');
const { STYLE_GENRES, styleKeys } = require('../discovery/styleWords');

const MAX_PLANNED = 50;
const MAX_RESERVE = 50;
const NATIVE = /^spotify:track:[A-Za-z0-9]{22}$/;
const FEATURES = ['energy', 'bpm', 'valence', 'acousticness', 'danceability'];

const isNative = (t) => typeof t?.uri === 'string' && NATIVE.test(t.uri);
const strings = (l) => (Array.isArray(l) ? l.filter((g) => typeof g === 'string') : []);

function featuresOf(f) {
  if (!f || typeof f !== 'object') return null;
  const out = {};
  for (const k of FEATURES) if (typeof f[k] === 'number' && Number.isFinite(f[k])) out[k] = f[k];
  return Object.keys(out).length ? out : null;
}

/** One song of the pool: what a phone is shown (`track`), and what the pick reads (`source`, the selection's own track). */
function poolTrack(track, source = track) {
  const s = source || {};
  const side = s.side === -1 || s.side === 1 ? s.side : 0;
  const features = featuresOf(s.features);
  return {
    id: track.id ?? null,
    uri: track.uri ?? null,
    title: track.title ?? track.name ?? null,
    artist: track.artist ?? track.artists?.[0]?.name ?? null,
    art: artOf(track),
    canonicalKey: s.canonicalKey ?? track.canonicalKey ?? canonicalKey(s),
    genres: strings(s.genres),
    isDiscovery: s.isDiscovery === true,
    affinity: Number.isFinite(s.affinity) ? s.affinity : 0,
    ...(features ? { features } : {}),
    ...(Number.isFinite(s.level) ? { level: s.level } : {}),
    side,
  };
}

/** What S-20 and H-03 send of a pool song. */
const wireTrack = (t) => ({ id: t.id, uri: t.uri, title: t.title, artist: t.artist, art: t.art ?? null });

/**
 * The pool of a built set. `tracks` are the ones the phone got; `built` is what the generation knows of them:
 * { mode, moodKey, activity, allowGenres, excludeGenres, hasTaste, sources (aligned with tracks), reserve }.
 */
function buildPool({ plan = {}, tracks, built = null, now = Date.now() }) {
  const b = built || {};
  const planned = (tracks || []).slice(0, MAX_PLANNED);
  const mood = Object.hasOwn(MOOD_DESCRIPTORS, b.moodKey ?? '') ? b.moodKey : null;
  const level = mood ? MOOD_DESCRIPTORS[mood].energy_floor : null;
  const measured = b.mode === 'measured';
  const songs = planned.map((t, i) => {
    const song = poolTrack(t, { ...t, ...(b.sources?.[i] || {}) });
    return measured || level === null || !song.isDiscovery || song.level !== undefined ? song : { ...song, level };
  });
  const held = new Set(songs.map((t) => t.canonicalKey));
  const reserve = [];
  for (const t of measured && Array.isArray(b.reserve) ? b.reserve : []) {
    if (reserve.length >= MAX_RESERVE) break;
    const song = t && isNative(t) ? poolTrack(t) : null;
    if (!song || held.has(song.canonicalKey)) continue;
    held.add(song.canonicalKey);
    reserve.push(song);
  }
  const l = plan.line;
  const excludedKeys = styleKeys(plan.excludeStyles);
  const chosenKeys = styleKeys(plan.styles).filter((k) => !excludedKeys.includes(k));
  return {
    mode: measured ? 'measured' : 'level',
    moodKey: mood,
    activity: typeof b.activity === 'string' ? b.activity : null,
    buildAt: now,
    variety: plan.variety ?? 'middle',
    // the plan's own line, never the one a learned heart-rate bias moved
    line: l ? { start: l.start, end: l.end, shape: l.shape ?? null } : null,
    allowGenres: strings(b.allowGenres),
    excludeGenres: [...new Set([...strings(b.excludeGenres), ...(plan.excludeStyles || []).map((k) => STYLE_GENRES[k]).filter(Boolean)])],
    // BE-835/BE-897: the closed style keys, for the whole-word exclusion and for the score of a press's pick
    ...(excludedKeys.length ? { excludeStyles: excludedKeys } : {}),
    ...(chosenKeys.length ? { chosenStyles: chosenKeys } : {}),
    hasTaste: b.hasTaste === true,
    tracks: [...songs, ...reserve],
  };
}

module.exports = { buildPool, poolTrack, wireTrack, isNative };
