'use strict';

// BE-930 (rehearsal R-7): one mood played often ran out of songs, and the person read "server failed". The library is empty for everyone (BE-669),
// so every song of a set comes from discovery, and once each candidate sits in the serve window nothing was left: the L4 last resort replays the
// listener's own library only. The ruling: an old song beats an error screen. With an empty library, after the one bounded refresh has brought
// nothing new, the candidates served LONGEST ago are played again, unserved ones first; the set just played only to fill an answer of fewer than ten.
// The real orchestrator, pipeline and ledger run here; the stores are stateful fakes (no Redis: the ledger reads the Mongo rows).

process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => {
  const rows = [];
  const matches = (r, q) => r.userId === q.userId
    && (q.moodKey === undefined || r.moodKey === q.moodKey)
    && (!q.canonicalKey || q.canonicalKey.$in.includes(r.canonicalKey))
    && (!q.servedAt || r.servedAt >= q.servedAt.$gte);
  return {
    __rows: rows,
    insertMany: jest.fn(async (docs) => { rows.push(...docs); return docs; }),
    find: jest.fn((q) => ({ lean: async () => rows.filter((r) => matches(r, q)) })),
  };
});
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn().mockResolvedValue({ upserted: 0 }),
  queryNear: jest.fn().mockResolvedValue([]),
  use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));

const ServeEvent = require('../app/models/ServeEvent');
const ledger = require('../app/services/ledger/serveLedger');
const { canonicalKey } = require('../app/services/identity/trackIdentity');
const { generateV2 } = require('../app/services/generation/orchestrator');

const USER = 'u-be930';
const HOUR = 3_600_000;
const song = (id, { artist = `Artist ${id}`, genres = ['pop'] } = {}) => ({ id, provider: 'spotify', uri: `spotify:track:${id}`, name: `Song ${id}`, artist, genres, isDiscovery: true });
const POOL = Array.from({ length: 16 }, (_, i) => song(`c${String(i).padStart(2, '0')}`));
const ARGS = {
  userId: USER, musicProfile: { library: [] }, moodKey: 'uplift', provider: 'spotify', aiParams: {},
  targets: { bpmCenter: 120, bpmWidth: 40, energyFloor: 0.2, energyCeiling: 0.9, valenceTarget: 0.6, confidence: 1 }, k: 50,
};
// One build's serves, as the handler records them: every song of a set under that set's id, at one moment.
const served = (tracks, sessionId, hoursAgo) => ledger.recordServes(
  { userId: USER, sessionId, entries: tracks.map((t) => ({ canonicalKey: canonicalKey(t), moodKey: 'uplift' })) },
  Date.now() - hoursAgo * HOUR,
);
const nothingNew = () => jest.fn(async () => []);
const build = (over = {}) => generateV2({ ...ARGS, discoveryTracks: POOL, refreshDiscovery: nothingNew(), ...over });
const ids = (out) => out.merged.map((t) => t.id);

