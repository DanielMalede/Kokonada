'use strict';

// MB-375 (server half) — GET /api/integrations/status (getIntegrationsStatus, the route the app reads)
// tells "erased after Spotify refused access" apart from "never connected" and "disconnected in the app":
// `spotifyErasedAfterRefusal`, read from User.spotifyRevocationErasedAt. The dead per-provider route
// (GET /api/integrations/spotify/status, BE-081) does not carry it (the architect at 4df7b53). Set ONLY by a confirmed revocation (services/privacy/
// spotifyRevocation.js), cleared when a new link is stored (the OAuth callback). The Profile notice
// that reads it is mobile work, MB-375.
//
// Real MongoDB, the real controller handlers, the real revocation run. req.user is loaded the way the
// auth middleware loads it (token blobs stripped); getIntegrationsStatus re-loads the full doc itself. Faked: Spotify's endpoints (axios) and Redis.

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

const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const { signOauthState } = require('../app/utils/jwt');
const { getIntegrationsStatus, spotifyStatus, spotifyDisconnect, spotifyCallback } = require('../app/controllers/integrationsController');
const { runTokenHealth } = require('../app/services/privacy/spotifyRevocation');
const { sweepOwedSpotifyErasures, settleSpotifyBeforeLink } = require('../app/services/privacy/spotifyErasure');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_status_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
let grant;
beforeEach(async () => {
  await User.deleteMany({});
  grant = 'ok';
  axios.post.mockReset();
  axios.get.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    if (body.get('grant_type') === 'refresh_token' && grant === 'revoked') {
      throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    }
    return { data: { access_token: 'new-at', refresh_token: 'new-rt', expires_in: 3600, scope: 'streaming user-library-modify' } };
  });
  axios.get.mockResolvedValue({ data: { id: 'sp', display_name: 'X' } });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function linkedUser({ markedDaysAgo = null } = {}) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'st@example.test',
    musicProvider: 'spotify', spotifyScopes: 'streaming user-library-modify',
    spotifyRevocationSuspectedAt: markedDaysAgo === null ? null : new Date(Date.now() - markedDaysAgo * DAY),
  });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return user._id;
}
// As the auth middleware loads it (backend/app/middleware/auth.js).
const authUser = (id) => User.findById(id).select('-spotifyToken -youtubeMusicToken -wearableToken');
async function status(id) {
  const res = { json: jest.fn() };
  const next = jest.fn();
  await getIntegrationsStatus({ user: await authUser(id) }, res, next);
  expect(next).not.toHaveBeenCalled();
  return res.json.mock.calls[0][0];
}
async function confirmRevocation() {
  const id = await linkedUser({ markedDaysAgo: 3 });
  grant = 'revoked';
  const r = await runTokenHealth();
  expect(r.confirmed).toBe(1);
  grant = 'ok';
  return id;
}

it('a confirmed revocation, then a status call: spotifyErasedAfterRefusal is true, the other fields unchanged', async () => {
  const id = await confirmRevocation();
  const body = await status(id);
  expect(Object.keys(body).sort()).toEqual([
    'biometricProvider', 'dataProviders', 'musicProvider', 'playbackProvider',
    'spotifyCanSave', 'spotifyConnected', 'spotifyEraseOwed', 'spotifyErasedAfterRefusal', 'spotifyRevoked', 'youtubeConnected',
  ]); // BE-864 added spotifyRevoked and MB-809 spotifyEraseOwed (spotifyStatus.revoked.test.js); nothing else moved
  expect(body).toMatchObject({ spotifyConnected: false, musicProvider: null, spotifyErasedAfterRefusal: true });
  expect((await User.findById(id).lean()).spotifyRevocationErasedAt).toBeInstanceOf(Date);
});

it('the dead per-provider route (GET /spotify/status, BE-081) does not carry the field', async () => {
  const id = await confirmRevocation();
  const res = { json: jest.fn() };
  spotifyStatus({ user: await authUser(id) }, res);
  expect(Object.keys(res.json.mock.calls[0][0]).sort()).toEqual(['canSave', 'connected', 'hasLibraryWrite']);
});

it('a linked user: spotifyErasedAfterRefusal is false', async () => {
  const id = await linkedUser();
  expect(await status(id)).toMatchObject({ spotifyConnected: true, spotifyErasedAfterRefusal: false });
});

