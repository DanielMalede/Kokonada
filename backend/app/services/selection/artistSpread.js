'use strict';

// One artist must not fill a set. Pure: no I/O, no clock, no randomness; it reads a song's artist and, for the
// line of a sloped set, its `side`, and nothing about the listener. A limit is never a filter: a song over it goes back,
// and is used when the others are gone.

const ARTIST_CAP_SET = 4;
const ARTIST_CAP_FIRST = 2; // within the first FIRST songs
const FIRST = 10;

/** A song's lead artist, in Spotify's shape (`artists[]`) or ours (`artist`); null when it names none. */
const artistOf = (t) => String(t?.artists?.[0]?.name ?? t?.artist ?? '').trim().toLowerCase() || null;

/** `within`: up to `cap` songs of each artist, the first ones of `list`; `over`: the rest. Both keep the list's order. */
function splitByCap(list, cap, keyOf = artistOf) {
  const within = [];
  const over = [];
  const per = new Map();
  for (const item of list) {
    const a = keyOf(item);
    const had = a === null ? 0 : per.get(a) ?? 0;
    if (a !== null) per.set(a, had + 1);
    (had < cap ? within : over).push(item);
  }
  return { within, over };
}

const sideOf = (t) => (t?.side === -1 || t?.side === 1 ? t.side : 0);

/**
 * The order of `tracks` under the limits, `before` being the songs already played ahead of them. Each place takes the
 * first song left that does not follow its own artist, is inside the set's limit and, in the first ten, inside the
 * first-ten limit; of those, one of the side the given order laid there (the line of a sloped set). When no song passes,
 * the limits are dropped one at a time (first ten, then the set, then the neighbour) and the artist heard least so far
 * goes first. A list that already keeps the rules comes back as it was.
 */
function spaceArtists(tracks, { before = [], cap = ARTIST_CAP_SET } = {}) {
  const heard = new Map();
  const count = (a) => (a === null ? 0 : heard.get(a) ?? 0);
  const note = (a) => { if (a !== null) heard.set(a, count(a) + 1); };
  for (const t of before) note(artistOf(t));
  let last = before.length ? artistOf(before[before.length - 1]) : null;

  const left = tracks.map((t) => ({ t, a: artistOf(t), side: sideOf(t) }));
  const sides = left.map((x) => x.side);
  const apart = (x) => x.a === null || x.a !== last;
  const out = [];
  while (left.length) {
    const position = before.length + out.length;
    const underFirst = (x) => position >= FIRST || count(x.a) < ARTIST_CAP_FIRST;
    const tiers = [
      (x) => apart(x) && count(x.a) < cap && underFirst(x),
      (x) => apart(x) && count(x.a) < cap,
      apart,
      () => true,
    ];
    let at = -1;
    for (let tier = 0; at < 0; tier += 1) {
      let fit = left.map((x, i) => i).filter((i) => tiers[tier](left[i]));
      if (!fit.length) continue;
      if (tier > 0) {
        const least = Math.min(...fit.map((i) => count(left[i].a)));
        fit = fit.filter((i) => count(left[i].a) === least);
      }
      at = fit.find((i) => left[i].side === sides[out.length]) ?? fit[0];
    }
    const [next] = left.splice(at, 1);
    note(next.a);
    last = next.a;
    out.push(next.t);
  }
  return out;
}

/**
 * `list`, which a song that holds the last place follows: when its end and that song would be back to back by one artist, its
 * end goes to the latest earlier place where it meets no song of that artist. The list as it was when there is no such place.
 * `before` are the songs ahead of the list, which keep their places.
 */
function clearOfLast(list, last, before = []) {
  const a = artistOf(last);
  const end = list[list.length - 1];
  if (!end || a === null || artistOf(end) !== a) return list;
  const others = list.slice(0, -1);
  if (!others.length || artistOf(others[others.length - 1]) === a) return list;
  for (let at = others.length - 1; at >= 0; at -= 1) {
    const previous = at > 0 ? others[at - 1] : before[before.length - 1];
    if (artistOf(previous) !== a && artistOf(others[at]) !== a) return [...others.slice(0, at), end, ...others.slice(at)];
  }
  return list;
}

module.exports = { ARTIST_CAP_SET, ARTIST_CAP_FIRST, FIRST, artistOf, splitByCap, spaceArtists, clearOfLast };
