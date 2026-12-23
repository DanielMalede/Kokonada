'use strict';

// BE-053 (CMP-139) S3 — services/privacy/spotifyRevocation.js on REAL MongoDB, with the real spotify
// service, the real purge and the real disconnect controller. Only Spotify's token endpoint (axios)
// and Redis (a stateful key set with real SCAN MATCH glob semantics) are faked.
//
// The owner's rulings of 2026-12-09: every confirmed invalid_grant is purged (F0); and the hold is
// bounded — a marker SPOTIFY_REVOCATION_HOLD_MAX_DAYS (4) or more days old is confirmed in the run
// even when the breaker holds or the run halted, unless a re-check in that run succeeds.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  const globToRegex = (glob) => new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  const fake = {
    __keys: keys,
    scan: async (_c, _m, pattern) => ['0', [...keys].filter((k) => globToRegex(pattern).test(k))],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
    // The keys here hold no values; a disconnect first reads the user's set index (RA-1, #379), and no set plays.
    get: async () => null,
  };
  return { getRedis: () => fake, __fake: fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const PlaylistSession = require('../app/models/PlaylistSession');
const ServeEvent = require('../app/models/ServeEvent');
const MusicProfile = require('../app/models/MusicProfile');
const UnclassifiedTrack = require('../app/models/UnclassifiedTrack');
const { __fake: redis } = require('../app/config/redis');
const { spotifyDisconnect } = require('../app/controllers/integrationsController');
const { sweepOwedSpotifyErasures } = require('../app/services/privacy/spotifyErasure');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(180000);

const DAY = 24 * 3600 * 1000;
const ENV_KEYS = ['SPOTIFY_TOKEN_HEALTH_BATCH', 'SPOTIFY_REVOCATION_CONFIRM_DAYS', 'SPOTIFY_REVOCATION_HOLD_MAX_DAYS',
  'SPOTIFY_REVOCATION_BREAKER_MIN', 'SPOTIFY_REVOCATION_BREAKER_RATIO'];

let mem;
let logs;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User, PlaylistSession, ServeEvent, MusicProfile, UnclassifiedTrack].map((M) => M.deleteMany({})));
  redis.__keys.clear();
  for (const k of ENV_KEYS) delete process.env[k];
  behaviour.clear();
  axios.post.mockReset();
  axios.post.mockImplementation(fakeTokenEndpoint);
  logs = [];
  for (const m of ['log', 'info', 'warn', 'error']) {
    jest.spyOn(console, m).mockImplementation((...args) => { logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')); });
  }
});
afterEach(() => jest.restoreAllMocks());

// ── Spotify's token endpoint, keyed by the refresh token each user holds ────────────────────────────
const behaviour = new Map(); // refresh token → 'ok' | 'grant' | 'client' | 'transient'
const httpErr = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });
async function fakeTokenEndpoint(_url, body) {
  const rt = body.get('refresh_token');
  const b = behaviour.get(rt) || 'ok';
  if (b === 'grant') throw httpErr(400, { error: 'invalid_grant', error_description: 'Refresh token revoked' });
  if (b === 'client') throw httpErr(401, { error: 'invalid_client' });
  if (b === 'transient') throw httpErr(503, undefined);
  return { data: { access_token: `at-${rt}-${Date.now()}`, expires_in: 3600 } }; // no rotation: the map stays keyed
}
const refreshCalls = () => axios.post.mock.calls.map(([, body]) => body.get('refresh_token'));

