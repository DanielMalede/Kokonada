'use strict';

// RA-313: a full playlist whose tracks name several artists must stay a full pool at every step that has a plan.
process.env.NODE_ENV = 'test';

const { shapePool, planFor } = require('../app/services/discovery/varietyPlan');

const QUERY = { seed_genres: ['pop', 'rock'], mood_keywords: [], playlist_queries: ['a', 'b', 'c', 'd'] };
const track = (n) => ({
  id: `t${n}`,
  artists: ['a', 'b', 'c'].map((k) => ({ id: `${k}${n}`, name: `${k}${n}` })),
});

test.each(['very_close', 'close', 'varied', 'very_varied'])('%s keeps a full playlist of three-artist tracks', (variety) => {
  const list = Array.from({ length: 60 }, (_, i) => track(i + 1));
  const out = shapePool([list], planFor(variety, QUERY, { limit: 60 }), 60);
  expect(out).toHaveLength(60);
});
