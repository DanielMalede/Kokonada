'use strict';

// BE-897: the styles a person chose count in the ranking. This file holds the one piece the diversity pick needs: the genres that NAME a
// chosen style are not "the same genre" for the pick's similarity. Without it the variety step spreads the songs over genres and so
// spreads the person's own style thin ("rock" songs penalised for all being rock). Same artist and the features still count. With no
// chosen style the base similarity is returned as it is.
const { textNamesStyle } = require('../discovery/styleWords');

/**
 * @param {(a, b) => number} base  the similarity the pick already uses
 * @param {string[]} chosen        closed style keys; empty means base itself
 */
function withoutChosenGenres(base, chosen) {
  if (!Array.isArray(chosen) || !chosen.length) return base;
  const cache = new WeakMap();
  const masked = (t) => {
    if (!t || typeof t !== 'object' || !Array.isArray(t.genres) || !t.genres.length) return t;
    let m = cache.get(t);
    if (!m) {
      const genres = t.genres.filter((g) => !textNamesStyle(g, chosen));
      m = genres.length === t.genres.length ? t : { ...t, genres };
      cache.set(t, m);
    }
    return m;
  };
  return (a, b) => base(masked(a), masked(b));
}

module.exports = { withoutChosenGenres };
