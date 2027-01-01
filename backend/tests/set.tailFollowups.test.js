'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// The follow-ups of the live steer's reviews (BE-870, 877, 878, 881, 883, 884, 889): one fault a test, on real Mongo, the real
// engine and the real in-process live store.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/services/set/tailReserve', () => ({ install: () => {}, _drain: async () => {} })); // the tests land their own reserve

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const { idOf } = require('./helpers/tailFixtures');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const tailPlaylist = require('../app/services/set/tailPlaylist');
const momentRepo = require('../app/repositories/momentRepo');
const MomentRow = require('../app/models/MomentRow');
const MomentTracks = require('../app/models/MomentTracks');
const Moment = require('../app/models/Moment');
const User = require('../app/models/User');
const LearningRow = require('../app/models/LearningRow');
const NextPlan = require('../app/models/NextPlan');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');
const ConsentRecord = require('../app/models/ConsentRecord');
const { spotifyUnlinkFields, purgeSpotifyData, sweepOwedSpotifyErasures } = require('../app/services/privacy/spotifyErasure');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
let phones;
beforeAll(async () => { stop = await startMongo('kokonada_tail_followups'); });
afterAll(async () => stop());
beforeEach(() => { live._resetMemory(); phones = S.phones(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); });

const grant = (userId) => ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
const accept = (userId, setId, d = -1, offerId = 'o1') => engine.applyHrShift({ userId, setId, d, src: 'hr', offerId, appliesFrom: 'next' });
async function ready({ granted = false, ...opts } = {}) {
  const { userId } = await makeUser();
  if (granted) await grant(userId);
  const setId = await S.playing(userId, { contextUri: 'spotify:playlist:x', ...opts });
  await S.reserve(userId, setId, { softer: 20, livelier: 20 });
  return { userId, setId };
}
const losePool = (userId, setId) => live.del(engine.keyOf.livePool(userId, setId)); // it expired in a long pause
const built = (n) => idOf(`b${n}`);

describe('BE-870: the songs after a change, once the held ones expired', () => {
  test('a withdrawal reaches the phone: the built songs by id, with no title it would have to know', async () => {
    const { userId, setId } = await ready({ granted: true });
    await accept(userId, setId);
    await S.boundary(userId, setId, 1);
    await S.drain();
    const told = phones.tails().length;
    await losePool(userId, setId);
    await engine.eraseHrShifts({ userId });
    await S.drain();
    expect(phones.tails()).toHaveLength(told + 1);
    const tail = phones.tails().at(-1);
    expect(tail).toMatchObject({ rev: 2, fromIndex: 2 });
    expect(tail.tracks).toHaveLength(10);
    expect(tail.tracks[0]).toEqual({ id: built(1), uri: `spotify:track:${built(1)}`, title: null, artist: null, art: null }); // b1 was not heard
    expect((await engine.getSetView({ userId, setId })).tail.tracks.map((t) => t.id)).toEqual(tail.tracks.map((t) => t.id));
  });

  test('a tail that still holds a reserve song cannot be told by id: null, never a list with a hole', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    await S.drain();
    await losePool(userId, setId);
    expect((await engine.getSetView({ userId, setId })).tail).toBeNull();
  });

  test('with the moment\'s songs erased, null', async () => {
    const { userId, setId } = await ready({ granted: true });
    await accept(userId, setId);
    await losePool(userId, setId);
    await MomentTracks.deleteMany({ userId });
    await engine.eraseHrShifts({ userId });
    expect((await engine.getSetView({ userId, setId })).tail).toBeNull();
  });
});

describe('BE-881: a boundary that names another song', () => {
  test('a jump of several places records the song that plays, not the ones the phone never played', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    await S.boundary(userId, setId, 4, { trackId: built(4) }); // the phone went on with the built list
    expect((await S.state(userId, setId)).heard).toEqual([0, 4]);
  });
  test('a jump that names the server\'s own song: the ones between were heard', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    const { order } = await S.state(userId, setId);
    const pool = await S.pool(userId, setId);
    await S.boundary(userId, setId, 3, { trackId: `spotify:track:${pool.tracks[order[3]].id}` });
    expect((await S.state(userId, setId)).heard).toEqual(order.slice(0, 4));
  });
});