it('an in-app disconnect: spotifyErasedAfterRefusal is false', async () => {
  const id = await linkedUser();
  await spotifyDisconnect({ user: await authUser(id) }, { json: jest.fn() }, jest.fn());
  expect((await status(id)).spotifyErasedAfterRefusal).toBe(false);
  expect((await User.findById(id).lean()).spotifyRevocationErasedAt).toBeNull();
});

it('a never-connected user: spotifyErasedAfterRefusal is false', async () => {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 'n@example.test' });
  expect((await status(user._id)).spotifyErasedAfterRefusal).toBe(false);
});

it('a reconnect after the erasure clears it', async () => {
  const id = await confirmRevocation();
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  await spotifyCallback({ query: { code: 'c', state: signOauthState(String(id), 'spotify', { returnTo: 'app' }) } }, res);
  expect(res.redirect).toHaveBeenCalledWith('kokonada://integrations?music=spotify');
  expect((await status(id)).spotifyErasedAfterRefusal).toBe(false);
  expect((await User.findById(id).lean()).spotifyRevocationErasedAt).toBeNull();
});

describe('the field is set by the confirm alone', () => {
  it('no other path sets it: a mark, the sweep, a settle before link, a disconnect', async () => {
    const marked = await linkedUser();
    grant = 'revoked';
    await runTokenHealth(); // marks only
    const settled = await linkedUser({ markedDaysAgo: 1 });
    await settleSpotifyBeforeLink(settled);
    const disconnected = await linkedUser();
    await spotifyDisconnect({ user: await authUser(disconnected) }, { json: jest.fn() }, jest.fn());
    await sweepOwedSpotifyErasures();

    for (const id of [marked, settled, disconnected]) {
      expect((await User.findById(id).lean()).spotifyRevocationErasedAt).toBeNull();
    }
  });

  // The values this scan treats as a WRITE of the field: anything but null, a schema declaration, or a plain READ of the same field into
  // another object (the export carries it: `spotifyRevocationErasedAt: u.spotifyRevocationErasedAt ?? null`, BE-895). A read that adds
  // a value of its own (`u.spotifyRevocationErasedAt ?? new Date()`) is still a write.
  const WRITE_RE = /spotifyRevocationErasedAt\s*(?::|=(?!=))\s*([^,;}\n]+)/g;
  const READ_OF_ITSELF = /^[\w$.?[\]]+\.spotifyRevocationErasedAt(?:\s*\?\?\s*null)?$/;
  const writesIn = (src) => [...src.matchAll(WRITE_RE)].map((m) => m[1].trim())
    .filter((value) => value !== 'null' && !value.startsWith('{ type: Date') && !READ_OF_ITSELF.test(value));

  it('in the source, a non-null value is written to it only in services/privacy/spotifyRevocation.js', () => {
    const APP = path.join(__dirname, '../app');
    const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const full = path.join(dir, e.name);
      return e.isDirectory() ? files(full) : (e.name.endsWith('.js') ? [full] : []);
    });
    const writers = [];
    for (const f of files(APP)) if (writesIn(fs.readFileSync(f, 'utf8')).length) writers.push(path.relative(APP, f).split(path.sep).join('/'));
    expect([...new Set(writers)]).toEqual(['services/privacy/spotifyRevocation.js']);
  });

  it('the scan tells a read into the export from a write, and still catches a second writer (planted lines)', () => {
    // reads: not writers
    expect(writesIn('const out = { spotifyRevocationErasedAt: u.spotifyRevocationErasedAt ?? null, x: 1 };')).toEqual([]);
    expect(writesIn('out.spotifyRevocationErasedAt = user.spotifyRevocationErasedAt;')).toEqual([]);
    expect(writesIn('spotifyRevocationErasedAt: null,')).toEqual([]);
    // writes: all caught, whatever the shape
    expect(writesIn('await User.updateOne({ _id }, { $set: { spotifyRevocationErasedAt: new Date() } });')).toHaveLength(1);
    expect(writesIn('user.spotifyRevocationErasedAt = now;')).toHaveLength(1);
    expect(writesIn('spotifyRevocationErasedAt: u.spotifyRevocationErasedAt ?? new Date(),')).toHaveLength(1);
    expect(writesIn('spotifyRevocationErasedAt: other.spotifyRevokedAt,')).toHaveLength(1);
  });
});
