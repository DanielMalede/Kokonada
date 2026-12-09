'use strict';

// The resilience audit of #366 at c0a5882, RA-3 (S2): once BE-378's wait budget was spent, every remaining
// marked account was asked back to back inside Spotify's Retry-After window — against RA-10's "never
// hammer Spotify". Now, after the budget is spent, a streak of RATE_LIMIT_STOP_AFTER (5) 429s in a row stops
// the marked phase's requests: the remaining marked accounts go to the confirm with no answer, so they are
// held inside their bound and forced past it — the same decisions as before, never a confirm a transient
// answer would have held.
// Real MongoDB, the real spotify service, the real purge. Faked: Spotify's token endpoint and Redis.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';

jest.mock('axios');
jest.mock('../app/config/redis', () => {
  const keys = new Map();
  const fake = {
    get: async (k) => (keys.has(k) ? keys.get(k) : null),
    set: async (k, v) => { keys.set(k, String(v)); return 'OK'; },
    scan: async () => ['0', []],
    del: async (...args) => args.reduce((n, k) => n + (keys.delete(k) ? 1 : 0), 0),
    __keys: keys,
  };
  return { getRedis: () => fake, __fake: fake };
});

const axios = require('axios');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const ServeEvent = require('../app/models/ServeEvent');
const { __fake: redis } = require('../app/config/redis');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_budget_pacing_it' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

let events;
let script;
beforeEach(async () => {
  await Promise.all([User, ServeEvent].map((M) => M.deleteMany({})));
  redis.__keys.clear();
  events = [];
  script = new Map();
  axios.post.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    const rt = body.get('refresh_token');
    events.push({ e: `refresh:${rt}`, t: Date.now() });
    const answers = script.get(rt) || ['ok'];
    const a = answers.length > 1 ? answers.shift() : answers[0];
    if (a === 'grant') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant' } } });
    if (a === 'slow') await new Promise((r) => setTimeout(r, 250));
    if (a === 429) throw Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '1' }, data: {} } });
    return { data: { access_token: `at-${rt}`, expires_in: 3600 } };
  });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  revocation._setRateLimitWait();
  delete process.env.SPOTIFY_REVOCATION_MARKED_WAIT_MIN;
});

async function seed(rt, { markedDaysAgo = null } = {}) {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${rt}-${Math.random()}`, email: 'w@example.test', musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: 'at0', refreshToken: rt, expiresAt: Date.now() + 3600e3 });
  if (markedDaysAgo !== null) user.spotifyRevocationSuspectedAt = new Date(Date.now() - markedDaysAgo * DAY);
  await user.save();
  await ServeEvent.create({ userId: user._id, canonicalKey: 'isrc:AAA', servedAt: new Date() });
  return user._id;
}
const lean = (id) => User.findById(id).lean();
const refreshes = (rt) => events.filter((x) => x.e === `refresh:${rt}`);
const runLine = () => console.log.mock.calls.map((c) => c.join(' ')).find((l) => l.startsWith('[spotifyRevocation]'));

describe('RA-3: after the budget, a sustained 429 stops the marked phase requests', () => {
  it('RA-3: once the budget is spent, a sustained 429 stops the requests — the decisions are unchanged', async () => {
    revocation._setRateLimitWait({ capMs: 60, jitterMs: 0, markedBudgetMs: 60 });
    // Seeded in _id order. m1–m5 are marked, not due; m6 is past its hold bound; m7 is due, inside the bound.
    for (const rt of ['rt-m1', 'rt-m2', 'rt-m3', 'rt-m4', 'rt-m5']) {
      await seed(rt, { markedDaysAgo: 1 });
      script.set(rt, [429]);
    }
    const past = await seed('rt-m6-past', { markedDaysAgo: 4 });
    script.set('rt-m6-past', [429]);
    const due = await seed('rt-m7-due', { markedDaysAgo: 2.5 });
    script.set('rt-m7-due', [429]);

    const r = await revocation.runTokenHealth();

    // m1: 429, wait 60 (budget 0 left), retry 429: the budget is spent (streak 2). m2, m3, m4: one 429 each
    // (streak 5): the marked phase stops asking. m5, m6 and m7 are never asked.
    const asked = events.filter((x) => x.e.startsWith('refresh:rt-m')).map((x) => x.e.replace('refresh:', ''));
    expect(asked).toEqual(['rt-m1', 'rt-m1', 'rt-m2', 'rt-m3', 'rt-m4']);
    expect(r).toMatchObject({ ratelimited: 5, confirmed: 1, forced: 1, held: 1 });

    const pastDoc = await lean(past);
    expect(pastDoc.spotifyToken).toBeNull(); // past the bound: forced, as before
    expect(await ServeEvent.countDocuments({ userId: past })).toBe(0);
    const dueDoc = await lean(due);
    expect(dueDoc.spotifyToken).not.toBeNull(); // inside the bound, no answer: held, never confirmed
    expect(dueDoc.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
    expect(await ServeEvent.countDocuments({ userId: due })).toBe(1);
    expect(runLine()).toMatch(/ waitBudget=spent( |$)/);
    expect(runLine()).toMatch(/ markedUnasked=3( |$)/);
  });

  it('before the budget is spent, the marked phase never stops on a streak (RA-10 unchanged)', async () => {
    revocation._setRateLimitWait({ capMs: 5, jitterMs: 0, markedBudgetMs: 10_000 });
    for (const rt of ['rt-m1', 'rt-m2', 'rt-m3', 'rt-m4']) {
      await seed(rt, { markedDaysAgo: 1 });
      script.set(rt, [429]);
    }
    await revocation.runTokenHealth();
    const asked = events.filter((x) => x.e.startsWith('refresh:rt-m'));
    expect(asked).toHaveLength(8);
    expect(runLine()).not.toMatch(/markedUnasked/);
  });

  it('after the budget, an answer breaks the streak and the phase keeps asking', async () => {
    revocation._setRateLimitWait({ capMs: 60, jitterMs: 0, markedBudgetMs: 60 });
    for (const [rt, a] of [['rt-m1', 429], ['rt-m2', 429], ['rt-m3', 'ok'], ['rt-m4', 429], ['rt-m5', 429], ['rt-m6', 'ok']]) {
      await seed(rt, { markedDaysAgo: 1 });
      script.set(rt, [a]);
    }
    const r = await revocation.runTokenHealth();
    expect(events.filter((x) => x.e.startsWith('refresh:rt-m'))).toHaveLength(7);
    expect(r).toMatchObject({ cleared: 2 });
  });
});
