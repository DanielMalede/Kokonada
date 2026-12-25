'use strict';

// BE-703 (settled as BE-772): a raw Spotify track has `name` and `artists: [{ id, name }]` and no `artist` string. The
// identity key read the artist from `track.artist` alone, so two different songs with one title were one song to the
// dedupe, the served ledger and repeat avoidance. These tests run the real identity, pool, hard-filter and ledger code
// on raw Spotify tracks; only the Mongo collection is a stateful in-memory fake (rows kept, queried by user, time, mood).

process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => {
  const rows = [];
  return {
    __rows: rows,
    insertMany: jest.fn(async (docs) => { rows.push(...docs); return docs; }),
    find: jest.fn((q) => ({
      lean: async () => rows.filter((r) => r.userId === q.userId
        && (!q.moodKey || r.moodKey === q.moodKey)
        && (!q.servedAt || r.servedAt >= q.servedAt.$gte)
        && (!q.canonicalKey || q.canonicalKey.$in.includes(r.canonicalKey))),
    })),
  };
});

const ServeEvent = require('../app/models/ServeEvent');
const { canonicalKey, attachCanonicalKeys, legacyKey, isServed, legacyAliases, expandServed } = require('../app/services/identity/trackIdentity');
const { buildPool } = require('../app/services/selection/candidatePool');
const { applyHardFilters } = require('../app/services/selection/hardFilters');
const ledger = require('../app/services/ledger/serveLedger');

// The shape Spotify answers, after the handler's genre tagging: name, artists[], no artist string, no isrc.
const raw = (id, name, artists) => ({ id, uri: `spotify:track:${id}`, name, artists, provider: 'spotify', artistIds: artists.map((a) => a.id), genres: ['pop'] });
const SHARED_TITLE_A = raw('t1', 'Halo', [{ id: 'ar1', name: 'Beyoncé' }]);
const SHARED_TITLE_B = raw('t2', 'Halo', [{ id: 'ar2', name: 'Texas' }]);

beforeEach(() => { ServeEvent.__rows.length = 0; });

describe('canonicalKey of a raw Spotify track (artists list, no artist string)', () => {
  it('two songs with one title by different artists have different keys', () => {
    expect(canonicalKey(SHARED_TITLE_A)).not.toBe(canonicalKey(SHARED_TITLE_B));
  });

  it('reads the first listed artist, as a library copy with an artist string does', () => {
    expect(canonicalKey(SHARED_TITLE_A)).toBe('at:beyonce|halo');
    expect(canonicalKey(SHARED_TITLE_A)).toBe(canonicalKey({ title: 'Halo', artist: 'Beyoncé' }));
  });

  it('an artist string wins over the list, and a list with no usable name gives no artist part', () => {
    expect(canonicalKey({ name: 'Halo', artist: 'Texas', artists: [{ name: 'Beyoncé' }] })).toBe('at:texas|halo');
    expect(canonicalKey({ name: 'Halo', artists: [] })).toBe('at:|halo');
    expect(canonicalKey({ name: 'Halo', artists: [{ id: 'x' }] })).toBe('at:|halo');
    expect(canonicalKey({ name: 'Halo', artists: 'not a list' })).toBe('at:|halo');
  });

  it('an ISRC still wins', () => {
    expect(canonicalKey({ ...SHARED_TITLE_A, isrc: 'USUM71234567' })).toBe('isrc:USUM71234567');
  });
});

describe('the pool keeps both songs, and collapses a discovery copy of a song the person already has', () => {
  it('buildPool keeps two same-title songs by different artists', async () => {
    const pool = await buildPool({ userId: 'u1', musicProfile: { library: [], lastAnalyzed: new Date() }, moodKey: 'm', discoveryTracks: [SHARED_TITLE_A, SHARED_TITLE_B] });
    expect(pool.map((t) => t.id).sort()).toEqual(['t1', 't2']);
  });

  it('a library song and the same song from discovery are one song (library first)', async () => {
    const library = [{ id: 'lib', provider: 'spotify', title: 'Halo', artist: 'Beyoncé', genres: ['pop'], affinity: 5, uri: 'spotify:track:lib' }];
    const pool = await buildPool({ userId: 'u1', musicProfile: { library, lastAnalyzed: new Date() }, moodKey: 'm', discoveryTracks: [SHARED_TITLE_A, SHARED_TITLE_B] });
    expect(pool.map((t) => t.id).sort()).toEqual(['lib', 't2']); // t1 is the library's Halo; t2 is another song
  });
});

