'use strict';

// BE-865 · H-67 `DELETE /api/integrations/spotify/disconnect` takes an optional `clientAt`: the phone's time of the press. A
// disconnect pressed offline and sent late must not take away a link another phone made AFTER the press: it answers
// 200 { superseded: true }, keeps the link, and purges nothing (the newer link's data is live). Without `clientAt`, or with one
// the server cannot read, or for a link that carries no time (made before this field existed), it is the disconnect it always was.
// A time in the future is clamped to now. The link's time is the server's own, written when the OAuth callback stores the token.
//
// Real MongoDB, the real controller handlers, the real OAuth callback and the real purge. Faked: Spotify's endpoints (axios), Redis.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'j'.repeat(40);
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/services/musicProfileService', () => ({ buildProfile: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../app/config/redis', () => {
  const keys = new Map();
  const globToRegex = (glob) => new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  const fake = {
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v) => { keys.set(k, v); return 'OK'; },
    scan: async (_c, _m, pattern) => ['0', [...keys.keys()].filter((k) => globToRegex(pattern).test(k))],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
  };
  return { getRedis: () => fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const ServeEvent = require('../app/models/ServeEvent');
const { signOauthState } = require('../app/utils/jwt');
const { spotifyDisconnect, spotifyCallback } = require('../app/controllers/integrationsController');
const { spotifyUnlinkFields } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_disconnect_clientat_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await Promise.all([User, ServeEvent].map((M) => M.deleteMany({})));
  axios.post.mockReset();
  axios.get.mockReset();
  axios.post.mockResolvedValue({ data: { access_token: 'new-at', refresh_token: 'new-rt', expires_in: 3600, scope: 'streaming' } });
  axios.get.mockResolvedValue({ data: { id: 'sp', display_name: 'X' } });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const HOUR = 3600e3;
async function person() {
  const u = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'cd@example.test' });
  await ServeEvent.create({ userId: u._id, canonicalKey: 'isrc:AAA', servedAt: new Date() });
  return u._id;
}
// The OAuth callback, as the phone's browser reaches it: this is what stamps the link's time.
async function link(id) {
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  await spotifyCallback({ query: { code: 'c', state: signOauthState(String(id), 'spotify', { returnTo: 'app' }) } }, res);
  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
}
async function disconnect(id, { query, body } = {}) {
  const user = await User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken');
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  const next = jest.fn();
  await spotifyDisconnect({ user, query: query ?? {}, body: body ?? {} }, res, next);
  expect(next).not.toHaveBeenCalled();
  return res.json.mock.calls[0][0];
}
const linked = async (id) => !!(await User.findById(id).lean()).spotifyToken;
const iso = (ms) => new Date(ms).toISOString();

describe('the link carries the server\'s own time', () => {
  it('the callback stamps spotifyLinkedAt, and every unlink (the person\'s own, a confirmed revocation, a settle) clears it', async () => {
    const id = await person();
    const before = Date.now();
    await link(id);
    const stamped = (await User.findById(id).lean()).spotifyLinkedAt;
    expect(stamped.getTime()).toBeGreaterThanOrEqual(before);
    expect(stamped.getTime()).toBeLessThanOrEqual(Date.now());
    expect(spotifyUnlinkFields()).toMatchObject({ spotifyLinkedAt: null });
    await disconnect(id);
    expect((await User.findById(id).lean()).spotifyLinkedAt).toBeNull();
  });
});

