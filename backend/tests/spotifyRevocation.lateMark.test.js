'use strict';

// RA-11 (the resilience-auditor at dcb0063, S2): a mark made by the daily general pass must not count a
// day late when the pass reaches the account more than REVOCATION_DAY_GRACE_MS into the run. The run's
// cutoffs use the run's start (`now`); a mark stamped with the real clock 3 h into the run would be due a
// run later — an ordinary erasure about 4 days after the revocation, a held one about 5. Marks made by
// the daily run are stamped with the run's start; in-app marks keep the real clock (the grace covers
// them). A run longer than the grace says so: `graceExceeded=1`.
//
// The 3-hour position needs no fake clock: run 1's `now` is set 3 h behind the real clock, so the mark
// the general pass makes (at the real present) is 3 h into the run.
// Real MongoDB, the real spotify service and purge. Faked: Spotify's token endpoint (axios) and Redis.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
jest.mock('../app/config/redis', () => {
  const fake = { scan: async () => ['0', []], del: async () => 0 };
  return { getRedis: () => fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(180000);
const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const MIN = 60 * 1000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_latemark_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const grantRevoked = new Set();
let logs;
beforeEach(async () => {
  await User.deleteMany({});
  grantRevoked.clear();
  axios.post.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    const rt = body.get('refresh_token');
    if (grantRevoked.has(rt)) throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    return { data: { access_token: `at-${rt}`, expires_in: 3600 } };
  });
  logs = [];
  for (const m of ['log', 'info', 'warn', 'error']) {
    jest.spyOn(console, m).mockImplementation((...a) => { logs.push(a.map(String).join(' ')); });
  }
});
afterEach(() => jest.restoreAllMocks());

let seq = 0;
async function seed() {
  const rt = `rt-${++seq}`;
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${seq}-${Math.random()}`, email: 'l@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: rt, expiresAt: Date.now() + 3600e3 });
  await user.save();
  return { userId: user._id, rt };
}
const tokenOf = async (u) => (await User.findById(u.userId).lean()).spotifyToken;
const setMark = (u, at) => User.updateOne({ _id: u.userId }, { $set: { spotifyRevocationSuspectedAt: new Date(at) } });

async function scenario({ held }) {
  const RUN0 = Date.now() - DAY - 3 * HOUR; // run 1 starts 3 h before the real present
  const runAt = (k) => RUN0 + k * DAY;
  const u = await seed();
  const crowd = [];
  if (held) {
    for (let i = 0; i < 10; i += 1) {
      const c = await seed();
      grantRevoked.add(c.rt);
      crowd.push(c);
    }
  }
  const renewCrowd = async (k) => { for (const c of crowd) await setMark(c, runAt(k) - HOUR); };

  await renewCrowd(0);
  await revocation.runTokenHealth({ now: runAt(0) }); // run 0 checks the user: alive
  const revokedAt = runAt(0) + MIN;
  grantRevoked.add(u.rt);

  await renewCrowd(1);
  await revocation.runTokenHealth({ now: runAt(1) }); // the general pass marks the user ~3 h into run 1
  const mark = (await User.findById(u.userId).lean()).spotifyRevocationSuspectedAt;
  expect(mark).toBeInstanceOf(Date);

  let erasedOn = null;
  for (let k = 2; k <= 6 && erasedOn === null; k += 1) {
    await renewCrowd(k);
    await revocation.runTokenHealth({ now: runAt(k) });
    if (await tokenOf(u) === null) erasedOn = k;
  }
  return { erasedOn, fromRevocation: erasedOn === null ? Infinity : runAt(erasedOn) - revokedAt, mark, runAt };
}

describe('RA-11: a mark made late in the daily run counts from the run', () => {
  it('ordinary: a mark made 3 h into run 1 is erased on run 3, under 3 days after the revocation', async () => {
    const { erasedOn, fromRevocation, mark, runAt } = await scenario({ held: false });
    expect(mark.getTime()).toBe(runAt(1)); // stamped with the run's start, not the real clock
    expect(erasedOn).toBe(3);
    expect(fromRevocation).toBeLessThan(3 * DAY);
  });

  it('held by the breaker: a mark made 3 h into run 1 is force-erased on run 4, under 4 days after the revocation', async () => {
    const { erasedOn, fromRevocation } = await scenario({ held: true });
    expect(erasedOn).toBe(4);
    expect(fromRevocation).toBeLessThan(4 * DAY);
  });

  it('an in-app mark keeps the real clock', async () => {
    const spotify = require('../app/services/spotify');
    const u = await seed();
    grantRevoked.add(u.rt);
    const before = Date.now();
    const user = await User.findById(u.userId);
    await expect(spotify.refreshStoredToken(user)).rejects.toMatchObject({ reason: 'revoked' });
    const mark = (await User.findById(u.userId).lean()).spotifyRevocationSuspectedAt;
    expect(mark.getTime()).toBeGreaterThanOrEqual(before);
  });
});

describe('RA-11: a run longer than the grace says so', () => {
  const runLine = () => logs.find((l) => l.startsWith('[spotifyRevocation]'));

  it('graceExceeded=1 when the run took longer than REVOCATION_DAY_GRACE_MS', async () => {
    await seed();
    const t0 = Date.now();
    let calls = 0;
    jest.spyOn(revocation._clock, 'now').mockImplementation(() => {
      calls += 1;
      return calls === 1 ? t0 : t0 + revocation.REVOCATION_DAY_GRACE_MS + 1;
    });

    await revocation.runTokenHealth();

    expect(runLine()).toMatch(/ durationMs=\d+ graceExceeded=1( |$)/);
  });

  it('no graceExceeded field on a run inside the grace', async () => {
    await seed();
    await revocation.runTokenHealth();
    expect(runLine()).not.toMatch(/graceExceeded/);
  });
});
