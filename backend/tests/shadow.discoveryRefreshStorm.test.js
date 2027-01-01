'use strict';

// BE-231 RA-1, round 2 (resilience RA-1, RA-2, RA-4): the session-open discovery refresh under a
// storm, a race and its own guards — on REAL MongoDB, through the REAL socket handler, the REAL
// spotify.js (under a fake Spotify that records every request) and the REAL Spotify disconnect
// controller. Only Redis is a stateful fake (values with their EX, SCAN MATCH with glob semantics).
//
// DEC-208 / R-02 (2026-12-17): Live mode and the session-open refresh it started are deleted; `live_mode` is
// accepted and ignored. The storm below is therefore pinned at its source: no toggle, reconnect or concurrent
// opening sends Spotify a discovery request, reads the user or the profile, or writes the discovery cache. The
// floor, purge-race and guard cases (RA-2, RA-4, the projection) tested the refresh's internals, which nothing
// calls any more, and are deleted with its trigger.
//
// Why it mattered: every `live_mode` off→on edge, and every socket that connects in Live, used to start a refresh
// with no in-flight guard and no per-user floor, and no socket event is rate limited. Each refresh is
// a User read, a MusicProfile read, a token read and two or more Spotify requests on the app-wide
// budget, whose 429 disables discovery for every user for an hour. A toggle or reconnect loop was an
// unbounded read and request loop.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV       = 'test';

jest.mock('axios');
jest.mock('../app/config/redis', () => {
  const store = new Map();
  const globToRegex = (glob) => new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  const fake = {
    store,
    async get(key) { return store.has(key) ? store.get(key).value : null; },
    async set(key, value, ...args) {
      const ex = args.findIndex((a) => String(a).toUpperCase() === 'EX');
      store.set(key, { value: String(value), ttl: ex >= 0 ? Number(args[ex + 1]) : null });
      return 'OK';
    },
    async del(...keys) { let n = 0; for (const k of keys.flat()) if (store.delete(k)) n += 1; return n; },
    async scan(_cursor, _match, pattern) { const rx = globToRegex(pattern); return ['0', [...store.keys()].filter((k) => rx.test(k))]; },
  };
  return { getRedis: jest.fn(() => fake), createConnection: jest.fn(), __fake: fake };
});

// OPS-587: generation reads musicProfileView.withoutSpotifyTaste (after withoutYoutube), which since no profile is built from
// Spotify data leaves every stored Spotify taste empty, so the refresh would never send and the
// storm bounds below could not be exercised. They pin the refresh machinery for a profile that has
// a taste, so that view passes the profile through by default; the tests marked OPS-587 switch the
// real view on (`useRealView`) to pin that a stored Spotify taste sends nothing (BE-312). A plain
// switch, not a jest.fn, so afterEach's restoreAllMocks cannot reset it.
jest.mock('../app/services/musicProfileView', () => {
  const real = jest.requireActual('../app/services/musicProfileView');
  const control = { real: false };
  return { ...real, withoutSpotifyTaste: (p) => (control.real ? real.withoutSpotifyTaste(p) : p), __control: control };
});

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose     = require('mongoose');
const axios        = require('axios');
const User         = require('../app/models/User');
const MusicProfile = require('../app/models/MusicProfile');
const spotify      = require('../app/services/spotify');
const handler      = require('../app/sockets/biometricHandler');
const { __fake: redis } = require('../app/config/redis');
const viewControl = require('../app/services/musicProfileView').__control;
void viewControl; // the mock's switch stays off: the pass-through view, so a stored taste could seed a refresh

jest.setTimeout(120000);

const SPOTIFY_API = 'https://api.spotify.com/v1';
const DISCOVERY_PATH = /^\/(recommendations|search|artists|playlists\/[^/]+\/tracks)$/;

// ── The fake Spotify: records every request; the track search can be held open (BE-880: it was /recommendations) ───

const fake = { empty: false, hold: null };
// A Spotify track id is 22 base-62 characters (BE-627 F-1, RA-15): the label is hashed to one.
const spotifyId = (label) => require('crypto').createHash('md5').update(String(label)).digest('hex').slice(0, 22);
const track = (label) => ({ id: spotifyId(label), uri: `spotify:track:${spotifyId(label)}`, name: `Track ${label}`, artists: [{ id: `art-${label}`, name: `Artist ${label}` }] });

function installFakeSpotify() {
  axios.get.mockImplementation(async (url, config = {}) => {
    const u = String(url);
    if (!u.startsWith(SPOTIFY_API)) throw new Error(`unexpected GET ${u}`);
    const p = config.params || {};
    const route = u.slice(SPOTIFY_API.length);
    if (route === '/search') {
      if (config.params?.type === 'track' && fake.hold) await fake.hold.promise;
      const items = config.params?.type === 'track' && !fake.empty ? [1, 2, 3].map((i) => track(`rec-${i}`)) : [];
      return { data: { tracks: { items }, playlists: { items: [] } } };
    }
    if (route === '/artists') return { data: { artists: String(p.ids).split(',').map((id) => ({ id, genres: ['pop'] })) } };
    throw Object.assign(new Error('404'), { response: { status: 404, headers: {} } });
  });
  axios.post.mockImplementation(async (url) => { throw new Error(`unexpected POST ${url}`); });
  axios.put.mockImplementation(async (url) => { throw new Error(`unexpected PUT ${url}`); });
}
const discoveryRequests = () => axios.get.mock.calls
  .map(([url]) => String(url))
  .filter((u) => u.startsWith(SPOTIFY_API) && DISCOVERY_PATH.test(u.slice(SPOTIFY_API.length)));

