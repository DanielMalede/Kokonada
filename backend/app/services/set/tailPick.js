'use strict';

// BE-417: the songs after a press. Pure (no I/O, no clock, no randomness), so it runs inside the compare-and-set that
// stores the press. A set's order is a list of indexes into its pool: the first `order.length` tracks of the pool are
// the built ones in their built order (the base), the rest are the reserve.
//
// The tail is always computed from the base, never from the previous tail, so softer and then livelier is the built
// order again. Songs before `from`, and songs that were heard, are never chosen again while others are left.
//
//   level     no audio features on this path: a track's `side` (-1 softer, 0 the set's own mood, +1 livelier) comes
//             from the search that brought it. One press moves two of every three positions one side over (S, S, B), two
//             or more move them all.
//   measured  tracks have an energy: the head is chosen by score and variety inside the band around the shifted line,
//             the rest by distance from it.

const P = require('./params');
const { CAP } = require('../discovery/varietyPlan');
const { ARTIST_CAP_SET, spaceArtists } = require('../selection/artistSpread');
const { neighbourOf } = require('../moodDescriptors');
const { genresNameStyle } = require('../discovery/styleWords');

const clampSide = (n) => Math.max(-1, Math.min(1, n));
/** How many presses a shift is worth, signed. */
const presses = (shift) => Math.round((Number(shift) || 0) / P.STEER_STEP);
const sideOf = (t) => (t && (t.side === -1 || t.side === 1) ? t.side : 0);
const lower = (v) => String(v).toLowerCase().trim();
const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);
const energyOf = (t) => (isFiniteNum(t?.features?.energy) ? t.features.energy : null);

function excludedBy(pool) {
  const banned = new Set((pool.excludeGenres || []).map(lower));
  const styles = pool.excludeStyles || [];
  // BE-835: an excluded style is met by a whole word in a song's genres (a song with no genres is of no known style)
  return (t) => (banned.size > 0 && (t.genres || []).some((g) => banned.has(lower(g)))) || (styles.length > 0 && genresNameStyle(t.genres, styles));
}

/** The sides no press can reach: no track holds them, no built position can come back over from the other one, and (until the reserve has settled) no search exists that could bring them. */
function missingSides(pool, size, order, settled) {
  const tracks = pool.tracks.slice(0, size);
  const planned = tracks.slice(0, order.length);
  return [-1, 1].filter((d) => !tracks.some((t) => sideOf(t) === d)
    && !planned.some((t) => sideOf(t) === -d)
    && (settled || !neighbourOf(pool.moodKey, d)));
}

/** The indexes free to choose, in pool order, the never-heard ones; the heard ones come only when nothing else is left. */
function freeIndexes({ size, order, from, heard }) {
  const kept = new Set(order.slice(0, from));
  const was = new Set(heard || []);
  const fresh = [];
  const again = [];
  for (let i = 0; i < size; i += 1) if (!kept.has(i)) (was.has(i) ? again : fresh).push(i);
  return { fresh, again };
}

function pickBase({ order, from, heard }) {
  const { fresh, again } = freeIndexes({ size: order.length, order, from, heard });
  return [...order.slice(0, from), ...fresh, ...again].slice(0, order.length);
}

function pickLevel({ pool, size, order, from, shiftAt, heard }) {
  const n = order.length;
  const { fresh, again } = freeIndexes({ size, order, from, heard });
  const banned = excludedBy(pool);
  const cap = Math.min(CAP[pool.variety] ?? Infinity, ARTIST_CAP_SET);
  const nameOf = (i) => lower(pool.tracks[i].artist ?? '');
  // The songs already ahead of `from` were heard: they count toward an artist's limit.
  const played = new Map();
  for (const i of order.slice(0, from)) if (nameOf(i)) played.set(nameOf(i), (played.get(nameOf(i)) ?? 0) + 1);
  const lists = new Map();
  for (const s of [-1, 0, 1]) {
    const kept = [];
    const over = [];
    const per = new Map(played);
    for (const i of fresh) {
      const t = pool.tracks[i];
      if (sideOf(t) !== s) continue;
      const a = nameOf(i);
      const had = a ? per.get(a) ?? 0 : 0;
      if (a) per.set(a, had + 1);
      // The built order already carries the variety step; the cap and the exclusions judge only what the reserve brought.
      // A reserve song without the level of the search that brought it is of no known side.
      if (i >= n && (banned(t) || !isFiniteNum(t.level))) continue;
      (i >= n && had >= cap ? over : kept).push(i);
    }
    lists.set(s, [...kept, ...over]);
  }
  const out = order.slice(0, from);
  let moved = 0;
  for (let p = from; p < n; p += 1) {
    const base = sideOf(pool.tracks[p]);
    const by = presses(shiftAt(p));
    const dir = Math.sign(by);
    let want = base;
    if (Math.abs(by) >= 2) want = clampSide(base + dir);
    else if (by !== 0) { if (moved % 3 !== 2) want = clampSide(base + dir); moved += 1; }
    // A side that runs out: the base side goes on, then any built song still unheard, then a heard one. The side nobody
    // asked for is never opened from the reserve.
    const s = [want, base].find((x) => lists.get(x).length > 0) ?? [0, dir, -dir].find((x) => lists.get(x).some((i) => i < n));
    out.push(s === undefined ? spare(lists, again, out, n) : takeFrom(lists.get(s), s === want || s === base ? null : n));
  }
  // The sides are filled blind to artists, so what comes after `from` is spaced against what was already played
  const at = new Map(out.slice(from).map((i) => [pool.tracks[i], i]));
  const spaced = spaceArtists([...at.keys()], { before: out.slice(0, from).map((i) => pool.tracks[i]), cap });
  return [...out.slice(0, from), ...spaced.map((t) => at.get(t))];
}

