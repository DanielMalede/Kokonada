'use strict';

// Seam SM-1 · track 3's routes: the set and learning routes (H-01…H-11). An array of { path, router }, mounted
// under /api by app/index.js in the order set, offers, account. Only track 3 edits this file. Literal requires
// only (the YouTube seal guard follows every module).

module.exports = [
  { path: '/plan', router: require('../set/plan') },
  { path: '/sets', router: require('../set/sets') },
  { path: '/moments', router: require('../set/moments') },
  { path: '/learned', router: require('../set/learned') },
];