// ── Fixtures ─────────────────────────────────────────────────────────────────────────────────────

let mem;
let n = 0;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_discovery_refresh_storm' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

let userFind;
let profileFind;
beforeEach(async () => {
  await Promise.all([User, MusicProfile].map((M) => M.deleteMany({})));
  redis.store.clear();
  jest.clearAllMocks();
  installFakeSpotify();
  fake.empty = false;
  fake.hold = null;
  spotify._resetArtistGenresCache();
  userFind    = jest.spyOn(User, 'findById');
  profileFind = jest.spyOn(MusicProfile, 'findOne');
  for (const f of ['warn', 'info', 'error', 'log']) jest.spyOn(console, f).mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  handler._resetDebounceState();
});

async function seedUser({ spotifyLinked = true, youtubeLinked = false, profile = {} } = {}) {
  const tag = `u${++n}`;
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${tag}`, email: `${tag}@example.test`, musicProvider: spotifyLinked ? 'spotify' : (youtubeLinked ? 'youtube' : null) });
  if (spotifyLinked) user.setToken('spotifyToken', { accessToken: `at-${tag}`, refreshToken: `rt-${tag}`, expiresAt: Date.now() + 3600e3 });
  if (youtubeLinked) user.setToken('youtubeMusicToken', { accessToken: `yat-${tag}`, refreshToken: `yrt-${tag}`, expiresAt: Date.now() + 3600e3 });
  await user.save();
  if (profile !== null) {
    await MusicProfile.create({
      userId: user._id, topGenres: ['pop', 'indie', 'ambient'], genreSet: ['pop'], knownArtistIds: [],
      library: [{ id: 'fam1ZZZZZZZZZZZZZZZZZZ', provider: 'spotify', name: 'Familiar 1', artist: 'Fam Artist', genres: ['pop'], uri: 'spotify:track:fam1ZZZZZZZZZZZZZZZZZZ' }],
      ...profile,
    });
  }
  return user._id;
}
const keyOf = (userId) => `disc:bio:${userId}`;

// A socket registered the way socket.io does it.
function connect(userId) {
  const handlers = {};
  const s = { id: `socket-storm-${++n}`, data: { user: { _id: userId } }, emit: jest.fn(), on: (e, fn) => { handlers[e] = fn; } };
  handler.registerBiometricHandler(s);
  const refreshes = [];
  return {
    // emit without waiting: what a toggling client does
    toggle(enabled) {
      handlers.live_mode({ enabled });
      const st = handler._debounceMap.get(s.id);
      if (st?.discoveryRefresh) refreshes.push(st.discoveryRefresh);
    },
    async settle() { await Promise.all(refreshes); },
    async liveMode(enabled) { this.toggle(enabled); await this.settle(); },
  };
}

// ── DEC-208: the storm cannot start ──────────────────────────────────────────────────────────────

describe('a Live toggle or reconnect loop sends nothing at all (DEC-208, was RA-1)', () => {
  const nothingSent = (userId) => {
    expect(discoveryRequests()).toEqual([]);
    expect(userFind).not.toHaveBeenCalled();
    expect(profileFind).not.toHaveBeenCalled();
    expect(redis.store.has(keyOf(userId))).toBe(false);
  };

  it('20 Live toggles on one socket, unawaited and then awaited, send no discovery request and read nothing', async () => {
    const userId = await seedUser();
    const c = connect(userId);
    for (let i = 0; i < 20; i += 1) { c.toggle(true); c.toggle(false); }
    await c.settle();
    for (let i = 0; i < 20; i += 1) { await c.liveMode(true); await c.liveMode(false); }
    await handler._settleDiscoveryRefreshes();
    nothingSent(userId);
  });

  it('5 reconnects in Live, and 5 sockets opening Live at once, send nothing', async () => {
    const userId = await seedUser();
    for (let i = 0; i < 5; i += 1) await connect(userId).liveMode(true);
    const sockets = [1, 2, 3, 4, 5].map(() => connect(userId));
    for (const c of sockets) c.toggle(true);
    await Promise.all(sockets.map((c) => c.settle()));
    await handler._settleDiscoveryRefreshes();
    nothingSent(userId);
  });

  it('a user whose profile has top genres, the case that used to send, sends nothing on session open', async () => {
    const userId = await seedUser({ profile: { topGenres: ['pop', 'indie'] } });
    await connect(userId).liveMode(true);
    await handler._settleDiscoveryRefreshes();
    nothingSent(userId);
  });

  it('control: the fake Spotify is live — a direct discovery call through the real spotify.js is recorded', async () => {
    await spotify.fetchVibeDiscovery('at-control', { seed_genres: ['pop'] });
    expect(discoveryRequests().length).toBeGreaterThan(0);
  });
});
