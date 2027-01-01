'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-417: what a changed set leaves behind (D-04: the songs that were heard), what a phone that was away gets (H-03), and what the
// trail says of a press that changed no song (MB-763).

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const momentRepo = require('../app/repositories/momentRepo');
const MomentTracks = require('../app/models/MomentTracks');
const { idOf } = require('./helpers/tailFixtures');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_tail_moment'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); S.phones(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });
async function ready() {
  const { userId } = await makeUser();
  const setId = await S.playing(userId);
  await S.reserve(userId, setId);
  return { userId, setId };
}
const kept = async (userId, setId) => (await MomentTracks.findOne({ userId, momentId: setId }).lean());

test.each([
  ['the phone ends it', (u, id) => engine.end({ userId: u, payload: { v: 3, setId: id, reason: 'user_stopped' } })],
  ['the server ends it', (u, id) => engine.serverEnd({ userId: u, setId: id, reason: 'other_phone' })],
])('%s: the moment holds the songs heard, in order, ids only, with the age it had', async (_name, end) => {
  const { userId, setId } = await ready();
  const before = await kept(userId, setId);
  expect(before.tracks).toHaveLength(12); // the built list, should the server die
  await S.press(userId, setId, 'softer');
  await S.boundary(userId, setId, 1);
  await S.boundary(userId, setId, 2);
  await S.boundary(userId, setId, 1, { cause: 'previous' });
  await end(userId, setId);
  const after = await kept(userId, setId);
  expect(after.tracks).toEqual([{ id: idOf('b0') }, { id: idOf('s0') }, { id: idOf('s1') }]);
  expect([after.createdAt, after.expiresAt]).toEqual([before.createdAt, before.expiresAt]);
});

// BE-930 (RA-10): the next build asks which song plays, by id alone.
test('currentSongOf: the id of the song the playing set is on, and nothing for another account or once it ended', async () => {
  const { userId, setId } = await ready();
  expect(await engine.currentSongOf(userId)).toBe(idOf('b0'));
  await S.boundary(userId, setId, 1);
  await S.boundary(userId, setId, 2);
  expect(await engine.currentSongOf(userId)).toBe(idOf('b2'));
  expect(await engine.currentSongOf((await makeUser()).userId)).toBeNull();
  await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } });
  expect(await engine.currentSongOf(userId)).toBeNull();
});

test('a list that was erased before the end is not written again', async () => {
  const { userId, setId } = await ready();
  await MomentTracks.deleteMany({ userId });
  await engine.end({ userId, payload: { v: 3, setId, reason: 'user_stopped' } });
  expect(await kept(userId, setId)).toBeNull();
});

test('H-03: null while the songs are the built ones; then the whole tail; null once the set ended', async () => {
  const { userId, setId } = await ready();
  const tail = async () => (await engine.getSetView({ userId, setId })).tail;
  expect(await tail()).toBeNull();
  await S.press(userId, setId, 'softer');
  await S.boundary(userId, setId, 1);
  const t = await tail();
  expect(t).toMatchObject({ rev: 1, fromIndex: 2 });
  expect(S.sides(t.tracks).slice(0, 4)).toEqual([-1, 0, -1, -1]);
  expect(Object.keys(t.tracks[0]).sort()).toEqual(['art', 'artist', 'id', 'title', 'uri']);
  await engine.end({ userId, payload: { v: 3, setId, reason: 'completed' } });
  expect(await tail()).toBeNull();
});

test('S-05 trackId: the song the phone really plays takes its place in the order, and the one it stood for is not lost', async () => {
  const { userId, setId } = await ready();
  await S.press(userId, setId, 'softer');
  await S.boundary(userId, setId, 1, { trackId: idOf('b1') }); // the phone was ahead of the change
  const s = await S.state(userId, setId);
  expect(s.order[1]).toBe(1);
  expect(s.heard).toEqual([0, 1]);
  expect(new Set(s.order).size).toBe(12);
  await S.boundary(userId, setId, 2, { trackId: idOf('notOfThisSet') });
  await S.boundary(userId, setId, 3, { trackId: { $ne: null } });
  expect((await S.state(userId, setId)).order).toEqual(s.order);
});

test('MB-763: the trail says whether a press changed the songs, and is corrected when they come later', async () => {
  const { userId } = await makeUser();
  const setId = await S.start(userId);
  await S.play(userId, setId);
  await require('../app/services/set/tailReserve')._drain();
  const trail = async () => (await momentRepo.rowsOf(userId, setId)).map((r) => [r.d, r.changed]);
  await live.update(engine.keyOf.live(userId, setId), (c) => ({ ...c, reserve: 'fetching', noSide: [] }), 3600); // still on its way
  await S.press(userId, setId, 'softer');
  expect(await trail()).toEqual([[-1, undefined]]); // BE-889: only a true is kept
  const [told] = (await engine.getSetView({ userId, setId })).shifts;
  expect(told).toMatchObject({ kind: 'steer', d: -1 });
  expect(told).not.toHaveProperty('changed');
  await S.reserve(userId, setId);
  expect(await trail()).toEqual([[-1, true]]);
  await S.press(userId, setId, 'softer');
  await S.press(userId, setId, 'softer');
  expect(await trail()).toEqual([[-1, true], [-1, true], [-1, undefined]]);
});

test('the songs held expire in a long pause: a press then changes nothing and says so', async () => {
  const { userId, setId } = await ready();
  await S.press(userId, setId, 'softer');
  const before = await S.state(userId, setId);
  await live.del(engine.keyOf.livePool(userId, setId));
  expect(await S.press(userId, setId, 'softer')).toMatchObject({ ok: true, changed: false, rev: 1 });
  expect((await S.state(userId, setId)).order).toEqual(before.order);
});

test('the songs held live one set length, not the live state\'s hours of grace', async () => {
  const set = jest.spyOn(live, 'set');
  const { userId } = await makeUser();
  const setId = await S.playing(userId);
  const ttl = (key) => set.mock.calls.filter((c) => c[0] === key).at(-1)[2];
  expect(ttl(engine.keyOf.livePool(userId, setId))).toBe(40 * 60);
  expect(ttl(engine.keyOf.live(userId, setId))).toBeGreaterThan(40 * 60);
});
