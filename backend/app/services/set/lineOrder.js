'use strict';

// BE-815: the line of a set that goes softer or livelier, on the path whose songs have no audio features. Pure.
//
// The build asks Spotify for two moods: the start's (the set's own) and the end's, its neighbour on the side the person
// chose. The songs are then ordered over what the set's length can hold, not over the whole list, so the end is heard.
//
// The direction is the plan's own closed choice, never the line: a learned heart-rate bias may have moved that, and the
// words of a search must not carry it (BE-231).

const P = require('./params');
const { neighbourOf } = require('../moodDescriptors');

const SIDE = Object.freeze({ down: -1, up: 1 });

/** Where a set ends: null for `stay`, `auto`, no mood, and a mood with nothing beyond it on that side. */
function slopeOf(plan, moodKey) {
  const side = Object.hasOwn(SIDE, plan?.dir ?? '') ? SIDE[plan.dir] : 0;
  const end = side ? neighbourOf(moodKey, side, { styles: plan.styles ?? [], excludeStyles: plan.excludeStyles ?? [] }) : null;
  return end ? { side, level: end.level, query: end.query } : null;
}

/**
 * The first third of the songs the set can hold is the start's mood, the middle third alternates, the last third and
 * what follows is the end's. With fewer songs than that, the thirds are of the songs there are. A mood that runs short
 * keeps its own end of the line: the start's songs open the set, the end's close it. A permutation; each mood keeps its order.
 */
function orderLine(tracks, { side, setLenMin }) {
  const isEnd = (t) => t.side === side;
  const ends = tracks.filter(isEnd);
  const starts = tracks.filter((t) => !isEnd(t));
  if (!ends.length || !starts.length) return tracks;
  const n = Math.min(tracks.length, Math.ceil(setLenMin / P.LINE_SONG_MIN));
  const wantsEnd = Array.from({ length: n }, (_, p) => {
    if (p < n / 3) return false;
    return p >= (2 * n) / 3 || (p - Math.ceil(n / 3)) % 2 === 1;
  });
  // From the last song back: the end's places while it has songs; then the start's, while it has any left to open with.
  let spare = ends.length;
  for (let p = n - 1; p >= 0; p -= 1) if (wantsEnd[p]) { if (spare > 0) spare -= 1; else wantsEnd[p] = false; }
  let short = wantsEnd.filter((e) => !e).length - starts.length;
  for (let p = n - 1; p >= 0 && short > 0; p -= 1) if (!wantsEnd[p]) { wantsEnd[p] = true; short -= 1; }
  const out = wantsEnd.map((e) => (e ? ends : starts).shift());
  return [...out, ...ends, ...starts];
}

module.exports = { slopeOf, orderLine };