describe('a disconnect with the time of the press', () => {
  it('pressed before another phone linked: the newer link stays, its data stays, and the answer says so', async () => {
    const id = await person();
    const pressed = Date.now() - HOUR; // offline, an hour ago
    await link(id); // another phone, now
    const out = await disconnect(id, { query: { clientAt: iso(pressed) } });
    expect(out).toEqual({ message: 'Spotify link kept: it was made after the disconnect was pressed', superseded: true });
    expect(await linked(id)).toBe(true);
    const u = await User.findById(id).lean();
    expect(u.musicProvider).toBe('spotify');
    expect(u.spotifyErasurePendingAt).toBeNull();
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(1); // nothing purged
  });

  it('pressed after the link: the disconnect it always was (token gone, purge run)', async () => {
    const id = await person();
    await link(id);
    const out = await disconnect(id, { query: { clientAt: iso(Date.now() + 1000) } });
    expect(out).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(0);
  });

  it('pressed at the very instant of the link: not older, so it disconnects', async () => {
    const id = await person();
    await link(id);
    const at = (await User.findById(id).lean()).spotifyLinkedAt.getTime();
    expect(await disconnect(id, { query: { clientAt: iso(at) } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('no clientAt: as today, even over a link with a time', async () => {
    const id = await person();
    await link(id);
    expect(await disconnect(id)).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('a time in the future is clamped to now: it is "now", so it disconnects a link made earlier and never errors', async () => {
    const id = await person();
    await link(id);
    expect(await disconnect(id, { query: { clientAt: iso(Date.now() + 400 * 24 * HOUR) } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it.each([['not a date'], [''], ['12'], ['2026-13-45T00:00:00Z'], [['a', 'b']], [{ x: 1 }]])('a clientAt the server cannot read (%j) is treated as absent: the disconnect it always was', async (bad) => {
    const id = await person();
    await link(id);
    const pressedLongAgo = bad; // nothing to compare, so nothing to protect
    expect(await disconnect(id, { query: { clientAt: pressedLongAgo } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('a link made before the field existed carries no time: a clientAt cannot protect it, the disconnect goes through as today', async () => {
    const id = await person();
    await link(id);
    await User.updateOne({ _id: id }, { $set: { spotifyLinkedAt: null } });
    expect(await disconnect(id, { query: { clientAt: iso(Date.now() - 24 * HOUR) } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('the body may carry clientAt as well as the query (a DELETE body is not always forwarded, so the query is the one the phone uses)', async () => {
    const id = await person();
    await link(id);
    const out = await disconnect(id, { body: { clientAt: iso(Date.now() - HOUR) } });
    expect(out.superseded).toBe(true);
    expect(await linked(id)).toBe(true);
  });

  it('a stale press is answered, not repeated: a second send of it keeps the link again, and a later press disconnects', async () => {
    const id = await person();
    const pressed = Date.now() - HOUR;
    await link(id);
    expect((await disconnect(id, { query: { clientAt: iso(pressed) } })).superseded).toBe(true);
    expect((await disconnect(id, { query: { clientAt: iso(pressed) } })).superseded).toBe(true);
    expect(await linked(id)).toBe(true);
    expect(await disconnect(id, { query: { clientAt: iso(Date.now() + 5) } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('an account that is not linked at all: a disconnect with clientAt is the idempotent one it always was (purge owed settled)', async () => {
    const id = await person();
    const out = await disconnect(id, { query: { clientAt: iso(Date.now() - HOUR) } });
    expect(out).toEqual({ message: 'Spotify disconnected' });
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(0);
  });
});

// BE-885 (the architect's review of H-67): the link's time was compared on the user loaded at the start and the unlink was then
// SAVED unconditionally, so a link another phone made between the read and the write was removed with the old one. The condition
// is now in the write's own filter ("the link is not newer than the press"), and a write that matched nothing because of it answers
// `superseded`, with nothing purged.
describe('a new link lands between the read and the write', () => {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  async function staleDisconnect(id, pressed) {
    const user = await User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken'); // the read: the OLD link's time
    await link(id); // another phone links now: after the press, after the read, before the write
    const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
    const next = jest.fn();
    await spotifyDisconnect({ user, query: { clientAt: iso(pressed) }, body: {} }, res, next);
    expect(next).not.toHaveBeenCalled();
    return res.json.mock.calls[0][0];
  }

  it('the newer link stays, its data stays, and the answer is superseded', async () => {
    const id = await person();
    await link(id); // the old link
    await pause(15);
    const pressed = Date.now(); // newer than the old link, so the read alone would let the disconnect through
    await pause(15);
    const out = await staleDisconnect(id, pressed);
    expect(out.superseded).toBe(true);
    expect(await linked(id)).toBe(true);
    const u = await User.findById(id).lean();
    expect(u.musicProvider).toBe('spotify');
    expect(u.spotifyErasurePendingAt).toBeNull();
    expect(u.spotifyLinkedAt.getTime()).toBeGreaterThan(pressed);
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(1); // nothing purged
  });

  it('control: the same press with no new link in between disconnects, so the filter is not simply refusing', async () => {
    const id = await person();
    await link(id);
    await pause(15);
    const pressed = Date.now();
    expect(await disconnect(id, { query: { clientAt: iso(pressed) } })).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
    expect((await User.findById(id).lean()).spotifyLinkedAt).toBeNull();
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(0);
  });

  it('without clientAt nothing is compared: the unlink is the person\'s, as before', async () => {
    const id = await person();
    await link(id);
    const user = await User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken');
    await link(id);
    const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
    await spotifyDisconnect({ user, query: {}, body: {} }, res, jest.fn());
    expect(res.json.mock.calls[0][0]).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });
});

// BE-888 (RA-A23 of the phone review): `clientAt` is the PHONE's clock. A phone whose clock runs behind reads a press made after a
// link as older than it, and the server keeps a link the person just disconnected. `agoMs` is the age of the press, whole
// milliseconds counted on the phone's own clock (a duration needs no shared clock): the press time is the server's now minus
// agoMs. When both come, agoMs wins. A bad agoMs is a 400.
describe('agoMs: the age of the press, immune to a wrong phone clock', () => {
  const MIN = 60e3;
  async function ask(id, { query, body } = {}) {
    const user = await User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken');
    const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
    const next = jest.fn();
    await spotifyDisconnect({ user, query: query ?? {}, body: body ?? {} }, res, next);
    expect(next).not.toHaveBeenCalled();
    return { status: res.status.mock.calls[0]?.[0] ?? 200, body: res.json.mock.calls[0][0] };
  }
  // The person linked a minute ago (the server stamped it), then pressed disconnect offline, and the request goes out just now.
  async function linkedAMinuteAgo() {
    const id = await person();
    await link(id);
    await User.updateOne({ _id: id }, { $set: { spotifyLinkedAt: new Date(Date.now() - MIN) } });
    return id;
  }

  it('a phone clock 5 minutes behind: its clientAt reads older than the link and keeps it (the defect), its agoMs disconnects', async () => {
    const wrongClock = await linkedAMinuteAgo();
    const phoneNow = Date.now() - 5 * MIN; // what the slow phone believes "now" is at the moment of the request
    expect((await ask(wrongClock, { query: { clientAt: iso(phoneNow - 100) } })).body.superseded).toBe(true); // the old way: wrong
    expect(await linked(wrongClock)).toBe(true);

    const withAgo = await linkedAMinuteAgo();
    const out = await ask(withAgo, { query: { agoMs: '100' } }); // pressed 100 ms ago, by the phone's own stopwatch
    expect(out).toEqual({ status: 200, body: { message: 'Spotify disconnected' } });
    expect(await linked(withAgo)).toBe(false);
    expect(await ServeEvent.countDocuments({ userId: withAgo })).toBe(0);
  });

  it('agoMs wins over clientAt when both come, in both directions', async () => {
    const a = await linkedAMinuteAgo();
    // a clientAt that would keep the link, an agoMs that disconnects
    expect((await ask(a, { query: { clientAt: iso(Date.now() - 5 * MIN), agoMs: '10' } })).body).toEqual({ message: 'Spotify disconnected' });
    const b = await linkedAMinuteAgo();
    // a clientAt that would disconnect, an agoMs old enough (pressed 10 minutes ago, before the link) to keep the link
    const out = await ask(b, { query: { clientAt: iso(Date.now()), agoMs: String(10 * MIN) } });
    expect(out.body.superseded).toBe(true);
    expect(await linked(b)).toBe(true);
  });

  it('a press older than the link keeps it, a press younger than the link disconnects, by the server\'s own now', async () => {
    const id = await linkedAMinuteAgo();
    expect((await ask(id, { query: { agoMs: String(2 * MIN) } })).body.superseded).toBe(true); // pressed 2 minutes ago, link 1 minute ago
    expect(await linked(id)).toBe(true);
    expect((await ask(id, { query: { agoMs: String(30 * 1000) } })).body).toEqual({ message: 'Spotify disconnected' });
    expect(await linked(id)).toBe(false);
  });

  it('agoMs in the body is read as well; 0 and the 30-day limit are valid', async () => {
    const a = await linkedAMinuteAgo();
    expect((await ask(a, { body: { agoMs: 0 } })).body).toEqual({ message: 'Spotify disconnected' });
    const b = await linkedAMinuteAgo();
    expect((await ask(b, { body: { agoMs: 30 * 24 * 3600e3 } })).body.superseded).toBe(true); // 30 days ago: before the link
  });

  it.each([
    ['negative', '-1'], ['a fraction', '1.5'], ['text', 'abc'], ['empty', ''], ['an exponent', '1e3'], ['over 30 days', String(30 * 24 * 3600e3 + 1)],
    ['a huge number', '99999999999999999999'], ['a sign', '+5'], ['a list', ['1', '2']],
  ])('a bad agoMs (%s) is 400 and nothing is unlinked or purged, even when a good clientAt comes with it', async (_n, bad) => {
    const id = await linkedAMinuteAgo();
    const out = await ask(id, { query: { agoMs: bad, clientAt: iso(Date.now()) } });
    expect(out.status).toBe(400);
    expect(out.body).toEqual({ error: 'invalid_ago_ms' });
    expect(await linked(id)).toBe(true);
    expect(await ServeEvent.countDocuments({ userId: id })).toBe(1);
  });

  it.each([[1.5], [-1], ['12'], [Number.NaN], [null], [true], [30 * 24 * 3600e3 + 1]])('a bad body agoMs (%j) is 400 too', async (bad) => {
    const id = await linkedAMinuteAgo();
    const out = await ask(id, { body: { agoMs: bad } });
    expect(out.status).toBe(400);
    expect(await linked(id)).toBe(true);
  });
});