// Nothing on the sides this place may use: the earliest built song still unheard (whatever its side), then a heard one; never one
// the order already holds, so no song is served twice and none is lost.
function spare(lists, again, out, n) {
  const unheard = [...lists.values()].flat().filter((i) => i < n).sort((a, b) => a - b)[0];
  if (unheard === undefined) return again.shift() ?? [...Array(n).keys()].find((i) => !out.includes(i));
  for (const list of lists.values()) if (list.includes(unheard)) list.splice(list.indexOf(unheard), 1);
  return unheard;
}

// The first index of a side's list, or its first built one (`below`), taken out of it.
function takeFrom(list, below) {
  const at = below === null ? 0 : list.findIndex((i) => i < below);
  return list.splice(at, 1)[0];
}

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
function nextMeasured(pool, order, from) {
  return mean(order.slice(from).map((i) => energyOf(pool.tracks[i])).filter((e) => e !== null).slice(0, 3));
}

function pickMeasured({ pool, size, order, from, shiftAt, heard }) {
  /* eslint-disable global-require */ // the selection parts load only on the path whose tracks have features
  const { energyAt } = require('./line');
  const { buildTargetsSync } = require('../generation/targetsBuilder');
  const { filterBand } = require('../selection/biosonicBand');
  const { applyHardFilters } = require('../selection/hardFilters');
  const { scoreTrack } = require('../selection/score');
  const { select, similarityByArtistList } = require('../selection/mmr');
  const { withoutChosenGenres } = require('../selection/chosenStyles');
  const { lambdaOrDefault } = require('../selection/variety');
  /* eslint-enable global-require */
  const n = order.length;
  const line = pool.line ?? { start: 0.5, end: 0.5 };
  const { fresh, again } = freeIndexes({ size, order, from, heard });
  const at = new Map(fresh.map((i) => [pool.tracks[i], i]));
  const allowed = applyHardFilters([...at.keys()], { excludeGenres: pool.excludeGenres || [], excludeStyles: pool.excludeStyles || [], provider: 'spotify' });
  const measured = allowed.filter((t) => energyOf(t) !== null);
  const total = shiftAt(n - 1);
  const targets = buildTargetsSync({
    live: { activity: pool.activity ?? null }, moodKey: pool.moodKey ?? null, now: pool.buildAt ?? 0,
    energyLine: { start: line.start + total, end: line.end + total, shape: line.shape ?? null },
  });
  const maxAffinity = measured.reduce((m, t) => Math.max(m, t.affinity ?? 0), 0);
  const scored = filterBand(measured, targets).map((track) => ({
    track,
    ...scoreTrack(track, { targets, maxAffinity, allowGenres: pool.allowGenres || [], chosenStyles: pool.chosenStyles || [], targetMoodKey: pool.moodKey ?? null, now: pool.buildAt ?? 0 }),
  }));
  const headSize = Math.min(P.TAIL_HEAD, n - from);
  const head = select(scored, { k: headSize, lambda: lambdaOrDefault(pool.variety), similarity: withoutChosenGenres(similarityByArtistList, pool.chosenStyles || []) }).map((s) => at.get(s.track));

  const out = order.slice(0, from);
  const used = new Set();
  const take = (list) => {
    const goal = energyAt(line, out.length, n, shiftAt(out.length));
    let best = null;
    for (const i of list) {
      if (used.has(i)) continue;
      const far = Math.abs(energyOf(pool.tracks[i]) - goal);
      if (best === null || far < best.far - 1e-9 || (Math.abs(far - best.far) <= 1e-9 && i < best.i)) best = { i, far };
    }
    if (best) { used.add(best.i); out.push(best.i); }
    return best !== null;
  };
  while (out.length < n && take(head));
  const rest = measured.map((t) => at.get(t));
  while (out.length < n && take(rest));
  // Without an energy, or excluded and still built: only to keep the number of songs, in the built order.
  for (const i of [...fresh, ...again]) if (out.length < n && !used.has(i)) { used.add(i); out.push(i); }
  return out;
}

/**
 * The order after `from` for the shifts in force (`shiftAt(position)`). `dir` is the way a new press asked (0: none).
 * @returns {{ order: number[], changed: boolean, refused: boolean }} `refused`: measured songs held no better answer,
 *   so the tail stays and the press can never act.
 */
function pickTail({ pool, size, order, from, shiftAt, heard = [], dir = 0 }) {
  const same = { order, changed: false, refused: false };
  if (from >= order.length) return same;
  let shifted = false;
  for (let i = from; i < order.length; i += 1) if (presses(shiftAt(i)) !== 0) { shifted = true; break; }
  let next;
  if (!pool) next = pickBase({ order, from, heard });
  else if (pool.mode === 'level') next = pickLevel({ pool, size, order, from, shiftAt, heard });
  else if (!shifted) next = pickBase({ order, from, heard });
  else {
    next = pickMeasured({ pool, size, order, from, shiftAt, heard });
    if (dir !== 0) {
      const was = nextMeasured(pool, order, from);
      const will = nextMeasured(pool, next, from);
      if (was === null || will === null || (will - was) * dir <= 1e-9) return { ...same, refused: true };
    }
  }
  return next.every((v, i) => v === order[i]) ? same : { order: next, changed: true, refused: false };
}

module.exports = { pickTail, presses, missingSides, sideOf };