describe('BE-883: a press whose row could not be written', () => {
  test('and whose taking back failed too: the phones get the songs the server kept', async () => {
    const { userId, setId } = await ready();
    jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('mongo'));
    const real = live.update;
    let writes = 0;
    jest.spyOn(live, 'update').mockImplementation(async (key, ...rest) => {
      if (key === engine.keyOf.live(userId, setId)) { writes += 1; if (writes === 2) throw new Error('redis'); }
      return real(key, ...rest);
    });
    await expect(S.press(userId, setId, 'softer')).rejects.toThrow('mongo');
    await S.drain();
    const s = await S.state(userId, setId);
    expect(s.rev).toBe(1);
    expect(phones.tails()).toHaveLength(1);
    expect(phones.tails()[0].rev).toBe(1);
  });
});

describe('BE-884: a waiting press replaced once the held songs expired', () => {
  test('the other way undoes it: the built songs again, told by id, and the first press\'s row is gone', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    await S.drain();
    await losePool(userId, setId);
    const ack = await S.press(userId, setId, 'livelier');
    expect(ack).toMatchObject({ ok: true, changed: true, rev: 2 });
    await S.drain();
    const s = await S.state(userId, setId);
    expect(s.order).toEqual([...Array(12).keys()]);
    expect(s.pendingShifts).toEqual([]);
    expect(phones.tails().at(-1).tracks.map((t) => t.id)).toEqual(Array.from({ length: 11 }, (_, i) => built(i + 1)));
    expect((await momentRepo.rowsOf(userId, setId)).map((r) => r.d)).toEqual([1]);
  });
  test('with an earlier press still in force nothing can be chosen: the waiting press, its songs and its row stay', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    await S.boundary(userId, setId, 1);
    await S.press(userId, setId, 'softer');
    const before = await S.state(userId, setId);
    await losePool(userId, setId);
    expect(await S.press(userId, setId, 'livelier')).toMatchObject({ ok: true, changed: false, rev: before.rev });
    const s = await S.state(userId, setId);
    expect([s.order, s.pendingShifts, s.lineShift]).toEqual([before.order, before.pendingShifts, before.lineShift]);
    expect((await momentRepo.rowsOf(userId, setId)).map((r) => r.d)).toEqual([-1, -1, 1]);
  });
  test('its row fails to be written: the first press and its songs are back', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    const before = await S.state(userId, setId);
    await losePool(userId, setId);
    jest.spyOn(momentRepo, 'appendRow').mockRejectedValueOnce(new Error('mongo'));
    await expect(S.press(userId, setId, 'livelier')).rejects.toThrow('mongo');
    const s = await S.state(userId, setId);
    expect([s.order, s.pendingShifts]).toEqual([before.order, before.pendingShifts]);
  });
});

describe('BE-877: what stays in the live state after a withdrawal tells of no heart rate', () => {
  test('the state of a set whose offer was accepted, and of one that never had any, read the same after it', async () => {
    const left = [];
    for (const offered of [true, false]) {
      const { userId, setId } = await ready({ granted: true });
      if (offered) await accept(userId, setId);
      await engine.eraseHrShifts({ userId });
      const { playlistFrozen, hasContext } = await S.state(userId, setId);
      left.push({ playlistFrozen, hasContext });
    }
    expect(left).toEqual([{ playlistFrozen: true, hasContext: true }, { playlistFrozen: true, hasContext: true }]);
  });
  test('a withdrawal of a grant this set was not built under freezes it too', async () => {
    const { userId, setId } = await ready({ granted: true });
    await engine.eraseHrShifts({ userId, grantId: 'a'.repeat(24) });
    expect((await S.state(userId, setId)).playlistFrozen).toBe(true);
  });
  test('a withdrawal that found nothing of the heart still reports nothing erased and tells nobody', async () => {
    const { userId } = await ready({ granted: true });
    expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
    await S.drain();
    expect(phones.tails()).toEqual([]);
  });
});