// ── Fixtures ─────────────────────────────────────────────────────────────────────────────────────────
let seq = 0;
async function seedUser({ rt = `rt-${++seq}`, markedDaysAgo = null, now = Date.now(), linked = true, deleted = false, data = true } = {}) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${seq}-${Math.random()}`, email: `person${seq}@example.test`,
    musicProvider: linked ? 'spotify' : null, spotifyScopes: 'streaming', spotifySessionPlaylistId: linked ? 'hidden-pl' : null,
    deletedAt: deleted ? new Date(now - DAY) : null,
  });
  if (linked) user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: rt, expiresAt: now + 3600e3 });
  await user.save();
  if (markedDaysAgo !== null) {
    await User.updateOne({ _id: user._id }, { $set: { spotifyRevocationSuspectedAt: new Date(now - markedDaysAgo * DAY) } });
  }
  const userId = user._id;
  if (data) {
    await PlaylistSession.create({
      userId, emotionTaps: [{ x: 0.1, y: 0.2 }], moodKey: 'calm', musicProvider: 'spotify', targetGenres: ['indie'],
      externalPlaylistId: 'hidden-ext', trackIds: ['trk1'], trackKeys: ['isrc:AAA'], trackSummary: [{ id: 'trk1', title: 'Song A', artist: 'Artist A' }],
    });
    await ServeEvent.create({ userId, canonicalKey: 'isrc:AAA', servedAt: new Date() });
    await MusicProfile.create({ userId, library: [{ id: 'trk1', provider: 'spotify' }] });
    await UnclassifiedTrack.create({ userId, track: { id: 'trk1', provider: 'spotify', title: 'Song A', artist: 'Artist A' } });
    redis.__keys.add(`ledger:${userId}:global`);
  }
  return { userId: String(userId), rt };
}

async function spotifyRowsOf(userId) {
  return {
    sessions: await PlaylistSession.countDocuments({ userId, 'trackIds.0': { $exists: true } }),
    serveEvents: await ServeEvent.countDocuments({ userId }),
    profiles: await MusicProfile.countDocuments({ userId }),
    unclassified: await UnclassifiedTrack.countDocuments({ userId }),
    redisKeys: [...redis.__keys].filter((k) => k.includes(String(userId))).length,
  };
}
const HELD = { sessions: 1, serveEvents: 1, profiles: 1, unclassified: 1, redisKeys: 1 };
const ERASED = { sessions: 0, serveEvents: 0, profiles: 0, unclassified: 0, redisKeys: 0 };
const userOf = (id) => User.findById(id).lean();
const isPurged = async (id) => {
  const u = await userOf(id);
  return u.spotifyToken === null && JSON.stringify(await spotifyRowsOf(id)) === JSON.stringify(ERASED);
};

// ── Health pass ─────────────────────────────────────────────────────────────────────────────────────
describe('the daily token-health pass', () => {
  it('refreshes only linked, non-deleted users, in batches, and an alive grant changes nothing', async () => {
    process.env.SPOTIFY_TOKEN_HEALTH_BATCH = '2';
    const linked = [];
    for (let i = 0; i < 5; i += 1) linked.push(await seedUser());
    const unlinked = await seedUser({ linked: false });
    const deleted = await seedUser({ deleted: true });

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ checked: 5, alive: 5, marked: 0, cleared: 0, confirmed: 0, forced: 0, held: 0, transient: 0, breaker: 'closed', recheckErrors: 0, purgeFailures: 0 });
    expect(refreshCalls().sort()).toEqual(linked.map((u) => u.rt).sort());
    expect(refreshCalls()).not.toContain(deleted.rt);
    for (const u of [...linked, unlinked, deleted]) expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a fresh invalid_grant marks the account and deletes nothing', async () => {
    const u = await seedUser();
    behaviour.set(u.rt, 'grant');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ checked: 1, marked: 1, confirmed: 0 });
    const doc = await userOf(u.userId);
    expect(doc.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
    expect(doc.spotifyToken).not.toBeNull();
    expect(doc.spotifyErasurePendingAt).toBeNull();
    expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a marked account whose grant works again is cleared', async () => {
    const u = await seedUser({ markedDaysAgo: 2 });
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ alive: 1, cleared: 1, confirmed: 0 });
    expect((await userOf(u.userId)).spotifyRevocationSuspectedAt).toBeNull();
    expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a transient failure marks nothing and holds a due marker', async () => {
    const fresh = await seedUser();
    const due = await seedUser({ markedDaysAgo: 2 });
    behaviour.set(fresh.rt, 'transient');
    behaviour.set(due.rt, 'transient');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ checked: 2, transient: 2, marked: 0, confirmed: 0, overdue: 1, held: 1 }); // RA-4: a due mark held by a transient re-check is held
    expect((await userOf(fresh.userId)).spotifyRevocationSuspectedAt).toBeNull();
    expect((await userOf(due.userId)).spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
    expect(await spotifyRowsOf(due.userId)).toEqual(HELD);
  });
});

// ── The confirm ─────────────────────────────────────────────────────────────────────────────────────
describe('the confirm after SPOTIFY_REVOCATION_CONFIRM_DAYS', () => {
  it('a marker 3 days old that still gets invalid_grant is confirmed: unlinked, erasure recorded then finished', async () => {
    const u = await seedUser({ markedDaysAgo: 3 });
    behaviour.set(u.rt, 'grant');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ checked: 1, confirmed: 1, forced: 0, purgeFailures: 0, breaker: 'closed' });
    const doc = await userOf(u.userId);
    expect(doc).toMatchObject({
      spotifyToken: null, musicProvider: null, spotifyScopes: '', spotifySessionPlaylistId: null,
      spotifyErasurePendingAt: null, spotifyRevocationSuspectedAt: null,
    });
    expect(await spotifyRowsOf(u.userId)).toEqual(ERASED);
  });

  it('a marker younger than the confirm window is not confirmed', async () => {
    const u = await seedUser({ markedDaysAgo: 1 });
    behaviour.set(u.rt, 'grant');
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ marked: 1, confirmed: 0 });
    expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a reconnect that lands before the unlink write is skipped: the new link is kept, nothing deleted', async () => {
    const u = await seedUser({ markedDaysAgo: 3 });
    behaviour.set(u.rt, 'grant');
    const realUpdateOne = User.updateOne.bind(User);
    jest.spyOn(User, 'updateOne').mockImplementation(async (filter, update, ...rest) => {
      if (update?.$set && 'spotifyToken' in update.$set && update.$set.spotifyToken === null && filter['spotifyToken.blob']) {
        const fresh = await User.findById(u.userId);
        fresh.setToken('spotifyToken', { accessToken: 'new-at', refreshToken: 'rt-new', expiresAt: Date.now() + 3600e3 });
        fresh.spotifyRevocationSuspectedAt = null;
        await fresh.save();
      }
      return realUpdateOne(filter, update, ...rest);
    });

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ confirmed: 0, purgeFailures: 0 });
    const doc = await User.findById(u.userId);
    expect(doc.getToken('spotifyToken').refreshToken).toBe('rt-new');
    expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a run repeated twice changes nothing the second time', async () => {
    const a = await seedUser({ markedDaysAgo: 3 });
    const b = await seedUser();
    const c = await seedUser({ markedDaysAgo: 1 });
    behaviour.set(a.rt, 'grant');
    behaviour.set(c.rt, 'grant');

    await revocation.runTokenHealth();
    const snapshot = async () => JSON.stringify(await Promise.all([a, b, c].map(async (u) => {
      // A health refresh stores a new access token every run by design; what must not change is whether
      // the account is linked, its markers, and its data.
      const { updatedAt, spotifyToken, ...doc } = await userOf(u.userId); // eslint-disable-line no-unused-vars
      return [doc, !!spotifyToken, await spotifyRowsOf(u.userId)];
    })));
    const before = await snapshot();
    const second = await revocation.runTokenHealth();

    expect(second).toMatchObject({ confirmed: 0, forced: 0, purgeFailures: 0 });
    expect(await snapshot()).toBe(before);
  });

  it('a purge that fails leaves the erasure owed (unlinked), and the next sweepOwedSpotifyErasures finishes it', async () => {
    const u = await seedUser({ markedDaysAgo: 3 });
    behaviour.set(u.rt, 'grant');
    const fail = () => Object.assign(new Error('x'), { name: 'MongoNetworkError' });
    jest.spyOn(ServeEvent, 'deleteMany').mockRejectedValueOnce(fail()).mockRejectedValueOnce(fail()); // the inline retry fails too
    const startedAt = Date.now();

    const r = await revocation.runTokenHealth({ now: startedAt - 3600e3 }); // a run that started an hour ago

    expect(r).toMatchObject({ confirmed: 0, purgeFailures: 1, recheckErrors: 0 });
    const owed = await userOf(u.userId);
    expect(owed.spotifyToken).toBeNull();
    expect(owed.spotifyErasurePendingAt).toBeInstanceOf(Date);
    // RA-2: stamped when the unlink happened, not with the run's start time.
    expect(owed.spotifyErasurePendingAt.getTime()).toBeGreaterThanOrEqual(startedAt);
    expect(owed.spotifyRevocationErasedAt.getTime()).toBeGreaterThanOrEqual(startedAt);
    expect((await spotifyRowsOf(u.userId)).serveEvents).toBe(1);

    await expect(sweepOwedSpotifyErasures()).resolves.toMatchObject({ count: 1, failed: 0 });
    expect((await userOf(u.userId)).spotifyErasurePendingAt).toBeNull();
    expect(await spotifyRowsOf(u.userId)).toEqual(ERASED);
  });
});

// RA-2: a purge that fails once is retried in the same confirm before it is left to sessionTrim.
it('a purge that fails once is retried inline and completes', async () => {
  const u = await seedUser({ markedDaysAgo: 3 });
  behaviour.set(u.rt, 'grant');
  jest.spyOn(ServeEvent, 'deleteMany').mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'MongoNetworkError' }));

  const r = await revocation.runTokenHealth();

  expect(r).toMatchObject({ confirmed: 1, purgeFailures: 0 });
  expect(await isPurged(u.userId)).toBe(true);
  expect((await userOf(u.userId)).spotifyErasurePendingAt).toBeNull();
});

// Architect 3 (at 4df7b53): an unlink write that throws unlinked nothing and owes nothing — a
// recheckError, not a purge failure; the mark stays for the next run.
it('an unlink write that throws counts recheckErrors, owes nothing, and keeps the mark', async () => {
  const u = await seedUser({ markedDaysAgo: 3 });
  behaviour.set(u.rt, 'grant');
  const realUpdateOne = User.updateOne.bind(User);
  jest.spyOn(User, 'updateOne').mockImplementation((filter, update, ...rest) => (
    update?.$set && 'spotifyToken' in update.$set && update.$set.spotifyToken === null
      ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoNetworkError' }))
      : realUpdateOne(filter, update, ...rest)
  ));

  const r = await revocation.runTokenHealth();

  expect(r).toMatchObject({ confirmed: 0, recheckErrors: 1, purgeFailures: 0 });
  const doc = await userOf(u.userId);
  expect(doc.spotifyToken).not.toBeNull();
  expect(doc.spotifyErasurePendingAt).toBeNull();
  expect(doc.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
  expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
});

// RA-7: a re-check that errors on our side (the token write keeps failing) is a recheckError, never a
// purge failure, and erases nothing.
it('a re-check that errors on our side counts recheckErrors and erases nothing', async () => {
  const spotify = require('../app/services/spotify');
  spotify._setTokenWriteBackoff([1, 1]);
  const u = await seedUser({ markedDaysAgo: 1 });
  const realUpdateOne = User.updateOne.bind(User);
  jest.spyOn(User, 'updateOne').mockImplementation((filter, update, ...rest) => (
    update?.$set?.spotifyToken ? Promise.reject(Object.assign(new Error('x'), { name: 'MongoNetworkError' })) : realUpdateOne(filter, update, ...rest)
  ));
  try {
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ checked: 1, recheckErrors: 1, purgeFailures: 0, confirmed: 0 });
  } finally {
    spotify._setTokenWriteBackoff();
  }
  expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
});

// ── Parity with the in-app disconnect ──────────────────────────────────────────────────────────────
describe('parity: a confirmed revocation erases exactly what an in-app disconnect erases', () => {
  it('twin users end with identical User fields and identical purge counts', async () => {
    const viaDisconnect = await seedUser();
    const viaRevocation = await seedUser({ markedDaysAgo: 3 });
    behaviour.set(viaRevocation.rt, 'grant');

    const authUser = await User.findById(viaDisconnect.userId).select('-spotifyToken -youtubeMusicToken -wearableToken');
    const next = jest.fn();
    await spotifyDisconnect({ user: authUser }, { json: jest.fn() }, next);
    expect(next).not.toHaveBeenCalled();
    const disconnectCounts = logs.filter((l) => l.startsWith('[spotifyErasure]'));
    logs.length = 0;

    await revocation.runTokenHealth();
    const revocationCounts = logs.filter((l) => l.startsWith('[spotifyErasure]'));

    expect(disconnectCounts).toHaveLength(1);
    expect(revocationCounts).toEqual(disconnectCounts);
    // RA-25 (#379 round 2): the set end that runs before the purge finds no set and fails nothing.
    expect([...disconnectCounts, ...revocationCounts].filter((l) => l.includes('set end failed'))).toEqual([]);
    const FIELDS = ['musicProvider', 'spotifyToken', 'spotifyScopes', 'spotifySessionPlaylistId', 'spotifyErasurePendingAt', 'spotifyRevocationSuspectedAt'];
    const pick = (doc) => Object.fromEntries(FIELDS.map((f) => [f, doc[f]]));
    expect(pick(await userOf(viaRevocation.userId))).toEqual(pick(await userOf(viaDisconnect.userId)));
    expect(await spotifyRowsOf(viaRevocation.userId)).toEqual(await spotifyRowsOf(viaDisconnect.userId));
    expect(await spotifyRowsOf(viaRevocation.userId)).toEqual(ERASED);
  });
});

// ── Breakers ─────────────────────────────────────────────────────────────────────────────────────────
describe('the breakers', () => {
  it('a burst of 20 invalid_client marks nothing, purges nothing, and halts at the first one', async () => {
    const users = [];
    for (let i = 0; i < 20; i += 1) users.push(await seedUser({ markedDaysAgo: i < 5 ? 2 : null }));
    for (const u of users) behaviour.set(u.rt, 'client');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ checked: 1, marked: 0, confirmed: 0, forced: 0, breaker: 'open' });
    expect(axios.post).toHaveBeenCalledTimes(1);
    for (const u of users) expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
    expect(await User.countDocuments({ spotifyRevocationSuspectedAt: { $ne: null } })).toBe(5);
    expect(await User.countDocuments({ spotifyToken: null })).toBe(0);
  });

  it('10 invalid_grant over 2 days among 20 linked are held; once 7 recover, the other 3 are purged', async () => {
    const users = [];
    for (let i = 0; i < 20; i += 1) users.push(await seedUser({ markedDaysAgo: i < 10 ? 2 : null }));
    const marked = users.slice(0, 10);
    for (const u of marked) behaviour.set(u.rt, 'grant');

    const first = await revocation.runTokenHealth();
    expect(first).toMatchObject({ confirmed: 0, held: 10, forced: 0, breaker: 'held' });
    for (const u of users) expect(await spotifyRowsOf(u.userId)).toEqual(HELD);

    for (const u of marked.slice(0, 7)) behaviour.set(u.rt, 'ok');
    const second = await revocation.runTokenHealth();

    expect(second).toMatchObject({ cleared: 7, confirmed: 3, held: 0, breaker: 'closed' });
    for (const u of marked.slice(0, 7)) expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
    for (const u of marked.slice(7)) expect(await isPurged(u.userId)).toBe(true);
  });
});

// ── The hold bound (owner, 2026-12-09: "until day 5, then delete") ─────────────────────────────────
describe('the hold is bounded at SPOTIFY_REVOCATION_HOLD_MAX_DAYS', () => {
  it('(a)+(b) the breaker holds: a 4-day marker is confirmed and purged (forced), the 2-day ones are held', async () => {
    const users = [];
    for (let i = 0; i < 20; i += 1) users.push(await seedUser({ markedDaysAgo: i === 0 ? 4 : (i < 10 ? 2 : null) }));
    for (const u of users.slice(0, 10)) behaviour.set(u.rt, 'grant');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ breaker: 'held', held: 9, confirmed: 1, forced: 1 });
    expect(await isPurged(users[0].userId)).toBe(true);
    for (const u of users.slice(1, 10)) expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('(c) the run halts on invalid_client: a 4-day marker is purged without a re-check; a 2-day one is held', async () => {
    // The marked set is re-checked first (RA-2), in _id order: the halting account is the first marked one.
    const first = await seedUser({ markedDaysAgo: 1 });
    const old = await seedUser({ markedDaysAgo: 4 });
    const young = await seedUser({ markedDaysAgo: 2 });
    behaviour.set(first.rt, 'client');

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ breaker: 'open', checked: 1, confirmed: 1, forced: 1 });
    expect(refreshCalls()).toEqual([first.rt]); // no re-check after the halt
    expect(await isPurged(old.userId)).toBe(true);
    expect(await spotifyRowsOf(young.userId)).toEqual(HELD);
    expect(await spotifyRowsOf(first.userId)).toEqual(HELD);
  });

  it('(d) a 4-day marker whose re-check succeeds is cleared and not purged', async () => {
    const u = await seedUser({ markedDaysAgo: 4 });
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ cleared: 1, confirmed: 0, forced: 0 });
    expect((await userOf(u.userId)).spotifyRevocationSuspectedAt).toBeNull();
    expect(await spotifyRowsOf(u.userId)).toEqual(HELD);
  });

  it('a 4-day marker whose re-check fails transiently is confirmed (forced), not held again', async () => {
    const u = await seedUser({ markedDaysAgo: 4 });
    behaviour.set(u.rt, 'transient');
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ transient: 1, confirmed: 1, forced: 1 });
    expect(await isPurged(u.userId)).toBe(true);
  });

  it('a 4-day marker with a clean breaker and invalid_grant is an ordinary confirm, not forced', async () => {
    const u = await seedUser({ markedDaysAgo: 4 });
    behaviour.set(u.rt, 'grant');
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ confirmed: 1, forced: 0 });
    expect(await isPurged(u.userId)).toBe(true);
  });
});

// Measured from the REVOCATION, as Spotify Terms V11 count it (V.8; Appendix A §5 ¶3: 5 days from the
// user's revocation; compliance-auditor F1 on #365 at 4df7b53), not from our mark. Daily runs start at one
// clock time. The worst case for a revocation that the daily pass finds: it lands just after the previous
// run checked the account, so the mark comes one run later, on the general pass. A mark made by in-app use
// just before a run is the other case. Erasure time = the start of the run that confirms (the marked set
// goes first, RA-2). The owner's ruling of 2026-12-09 ("shorten by a day"): confirm on day 2, hold to day 3.
describe('the clock across daily runs, measured from the revocation', () => {
  let RUN0;
  const runAt = (k) => RUN0 + k * DAY;
  const MIN = 60 * 1000;
  const setMark = (userId, at) => User.updateOne({ _id: userId }, { $set: { spotifyRevocationSuspectedAt: new Date(at) } });
  // Runs k = from..to; returns { k, run } of the first run that erased the account, or null.
  async function runDays(u, from, to, before = async () => {}) {
    for (let k = from; k <= to; k += 1) {
      await before(k);
      const r = await revocation.runTokenHealth({ now: runAt(k) });
      if (await isPurged(u.userId)) return { k, run: r };
    }
    return null;
  }

  it('found by the daily pass, ordinary: erased on run 3, under 4 days after the revocation', async () => {
    RUN0 = Date.now() - DAY; // run 1 (the one that marks, with the real clock) is the present
    const u = await seedUser();
    await revocation.runTokenHealth({ now: runAt(0) }); // run 0 checks the account: alive
    expect((await userOf(u.userId)).spotifyRevocationSuspectedAt).toBeNull();
    const revokedAt = runAt(0) + MIN; // the user revokes just after run 0 checked the account
    behaviour.set(u.rt, 'grant');

    expect(await revocation.runTokenHealth({ now: runAt(1) })).toMatchObject({ marked: 1, confirmed: 0 });
    const erased = await runDays(u, 2, 6);

    expect(erased).toMatchObject({ k: 3, run: { confirmed: 1, forced: 0 } });
    const fromRevocation = runAt(erased.k) - revokedAt;
    expect(fromRevocation).toBeLessThan(4 * DAY);
    expect(fromRevocation).toBe(3 * DAY - MIN); // the worst case: 2 days 23 h 59 min
  });

  it('found by the daily pass, held by the breaker: force-erased on run 4, under 4.5 days after the revocation', async () => {
    RUN0 = Date.now() - DAY;
    const u = await seedUser();
    // Ten other marked accounts keep the breaker held every run (their marks are renewed before each run,
    // so they are never due themselves).
    const crowd = [];
    for (let i = 0; i < 10; i += 1) crowd.push(await seedUser());
    for (const c of crowd) behaviour.set(c.rt, 'grant');
    const renewCrowd = async (k) => { for (const c of crowd) await setMark(c.userId, runAt(k) - 60 * MIN); };
    await revocation.runTokenHealth({ now: runAt(0) });
    const revokedAt = runAt(0) + MIN;
    behaviour.set(u.rt, 'grant');

    await renewCrowd(1);
    expect(await revocation.runTokenHealth({ now: runAt(1) })).toMatchObject({ breaker: 'held' });
    expect((await userOf(u.userId)).spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
    const erased = await runDays(u, 2, 7, renewCrowd);

    expect(erased).toMatchObject({ k: 4, run: { breaker: 'held', confirmed: 1, forced: 1 } });
    const fromRevocation = runAt(erased.k) - revokedAt;
    expect(fromRevocation).toBeLessThan(4.5 * DAY);
    expect(fromRevocation).toBe(4 * DAY - MIN); // the worst case: 3 days 23 h 59 min
  });

  it('a mark made by in-app use just before a run: erased on run 2, never on run 1, under 4 days after the revocation', async () => {
    RUN0 = Date.now();
    const u = await seedUser();
    behaviour.set(u.rt, 'grant');
    const revokedAt = runAt(0) - 5 * MIN; // revoked, then the app is used at once: marked just before run 0
    const markedAt = revokedAt + MIN;
    await setMark(u.userId, markedAt);

    const erased = await runDays(u, 1, 6);

    expect(erased).toMatchObject({ k: 2, run: { confirmed: 1, forced: 0 } }); // run 1 is 1 day after: not due
    expect(runAt(erased.k) - revokedAt).toBeLessThan(4 * DAY);
    expect(runAt(erased.k) - markedAt).toBeGreaterThanOrEqual(2 * DAY - revocation.REVOCATION_DAY_GRACE_MS);
  });

  it('a mark made by in-app use just before a run, held by the breaker: force-erased under 4.5 days after the revocation', async () => {
    RUN0 = Date.now();
    const u = await seedUser();
    const crowd = [];
    for (let i = 0; i < 10; i += 1) crowd.push(await seedUser());
    for (const c of [u, ...crowd]) behaviour.set(c.rt, 'grant');
    const renewCrowd = async (k) => { for (const c of crowd) await setMark(c.userId, runAt(k) - 60 * MIN); };
    const revokedAt = runAt(0) - 5 * MIN;
    await setMark(u.userId, revokedAt + MIN);

    const erased = await runDays(u, 1, 6, renewCrowd);

    expect(erased).toMatchObject({ k: 3, run: { breaker: 'held', forced: 1 } });
    expect(runAt(erased.k) - revokedAt).toBeLessThan(4.5 * DAY);
  });

  it('the grace is longer than a health pass and much shorter than a day', () => {
    expect(revocation.REVOCATION_DAY_GRACE_MS).toBe(2 * 3600 * 1000);
  });
});

// ── Configuration ──────────────────────────────────────────────────────────────────────────────────
describe('configuration clamps', () => {
  // The owner's ruling of 2026-12-09 ("shorten by a day"; compliance F1): confirm [1, 2], hold [confirm + 1, 3].
  it('the confirm window is clamped to [1, 2] days and the hold bound to [confirm + 1, 3]', () => {
    expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, breakerMin: 3, breakerRatio: 0.1, batch: 100, clamped: false });
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '10';
    process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = '30';
    expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: true });
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = 'junk';
    process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = '-1';
    expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: true });
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '1';
    process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = '2';
    expect(revocation._config()).toMatchObject({ confirmDays: 1, holdMaxDays: 2, clamped: false });
  });

  // RA-1: a confirm window below 1 day would confirm a mark in the run that made it, and a hold bound at
  // or below the window would leave no held day for the breaker.
  it('a confirm window below 1 day falls back to 2; a hold bound at or below it is raised to confirm + 1', () => {
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '0.5';
    expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: true });
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '2';
    process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = '1';
    expect(revocation._config()).toMatchObject({ confirmDays: 2, holdMaxDays: 3, clamped: true });
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '1';
    process.env.SPOTIFY_REVOCATION_HOLD_MAX_DAYS = '1';
    expect(revocation._config()).toMatchObject({ confirmDays: 1, holdMaxDays: 2, clamped: true });
  });

  it('a clamped value is named in the run line (config=clamped), and only then', async () => {
    await revocation.runTokenHealth();
    expect(logs.find((l) => l.startsWith('[spotifyRevocation]'))).not.toMatch(/config=/);
    logs.length = 0;
    process.env.SPOTIFY_REVOCATION_CONFIRM_DAYS = '0';
    await revocation.runTokenHealth();
    expect(logs.find((l) => l.startsWith('[spotifyRevocation]'))).toMatch(/ config=clamped( |$)/);
  });
});

// ── The log line (T1) ─────────────────────────────────────────────────────────────────────────────
describe('the run log', () => {
  it('is one counts-only line and carries no id, email or token', async () => {
    const a = await seedUser({ markedDaysAgo: 3 });
    const b = await seedUser();
    const c = await seedUser({ markedDaysAgo: 4 });
    behaviour.set(a.rt, 'grant');
    behaviour.set(b.rt, 'grant');
    behaviour.set(c.rt, 'transient');

    await revocation.runTokenHealth();

    const lines = logs.filter((l) => l.includes('[spotifyRevocation]'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[spotifyRevocation\] checked=\d+ alive=\d+ marked=\d+ cleared=\d+ confirmed=\d+ forced=\d+ held=\d+ overdue=\d+ transient=\d+ ratelimited=\d+ breaker=(closed|held|open) recheckErrors=\d+ purgeFailures=\d+ durationMs=\d+$/);
    const all = logs.join('\n');
    expect(all).not.toMatch(/[0-9a-f]{24}/i);
    expect(all).not.toMatch(/@example\.test/);
    expect(all).not.toMatch(/\brt-\d+|\bat-rt-|\bat0\b/);
  });
});