describe('the served ledger and repeat avoidance, on the real ledger code', () => {
  const NOW = Date.parse('2026-12-25T12:00:00Z');

  it('serving one of two same-title songs excludes that one and not the other', async () => {
    const [a, b] = attachCanonicalKeys([{ ...SHARED_TITLE_A }, { ...SHARED_TITLE_B }]);
    // what the handler records for a served discovery song: the pool track's own key
    await ledger.recordServes({ userId: 'u1', entries: [{ canonicalKey: a.canonicalKey, moodKey: 'm' }] }, NOW);

    const hard = await ledger.hardExcluded('u1', NOW + 3_600_000);
    expect(hard.has(a.canonicalKey)).toBe(true);
    expect(hard.has(b.canonicalKey)).toBe(false);

    const left = applyHardFilters([a, b], { hardExcluded: hard, provider: 'spotify' });
    expect(left.map((t) => t.id)).toEqual(['t2']);
  });

  it('the exposure the scorer reads is per song, not shared by the title', async () => {
    const [a, b] = attachCanonicalKeys([{ ...SHARED_TITLE_A }, { ...SHARED_TITLE_B }]);
    await ledger.recordServes({ userId: 'u1', entries: [{ canonicalKey: a.canonicalKey, moodKey: 'm' }] }, NOW);
    const exposure = await ledger.getExposure('u1', [a.canonicalKey, b.canonicalKey], NOW + 3_600_000);
    expect(exposure.has(a.canonicalKey)).toBe(true);
    expect(exposure.has(b.canonicalKey)).toBe(false);
  });
});

// A ledger row written before the fix holds the artist-less key `at:|halo`. For as long as the longest window (29 days, the
// serve events' retention) the old form is read as well, so a song heard before is not heard again; a different song with the
// same title is held back by it in that time, exactly as it was before the fix, and no more.
describe('keys the ledger stored before the fix (at:|title) are still read', () => {
  const NOW = Date.parse('2026-12-25T12:00:00Z');

  it('legacyKey is the old artist-less key, only for a track that has an artist list and no artist string', () => {
    expect(legacyKey(SHARED_TITLE_A)).toBe('at:|halo');
    expect(legacyKey({ ...SHARED_TITLE_A, artist: 'Beyoncé' })).toBeNull();
    expect(legacyKey({ name: 'Halo', artists: [] })).toBeNull();
    expect(legacyKey({ ...SHARED_TITLE_A, isrc: 'USUM71234567' })).toBeNull();
    expect(legacyKey(null)).toBeNull();
  });

  it('isServed matches a served set holding either form', () => {
    expect(isServed(new Set(['at:|halo']), SHARED_TITLE_A)).toBe(true);
    expect(isServed(new Set(['at:beyonce|halo']), SHARED_TITLE_A)).toBe(true);
    expect(isServed(new Set(['at:beyonce|halo']), SHARED_TITLE_B)).toBe(false);
    expect(isServed(new Set(), SHARED_TITLE_A)).toBe(false);
  });

  it('a song served under the old key stays excluded in the real pool filter, and a new serve is written under the new key', async () => {
    await ledger.recordServes({ userId: 'u2', entries: [{ canonicalKey: 'at:|halo', moodKey: 'm' }] }, NOW); // as written before the fix
    const pool = attachCanonicalKeys([{ ...SHARED_TITLE_A }, { ...SHARED_TITLE_B }, raw('t3', 'Other', [{ id: 'ar3', name: 'Z' }])]);
    const stored = await ledger.hardExcluded('u2', NOW + 3_600_000);
    const expanded = expandServed(stored, legacyAliases(pool));
    const left = applyHardFilters(pool, { hardExcluded: expanded, provider: 'spotify' });
    expect(left.map((t) => t.id)).toEqual(['t3']); // both Halos are held back, as before the fix; nothing new is lost
    expect(stored.has('at:beyonce|halo')).toBe(false); // the stored set is not changed
  });

  it('exposure rows under the old key count for the song, merged under its new key', async () => {
    await ledger.recordServes({ userId: 'u3', entries: [{ canonicalKey: 'at:|halo', moodKey: 'm' }] }, NOW);
    const pool = attachCanonicalKeys([{ ...SHARED_TITLE_A }]);
    const aliases = legacyAliases(pool);
    const keys = [...pool.map((t) => t.canonicalKey), ...aliases.values()];
    const exposure = await ledger.getExposure('u3', keys, NOW + 3_600_000);
    const merged = expandServed(exposure, aliases);
    expect(merged.get('at:beyonce|halo')).toHaveLength(1);
  });
});