describe('BE-878: Spotify is disconnected while set_playing runs', () => {
  async function linked() {
    const { userId } = await makeUser();
    const user = await User.findById(userId);
    user.setToken('spotifyToken', { accessToken: 'tok', refreshToken: 'ref', expiresAt: Date.now() + 3_600_000 });
    await user.save();
    return userId;
  }
  // The whole disconnect lands after set_playing read the pending set and before its live state is there.
  async function raced(userId, setId, { purge = true } = {}) {
    const real = momentRepo.createSetMoment;
    jest.spyOn(momentRepo, 'createSetMoment').mockImplementationOnce(async (args) => {
      const out = await real(args);
      await User.updateOne({ _id: userId }, { $set: spotifyUnlinkFields() });
      if (purge) await purgeSpotifyData(userId);
      return out;
    });
    return engine.playing({ userId, payload: { v: 3, setId } });
  }
  test('the set, its pool and its stored songs go, and set_playing is refused', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    expect(await raced(userId, setId)).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    await S.drain();
    expect([...await live.keys(`set:live:${userId}:`), ...await live.keys(`set:pending:${userId}:`)]).toEqual([]);
    expect(await MomentTracks.countDocuments({ userId })).toBe(0);
    expect((await live.get(engine.keyOf.cur(userId))).live).toBeNull();
  });
  test('BE-904: nobody heard it, so no moment is left and nothing is learned', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    await raced(userId, setId);
    await S.drain();
    expect(await Moment.countDocuments({ userId })).toBe(0);
    expect(await LearningRow.countDocuments({ userId })).toBe(0);
  });
  test('BE-904: the disconnect itself ended the set, between its live state and the second look: the same', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    const real = momentRepo.saveTracks;
    jest.spyOn(momentRepo, 'saveTracks').mockImplementationOnce(async (args) => {
      const out = await real(args);
      await User.updateOne({ _id: userId }, { $set: spotifyUnlinkFields() });
      await purgeSpotifyData(userId);
      return out;
    });
    expect(await engine.playing({ userId, payload: { v: 3, setId } })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    await S.drain();
    expect([await Moment.countDocuments({ userId }), await LearningRow.countDocuments({ userId })]).toEqual([0, 0]);
  });
  test('BE-904: the one-time choices are kept for a set that plays', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    const oneShot = { styles: ['jazz'], noLearn: true };
    await nextPlanRepo.getOrCreate(userId);
    await NextPlan.updateOne({ userId }, { $set: { oneShot } });
    await live.update(engine.keyOf.pending(userId, setId), (p) => ({ ...p, built: oneShot }), 600);
    await raced(userId, setId);
    expect((await NextPlan.findOne({ userId }).lean()).oneShot).toMatchObject(oneShot);
  });
  test('BE-904: a purge still owed then finds nothing of the set, and is settled', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    expect((await raced(userId, setId, { purge: false })).ok).toBe(false);
    expect((await User.findById(userId).lean()).spotifyErasurePendingAt).toBeTruthy();
    expect([await MomentTracks.countDocuments({ userId }), ...await live.keys(`set:live:${userId}:`)]).toEqual([0]);
    await sweepOwedSpotifyErasures();
    expect((await User.findById(userId).lean()).spotifyErasurePendingAt).toBeNull();
  });
  test('BE-904: the one-time choices could not be read off: no set is left playing, and the same request starts it', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    jest.spyOn(nextPlanRepo, 'consumeOneShot').mockRejectedValueOnce(new Error('mongo'));
    await expect(engine.playing({ userId, payload: { v: 3, setId } })).rejects.toThrow('mongo');
    expect(await live.keys(`set:live:${userId}:`)).toEqual([]);
    expect((await live.get(engine.keyOf.cur(userId))).live).toBeNull();
    expect(await engine.playing({ userId, payload: { v: 3, setId } })).toMatchObject({ ok: true });
  });
  test('BE-907: the end fails once: the retry still clears the set, and the account is not left playing', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    const realDel = live.del;
    let failed = false;
    const spy = jest.spyOn(live, 'del').mockImplementation(async (key) => {
      if (!failed && key === engine.keyOf.live(userId, setId)) { failed = true; throw new Error('redis down (test)'); }
      return realDel(key);
    });
    await expect(raced(userId, setId)).rejects.toThrow('redis down');
    expect(failed).toBe(true);
    expect(await engine.playing({ userId, payload: { v: 3, setId } })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    spy.mockRestore();
    await S.drain();
    expect([...await live.keys(`set:live:${userId}:`), ...await live.keys(`set:pending:${userId}:`)]).toEqual([]);
    expect((await live.get(engine.keyOf.cur(userId)))?.live ?? null).toBeNull();
    expect(await Moment.countDocuments({ userId })).toBe(0);
  });
  test('a set whose account stays linked plays', async () => {
    const userId = await linked();
    const setId = await S.start(userId);
    expect(await engine.playing({ userId, payload: { v: 3, setId } })).toMatchObject({ ok: true });
    expect((await S.state(userId, setId)).status).toBe('playing');
  });
});

