'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3) — R2, GET /api/integrations/status (getIntegrationsStatus, the
// route the app reads). From the moment an account is marked as a suspected revocation the route reports
// Spotify as not connected: spotifyConnected:false, no playback provider, Spotify out of dataProviders and
// never the music provider. It answers through providerSelect (R1); the controller is unchanged (D2).
// Once the mark clears, Spotify reads as connected again. spotifyErasedAfterRefusal stays false (no
// erasure has happened yet).
//
// Real MongoDB, the real controller handler. req.user is loaded the way the auth middleware loads it.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'j'.repeat(40);
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SPOTIFY_REDIRECT_URI = 'http://localhost/cb';

jest.mock('axios');
jest.mock('../app/sockets', () => ({ getIo: () => null }));
jest.mock('../app/sockets/biometricHandler', () => ({ handleBiometricReading: jest.fn() }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const { getIntegrationsStatus } = require('../app/controllers/integrationsController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_marked_status_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  await User.deleteMany({});
});

async function account({ marked, youtube = false }) {
  const user = await User.create({
    ssoProvider: 'google', ssoId: `sso-${Math.random()}`, email: 's@example.test', musicProvider: 'spotify',
    spotifyScopes: 'streaming user-library-modify',
    spotifyRevocationSuspectedAt: marked ? new Date('2026-12-08T10:00:00Z') : null,
  });
  user.setToken('spotifyToken', { accessToken: 'at', refreshToken: 'rt', expiresAt: Date.now() + 3600e3 });
  if (youtube) user.setToken('youtubeMusicToken', { accessToken: 'yt', refreshToken: 'yt-rt', expiresAt: Date.now() + 3600e3 });
  await user.save();
  return User.findById(user._id).select('-spotifyToken -youtubeMusicToken -wearableToken');
}

async function status(reqUser) {
  let body;
  let nextErr = null;
  await getIntegrationsStatus({ user: reqUser }, { json: (b) => { body = b; } }, (e) => { nextErr = e; });
  expect(nextErr).toBeNull();
  return body;
}

it('a marked account reads as not connected to Spotify', async () => {
  const body = await status(await account({ marked: true }));
  expect(body).toMatchObject({
    spotifyConnected: false,
    playbackProvider: null,
    musicProvider: null,
    dataProviders: [],
    spotifyErasedAfterRefusal: false,
  });
});

it('a marked account with YouTube keeps YouTube, and only YouTube', async () => {
  const body = await status(await account({ marked: true, youtube: true }));
  expect(body).toMatchObject({
    spotifyConnected: false, youtubeConnected: true, playbackProvider: null, musicProvider: 'youtube', dataProviders: ['youtube'],
  });
});

it('an unmarked account reads as connected (control), and so does a marked one once the mark clears', async () => {
  const unmarked = await status(await account({ marked: false }));
  expect(unmarked).toMatchObject({ spotifyConnected: true, playbackProvider: 'spotify', musicProvider: 'spotify' });

  const marked = await account({ marked: true });
  await User.updateOne({ _id: marked._id }, { $set: { spotifyRevocationSuspectedAt: null } });
  expect(await status(marked)).toMatchObject({ spotifyConnected: true, playbackProvider: 'spotify' });
});
