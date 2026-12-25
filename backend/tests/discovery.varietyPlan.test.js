'use strict';

// "כמה גיוון" on the Spotify path (VECTOR_DISCOVERY off): what each step asks Spotify for. A pure module, so the
// laws are pinned here; the requests it makes and what the listener hears are pinned in variety.spotifyPath.test.js.
//  - null, `middle` and anything unknown are today's behaviour: no plan at all.
//  - A step never sends more requests than today's pass could (Q searches + 1 read + one fixed block of genre pages).
//  - Only genres the person's own plan allows are ever added, and an excluded one is never sent.

const { planFor, shapeQuery, shapePool, genreQuotas } = require('../app/services/discovery/varietyPlan');
const { toDiscoveryQuery } = require('../app/services/discovery/discoveryQuery');

const STEPS = ['very_close', 'close', 'middle', 'varied', 'very_varied'];
const Q4 = toDiscoveryQuery({ seed_genres: ['ambient', 'chill', 'piano'], mood_keywords: ['calm'], playlist_queries: ['a', 'b', 'c', 'd'] });
const STYLE_WORDS = { pop: 'pop', rock: 'rock', indie: 'indie', elec: 'electronic', jazz: 'jazz', amb: 'ambient', folk: 'folk', hiphop: 'hip hop' };
const track = (id, artist) => ({ id, artists: [{ id: artist, name: artist }] });

describe('planFor', () => {
  test('null, middle and an unknown step are today: no plan', () => {
    expect(planFor(null, Q4)).toBeNull();
    expect(planFor(undefined, Q4)).toBeNull();
    expect(planFor('middle', Q4)).toBeNull();
    expect(planFor('wildly', Q4)).toBeNull();
  });

  test('the sources widen with the step and the per-artist cap falls', () => {
    const plan = Object.fromEntries(STEPS.filter((s) => s !== 'middle').map((s) => [s, planFor(s, Q4)]));
    expect(plan.very_close.reads).toBe(1);
    expect(plan.close.reads).toBe(1); // below middle nothing is narrower than today's single playlist
    expect(plan.close.reads).toBeGreaterThanOrEqual(plan.very_close.reads);
    expect(plan.varied.reads).toBeGreaterThanOrEqual(plan.close.reads);
    expect(plan.very_varied.reads).toBeGreaterThan(plan.varied.reads);
    expect(plan.very_varied.cap).toBeLessThan(plan.varied.cap);
    expect(plan.varied.cap).toBeLessThan(plan.close.cap);
    expect([plan.very_close.seeds, plan.close.seeds, plan.varied.seeds, plan.very_varied.seeds]).toEqual([1, 2, 4, 5]);
    expect(plan.very_close.spread).toBe(false);
    expect(plan.very_varied.spread).toBe(true);
  });

  test.each([0, 1, 2, 3, 4])('no step sends more requests than today (searches + reads <= Q + 1), Q = %i', (n) => {
    const q = toDiscoveryQuery({ seed_genres: ['ambient'], playlist_queries: ['a', 'b', 'c', 'd'].slice(0, n) });
    for (const s of STEPS) {
      const p = planFor(s, q);
      if (!p) continue;
      expect(p.searches + p.reads).toBeLessThanOrEqual(n === 0 ? 0 : n + 1);
      expect(p.searches).toBeLessThanOrEqual(n);
    }
  });
});

describe('genreQuotas: the same number of genre pages whatever the number of genres', () => {
  test.each([1, 2, 3, 4, 5])('%i genres', (g) => {
    const q = genreQuotas(g, 60);
    expect(q).toHaveLength(g);
    expect(q.reduce((a, b) => a + b, 0)).toBe(60);
    expect(q.reduce((a, b) => a + Math.ceil(b / 10), 0)).toBe(6); // six pages of ten, as today's three genres take
    expect(q.every((n) => n % 10 === 0)).toBe(true);
    expect(q[0]).toBe(Math.max(...q)); // the first (most relevant) genre takes the odd page
  });
});