describe('BE-889: the moment keeps `changed` only when it is true', () => {
  const rawRows = async (userId) => (await MomentRow.find({ userId }).lean()).map((r) => r.changed);
  test('a press that changed no song stores no word on it; its answer still says so', async () => {
    const { userId, setId } = await ready();
    for (let i = 0; i < 2; i += 1) expect(await S.press(userId, setId, 'softer')).toMatchObject({ changed: true });
    expect(await S.press(userId, setId, 'softer')).toMatchObject({ changed: false });
    expect(await rawRows(userId)).toEqual([true, true, undefined]);
    expect((await engine.getSetView({ userId, setId })).shifts.map((r) => 'changed' in r)).toEqual([true, true, false]);
  });
  test('the row itself refuses false', async () => {
    const { userId, setId } = await ready();
    const row = { userId, momentId: setId, src: 'user', kind: 'steer', d: 1, atTrack: 1 };
    await expect(MomentRow.create({ ...row, changed: false })).rejects.toThrow(/changed/);
    await expect(MomentRow.create({ ...row, changed: true })).resolves.toBeTruthy();
  });
  test('a false stored before this rule is not told', async () => {
    const { userId, setId } = await ready();
    await S.press(userId, setId, 'softer');
    await MomentRow.collection.updateOne({ momentId: (await Moment.findById(setId))._id }, { $set: { changed: false } });
    expect((await momentRepo.rowsOf(userId, setId)).map((r) => 'changed' in r)).toEqual([false]);
  });
});

describe('BE-882: one line of writes to the account\'s playlist', () => {
  test('a build\'s write waits for the rewrite in flight, and answers what it wrote', async () => {
    const log = [];
    let letGo;
    const held = new Promise((r) => { letGo = r; });
    const first = tailPlaylist.inTurn('u1', async () => { log.push('old set'); await held; log.push('old set landed'); });
    const build = tailPlaylist.inTurn('u1', async () => { log.push('new set'); return 'ctx'; });
    const other = await tailPlaylist.inTurn('u2', async () => 'free');
    expect([other, log]).toEqual(['free', ['old set']]);
    letGo();
    expect(await build).toBe('ctx');
    await first;
    expect(log).toEqual(['old set', 'old set landed', 'new set']);
  });
  test('a write that failed does not stop the next one, and its caller hears of it', async () => {
    const bad = tailPlaylist.inTurn('u1', async () => { throw new Error('403'); });
    const next = tailPlaylist.inTurn('u1', async () => 'ok');
    await expect(bad).rejects.toThrow('403');
    expect(await next).toBe('ok');
  });
});