beforeEach(() => {
  ServeEvent.__rows.length = 0;
  ledger._forgetWrites();
  for (const m of ['log', 'warn']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => { jest.restoreAllMocks(); });

// Three sets inside the window: c00-c05 seven hours ago, c06-c11 four hours ago, c12-c15 (the set just played) one hour ago.
async function threeSets() {
  await served(POOL.slice(0, 6), 'set-1', 7);
  await served(POOL.slice(6, 12), 'set-2', 4);
  await served(POOL.slice(12), 'set-3', 1);
}

test('every candidate is in the window and the refresh brings nothing: a set, the longest-ago first, the set just played left out', async () => {
  await threeSets();
  const out = await build();
  expect(ids(out)).toEqual(POOL.slice(0, 12).map((t) => t.id));
  expect(out.telemetry.relaxLevel).toBe(5);
  expect(out.telemetry.replayed).toBe(12);
});

// A playing set adds rows of its own as its songs start (recordStarted), later than the build that wrote all of them at once. The whole set stays
// "the set just played", its songs that have not started too: the newest BUILD (ten or more songs written at one time) marks where it begins.
test('the set still playing is left out whole, its songs not yet started too', async () => {
  await served(POOL.slice(0, 4), 'set-1', 7);
  await served(POOL.slice(4), 'set-2', 1);          // the build of the playing set: twelve songs
  await served([POOL[4]], 'set-2', 0.9);            // and two of them have started since
  await served([POOL[5]], 'set-2', 0.8);
  const out = await build();
  // four older ones, then the playing set fills up to ten with songs it has not started; the two that started (one of them playing now) are not needed
  expect(ids(out)).toEqual([...POOL.slice(0, 4), ...POOL.slice(6, 12)].map((t) => t.id));
});

// The ruling (a set of one or two songs is worse than hearing a recent song): older ones first, and when that gives fewer than ten, the set just
// played fills up to ten, longest ago first, so the song now playing comes last of all.
test('two older songs and the set just played: ten, the two older first', async () => {
  await served(POOL.slice(0, 2), 'set-1', 7);
  await served(POOL.slice(2), 'set-2', 1);
  const out = await build();
  expect(ids(out)).toEqual(POOL.slice(0, 10).map((t) => t.id));
  expect(out.telemetry.replayed).toBe(10);
});

test('nothing older at all, and the fill needs the song now playing: it comes last', async () => {
  await served(POOL.slice(0, 10), 'set-1', 1);
  await served([POOL[0]], 'set-1', 0.9); // started first
  await served([POOL[1]], 'set-1', 0.5); // playing now
  const out = await build({ discoveryTracks: POOL.slice(0, 10) });
  expect(ids(out)).toEqual([...POOL.slice(2, 10), POOL[0], POOL[1]].map((t) => t.id));
});

test('the per-artist cap holds in the fill too: it may leave fewer than ten', async () => {
  const band = Array.from({ length: 12 }, (_, i) => song(`b${i}`, { artist: 'One Band' }));
  await served(band, 'set-1', 1);
  const out = await build({ discoveryTracks: band, variety: 'very_varied' });
  expect(ids(out)).toEqual(['b0', 'b1']);
});

test('one unserved candidate comes first, and the oldest served follow it', async () => {
  await threeSets();
  const unserved = song('new1');
  const out = await build({ discoveryTracks: [...POOL, unserved] });
  expect(ids(out)).toEqual(['new1', ...POOL.slice(0, 12).map((t) => t.id)]);
});

test('an excluded style stays out of the replay', async () => {
  await threeSets();
  const metal = song('metal1', { genres: ['heavy metal'] });
  await served([metal], 'set-0', 7.5);
  const out = await build({ discoveryTracks: [metal, ...POOL], aiParams: { exclude_styles: ['metal'] } });
  expect(ids(out)).not.toContain('metal1');
  expect(ids(out)).toHaveLength(12);
});

test('when only the set just played exists, ten of it are played again: an old song beats an error screen', async () => {
  await served(POOL, 'set-1', 1);
  const out = await build();
  expect(ids(out)).toEqual(POOL.slice(0, 10).map((t) => t.id));
});

test('the step\'s per-artist cap holds: the extras of one artist go to the tail', async () => {
  const same = Array.from({ length: 4 }, (_, i) => song(`s${i}`, { artist: 'One Band' }));
  const others = Array.from({ length: 4 }, (_, i) => song(`o${i}`));
  await served(same, 'set-1', 7);
  await served(others, 'set-2', 5);
  await served([song('last')], 'set-3', 1);
  const out = await build({ discoveryTracks: [...same, ...others, song('last')], variety: 'very_varied' }); // two per artist
  // the older ones first (the extras of the band at their tail), then, being eight, the set just played fills in; the band's own are not
  // back to back while others are left (RA-4: replayed songs are spaced too); the song served last stays last (RA-9)
  expect(ids(out)).toEqual(['s0', 'o0', 's1', 'o1', 'o2', 'o3', 's2', 's3', 'last']);
});

// The limits of a set hold for the replayed songs too; "served longest ago" stays the order among songs the limits treat alike.
const bandPool = () => [
  ...Array.from({ length: 20 }, (_, i) => song(`x${String(i).padStart(2, '0')}`, { artist: 'One Band' })),
  ...Array.from({ length: 30 }, (_, i) => song(`o${String(i).padStart(2, '0')}`)),
];
const band = (t) => t.artist === 'One Band';
const follows = (list) => list.filter((t, i) => i > 0 && band(t) && band(list[i - 1]) && list.slice(i + 1).some((x) => !band(x))).length;

test('a replay of older songs, twenty of one artist among them: two in the first ten, never back to back while others are left', async () => {
  const pool = bandPool();
  await served(pool, 'set-1', 7);
  await served(Array.from({ length: 10 }, (_, i) => song(`l${i}`)), 'set-2', 1); // the set just played, none of it among the candidates
  const out = (await build({ discoveryTracks: pool, variety: 'middle' })).merged;
  expect(out).toHaveLength(50);
  expect(out.slice(0, 10).filter(band)).toHaveLength(2);
  expect(follows(out)).toBe(0);
  const fifth = out.map((t, i) => [t, i]).filter(([t]) => band(t))[4][1];
  expect(out.slice(fifth).every(band)).toBe(true); // every other song comes before the artist's fifth
  expect(out.filter((t) => !band(t)).map((t) => t.id)).toEqual(pool.slice(20).map((t) => t.id)); // the others keep longest-ago order
});

test('the fill from the set just played takes two of the one artist and still makes ten', async () => {
  const pool = bandPool();
  await served(pool, 'set-1', 1);
  const out = (await build({ discoveryTracks: pool, variety: 'middle' })).merged;
  expect(out).toHaveLength(10);
  expect(out.filter(band)).toHaveLength(2);
  expect(follows(out)).toBe(0);
});

test('nothing but one artist, a step without a limit of its own: still ten', async () => {
  const only = Array.from({ length: 12 }, (_, i) => song(`b${i}`, { artist: 'One Band' }));
  await served(only, 'set-1', 1);
  expect((await build({ discoveryTracks: only, variety: 'middle' })).merged).toHaveLength(10);
});

test('the first replayed song does not repeat the artist of the last fresh one', async () => {
  await served([song('r1', { artist: 'One Band' }), song('r2')], 'set-1', 7);
  const fresh = song('f1', { artist: 'One Band' });
  const out = (await build({ discoveryTracks: [fresh, song('r1', { artist: 'One Band' }), song('r2')], variety: 'middle' })).merged;
  expect(out.map((t) => t.id)).toEqual(['f1', 'r2', 'r1']);
});

// BE-930: the song now playing comes last of all. It is the one served after every other.
const bandA = (id) => song(id, { artist: 'Band A' });

test('the song served last stays last, though it is the only one that would part the artist the fresh songs end with', async () => {
  await served([bandA('a1'), bandA('a2')], 'set-1', 7);
  await served([song('b')], 'set-2', 1);
  const out = (await build({ discoveryTracks: [bandA('f'), bandA('a1'), bandA('a2'), song('b')], variety: 'middle' })).merged;
  expect(out.map((t) => t.id)).toEqual(['f', 'a1', 'a2', 'b']);
});

test('the song served last is by an artist another replayed song shares: the two are still not back to back while another can part them', async () => {
  await served([song('x'), bandA('a1')], 'set-1', 7);
  await served([bandA('a2')], 'set-2', 1);
  const out = (await build({ discoveryTracks: [song('f'), song('x'), bandA('a1'), bandA('a2')], variety: 'middle' })).merged;
  expect(out.map((t) => t.id)).toEqual(['f', 'a1', 'x', 'a2']);
});

// RA-10: a build writes all its songs at one time, so the times cannot say which of them plays; the live set can.
test.each([[null], ['middle']])('ten songs served in one call, one of them playing: it comes last (variety %s)', async (variety) => {
  await served(POOL.slice(0, 10), 'set-1', 1);
  const out = await build({ discoveryTracks: POOL.slice(0, 10), variety, playingSong: async () => POOL[3].id });
  expect(out.merged).toHaveLength(10);
  expect(ids(out)[9]).toBe('c03');
});

test('a reserve song that started earlier is not held in place of the song playing now', async () => {
  await served(POOL.slice(0, 10), 'set-1', 1);
  await served([POOL[7]], 'set-1', 0.5); // started after the build, and over
  const out = await build({ discoveryTracks: POOL.slice(0, 10), variety: 'middle', playingSong: async () => `spotify:track:${POOL[2].id}` });
  expect(out.merged).toHaveLength(10);
  expect(ids(out)[9]).toBe('c02');
});

test('the song playing now is among the older ones: it comes last and the set is no shorter', async () => {
  await served(POOL.slice(0, 6), 'set-1', 7);
  await served(POOL.slice(6), 'set-2', 1);
  const out = await build({ playingSong: async () => POOL[0].id });
  expect(out.merged).toHaveLength(10);
  expect(ids(out).at(-1)).toBe('c00');
});

test('the song playing now is not needed for the ten: it is left out, and the set is still ten', async () => {
  await served(POOL.slice(0, 12), 'set-1', 1);
  const out = await build({ discoveryTracks: POOL.slice(0, 12), playingSong: async () => POOL[0].id });
  expect(ids(out)).toEqual(POOL.slice(1, 11).map((t) => t.id));
});

test.each([
  ['there is no live set', async () => null],
  ['it cannot be read', async () => { throw new Error('store away'); }],
])('%s: the replay is as it was', async (_name, playingSong) => {
  await served(POOL.slice(0, 10), 'set-1', 1);
  await served([POOL[1]], 'set-1', 0.5);
  const out = await build({ discoveryTracks: POOL.slice(0, 10), variety: 'middle', playingSong });
  expect(ids(out)).toEqual([...POOL.slice(0, 1), ...POOL.slice(2, 10), POOL[1]].map((t) => t.id));
});

test('the song playing now is the only one replayed: the joint before it is still parted', async () => {
  await served([bandA('a')], 'set-1', 1);
  const out = await build({ discoveryTracks: [song('x'), bandA('f'), bandA('a')], variety: 'middle' });
  expect(ids(out)).toEqual(['f', 'x', 'a']);
});

// RA-13: a replayed song never moves ahead of an unheard one, so two replayed songs that only an unheard one could part stay together.
test('unserved first holds at the joint: no replayed song is moved among the unheard ones', async () => {
  await served([bandA('a1')], 'set-1', 7);
  await served([bandA('a2')], 'set-2', 1);
  const out = await build({ discoveryTracks: [song('x'), song('y'), bandA('a1'), bandA('a2')], variety: 'middle' });
  expect(ids(out).slice(0, 2).sort()).toEqual(['x', 'y']);
  expect(ids(out).slice(2)).toEqual(['a1', 'a2']);
});

test('ten or more unserved candidates: nothing is replayed', async () => {
  await served(POOL.slice(0, 6), 'set-1', 7);
  const out = await build();
  expect(ids(out).sort()).toEqual(POOL.slice(6).map((t) => t.id));
  expect(out.telemetry.replayed).toBeUndefined();
});

test('a refresh that brings fresh songs is used, and they come first', async () => {
  await threeSets();
  const fresh = [song('f1'), song('f2')];
  const out = await build({ refreshDiscovery: jest.fn(async () => fresh) });
  expect(ids(out).slice(0, 2).sort()).toEqual(['f1', 'f2']);
  expect(ids(out).slice(2)).toEqual(POOL.slice(0, 12).map((t) => t.id));
});

test('a listener with a library is not replayed this way (the library last resort is theirs)', async () => {
  await threeSets();
  const mine = song('mine');
  mine.isDiscovery = false;
  await served([mine], 'set-0', 7.5);
  const out = await build({ musicProfile: { library: [mine] } });
  expect(out.telemetry.replayed).toBeUndefined();
});

test('a ledger that cannot say when songs were served leaves the answer as it was: fail open, never a failed build', async () => {
  await threeSets();
  jest.spyOn(ledger, 'lastServed').mockRejectedValue(new Error('mongo down'));
  const out = await build();
  expect(out.merged).toEqual([]);
});