describe('shapeQuery', () => {
  const args = (over) => ({ params: { allow_genres: ['ambient', 'chill', 'piano', 'lo-fi', 'downtempo', 'classical'], exclude_genres: [] }, styles: [], excludeStyles: [], styleWords: STYLE_WORDS, ...over });

  test('middle and null leave the query as it is (the same object)', () => {
    expect(shapeQuery(Q4, { ...args(), variety: 'middle' })).toBe(Q4);
    expect(shapeQuery(Q4, { ...args(), variety: null })).toBe(Q4);
  });

  test('very_close keeps one genre, close two; varied and very_varied add allowed ones up to four and five', () => {
    const seeds = (v) => [...shapeQuery(Q4, { ...args(), variety: v }).seed_genres];
    expect(seeds('very_close')).toEqual(['ambient']);
    expect(seeds('close')).toEqual(['ambient', 'chill']);
    expect(seeds('varied')).toEqual(['ambient', 'chill', 'piano', 'lo-fi']);
    expect(seeds('very_varied')).toEqual(['ambient', 'chill', 'piano', 'lo-fi', 'downtempo']);
  });

  test('the playlist queries and mood words are never touched', () => {
    const out = shapeQuery(Q4, { ...args(), variety: 'very_varied' });
    expect([...out.playlist_queries]).toEqual([...Q4.playlist_queries]);
    expect([...out.mood_keywords]).toEqual([...Q4.mood_keywords]);
  });

  test('a style the person excluded is never added, and never kept, at any step', () => {
    for (const v of STEPS) {
      const out = shapeQuery(Q4, { ...args({ params: { allow_genres: ['ambient', 'chill', 'piano', 'lo-fi', 'jazz', 'folk'], exclude_genres: ['lo-fi'] }, excludeStyles: ['jazz', 'amb'] }), variety: v });
      if (v === 'middle') continue; // today's query, untouched by this feature
      const sent = [...out.seed_genres].map((g) => g.toLowerCase());
      expect(sent).not.toContain('lo-fi'); // the mood's own exclude list
      expect(sent).not.toContain('jazz'); // the person's excluded style
      expect(sent).not.toContain('ambient'); // an excluded style that was among the seeds is dropped
    }
  });

  test('locked styles win: with styles chosen only those genres are added', () => {
    const out = shapeQuery(Q4, { ...args({ styles: ['folk', 'indie'] }), variety: 'very_varied' });
    const sent = [...out.seed_genres];
    expect(sent).toEqual(expect.arrayContaining(['folk', 'indie']));
    for (const g of sent.filter((x) => !Q4.seed_genres.includes(x))) expect(['folk', 'indie']).toContain(g);
    expect(sent).not.toContain('lo-fi');
    expect(sent).not.toContain('downtempo');
  });

  test('with locked styles, narrowing keeps the seeds the person locked first', () => {
    const q = toDiscoveryQuery({ seed_genres: ['chill', 'piano', 'folk'], playlist_queries: ['a'] });
    const out = shapeQuery(q, { ...args({ styles: ['folk'] }), variety: 'very_close' });
    expect([...out.seed_genres]).toEqual(['folk']);
  });

  test('nothing about the person goes in: only the allow list, the locked words and the query itself are read', () => {
    const out = shapeQuery(Q4, { ...args({ params: { allow_genres: ['ambient', 'chill', 'piano', 'x'], exclude_genres: [], tapX: 0.9, heartRate: 120, mood_keywords: ['angry'] } }), variety: 'very_varied' });
    expect([...out.mood_keywords]).toEqual(['calm']);
    expect(JSON.stringify(out)).not.toMatch(/angry|0\.9|120/);
  });
});

describe('shapePool', () => {
  const l1 = ['a', 'a', 'a', 'b', 'c', 'c'].map((a, i) => track(`x${i}`, a));
  const l2 = ['d', 'd', 'e', 'a', 'f'].map((a, i) => track(`y${i}`, a));

  test('a plan with no cap and no spread is the lists one after the other, without repeats', () => {
    const dup = track('x0', 'a');
    const out = shapePool([l1, [dup, ...l2]], { spread: false, cap: Infinity }, 60);
    expect(out.map((t) => t.id)).toEqual([...l1, ...l2].map((t) => t.id));
  });

  test('spread takes one from each list in turn, so the head of the list mixes the sources', () => {
    const out = shapePool([l1, l2], { spread: true, cap: Infinity }, 60);
    expect(out.slice(0, 4).map((t) => t.id)).toEqual(['x0', 'y0', 'x1', 'y1']);
  });

  test('the cap moves an artist\'s extra tracks to the tail; nothing is lost while there is room', () => {
    const out = shapePool([l1, l2], { spread: true, cap: 2 }, 60);
    expect(out).toHaveLength(l1.length + l2.length);
    const head = out.slice(0, 8);
    const per = {};
    for (const t of head) per[t.artists[0].id] = (per[t.artists[0].id] || 0) + 1;
    expect(Math.max(...Object.values(per))).toBeLessThanOrEqual(2);
    expect(new Set(out.map((t) => t.id)).size).toBe(out.length);
  });

  test('the limit trims the tail only', () => {
    const out = shapePool([l1, l2], { spread: true, cap: 1 }, 5);
    expect(out).toHaveLength(5);
    expect(new Set(out.map((t) => t.artists[0].id)).size).toBe(5);
  });

  // RA-313: this case used to pin "at most 50 distinct artists, the first fifty tracks": it kept 17 of 60 tracks that each name three
  // artists. The pool keeps its tracks now and the 50-id limit sits where the ids are read (tagSpotifyDiscovery, lead artists first).
  test('keeps every track of a full list however many artists it names: the 50-id limit is the tag lookup\'s, not the pool\'s', () => {
    const many = Array.from({ length: 60 }, (_, i) => track(`m${i}`, `artist${i}`));
    const out = shapePool([many], { spread: false, cap: Infinity }, 60);
    expect(out).toHaveLength(60);
    expect(out.map((t) => t.id)).toEqual(many.map((t) => t.id)); // in order
    const dup = Array.from({ length: 60 }, (_, i) => track(`d${i}`, `artist${i % 10}`)); // 10 artists: nothing is dropped
    expect(shapePool([dup], { spread: false, cap: Infinity }, 60)).toHaveLength(60);
  });

  test('tracks without an id or an artist are kept in order and never crash the cap', () => {
    const odd = [{ id: 'z1' }, { id: 'z2', artists: [] }, null, { artists: [{ id: 'q' }] }, track('z3', 'k')];
    const out = shapePool([odd], { spread: false, cap: 1 }, 60);
    expect(out.map((t) => t.id)).toEqual(['z1', 'z2', 'z3']);
  });
});
