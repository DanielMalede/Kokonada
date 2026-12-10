'use strict';

// BE-378 (the architect on #365 at dcb0063, finding 9): nothing bounded how long the marked phase can take.
// Under a sustained rate limit each marked account can wait about 2 × 60 s (RA-10's pacing), so a large
// marked set could stretch the run past the 2-hour grace. The marked phase now has a total wait budget
// (SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES, default 45 minutes, [1, 60], clamped like its siblings). Once it is
// spent there are no more Retry-After waits in the marked phase: each remaining account gets one request
// and no paced retry.
//
// The invariant (pinned below): the budget only skips a WAIT. It never lets a mark past its hold bound
// escape the bound's forced erasure, and never confirms an erasure that a transient answer would have held.
// The general pass still starts after a slow marked phase, and its marks are dated from the run's start.
//
// Real MongoDB, the real spotify service, the real purge. Faked: Spotify's token endpoint (axios) and
// Redis (a stateful key map). Tests shorten the Retry-After cap and the budget through the pacing seam.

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
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_wait_budget_it' });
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
  delete process.env.SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES;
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

describe('BE-378: the marked phase has a total wait budget', () => {
  // CMP366-1 (compliance on #366 at d8e8805): once the budget is spent, the marked phase asks no one else.
  it('once the budget is spent, no more Retry-After waits and no more requests in the marked phase', async () => {
    revocation._setRateLimitWait({ capMs: 60, jitterMs: 0, markedBudgetMs: 150 });
    for (const rt of ['rt-m1', 'rt-m2', 'rt-m3', 'rt-m4']) {
      await seed(rt, { markedDaysAgo: 1 }); // marked, not due
      script.set(rt, [429]);
    }

    const started = Date.now();
    const r = await revocation.runTokenHealth();
    const took = Date.now() - started;

    // m1: 429, wait 60 (90 left), retry 429, wait 60 (30 left); m2: 429, 60 > 30: the budget is spent, no wait,
    // no retry; m3 and m4: never asked.
    expect(refreshes('rt-m1')).toHaveLength(2);
    expect(refreshes('rt-m2')).toHaveLength(1);
    for (const rt of ['rt-m3', 'rt-m4']) expect(refreshes(rt)).toHaveLength(0);
    const m = events.filter((x) => x.e.startsWith('refresh:rt-m'));
    expect(m[1].t - m[0].t).toBeGreaterThanOrEqual(55);
    expect(m[2].t - m[1].t).toBeGreaterThanOrEqual(55);
    expect(took).toBeLessThan(2000);
    expect(r).toMatchObject({ confirmed: 0, forced: 0, ratelimited: 3 });
    expect(runLine()).toMatch(/ waitBudget=spent( |$)/);
  });

  it('a run inside the budget has no waitBudget field', async () => {
    revocation._setRateLimitWait({ capMs: 5, jitterMs: 0, markedBudgetMs: 1000 });
    await seed('rt-m1', { markedDaysAgo: 1 });
    script.set('rt-m1', [429, 'ok']);
    await revocation.runTokenHealth();
    expect(runLine()).not.toMatch(/waitBudget/);
  });

  describe('the invariant: the budget stops requests, never the bound decision', () => {
    // m-spend uses the whole budget first, so every account after it meets a spent budget.
    async function spendFirst() {
      revocation._setRateLimitWait({ capMs: 60, jitterMs: 0, markedBudgetMs: 60 });
      await seed('rt-a-spend', { markedDaysAgo: 1 });
      script.set('rt-a-spend', [429]);
    }

    it('a mark past its hold bound met after the budget is spent is still force-erased', async () => {
      await spendFirst();
      const gone = await seed('rt-b-past', { markedDaysAgo: 4 });
      script.set('rt-b-past', [429]);

      const r = await revocation.runTokenHealth();

      expect(refreshes('rt-b-past')).toHaveLength(0); // not asked: the budget is spent (CMP366-1)
      expect(r).toMatchObject({ confirmed: 1, forced: 1 });
      const doc = await lean(gone);
      expect(doc.spotifyToken).toBeNull();
      expect(doc.spotifyRevocationErasedAt).toBeInstanceOf(Date);
      expect(await ServeEvent.countDocuments({ userId: gone })).toBe(0);
    });

    it('a due mark met after the budget is spent is held, never confirmed', async () => {
      await spendFirst();
      const kept = await seed('rt-b-due', { markedDaysAgo: 2.5 }); // past the confirm, inside the bound
      script.set('rt-b-due', [429]);

      const r = await revocation.runTokenHealth();

      expect(r).toMatchObject({ confirmed: 0, forced: 0, held: 1 });
      const doc = await lean(kept);
      expect(doc.spotifyToken).not.toBeNull();
      expect(doc.spotifyRevocationSuspectedAt).toBeInstanceOf(Date);
      expect(await ServeEvent.countDocuments({ userId: kept })).toBe(1);
    });

    it('a due mark that would answer invalid_grant is not asked after the budget is spent: held, never confirmed', async () => {
      await spendFirst();
      const kept = await seed('rt-b-due', { markedDaysAgo: 2.5 });
      script.set('rt-b-due', ['grant']);

      const r = await revocation.runTokenHealth();

      expect(refreshes('rt-b-due')).toHaveLength(0);
      expect(r).toMatchObject({ confirmed: 0, forced: 0, held: 1 });
      expect((await lean(kept)).spotifyToken).not.toBeNull();
    });

    // SEC366-3: past its bound with no fresh answer, the mark is forced — the run errs toward erasure, never
    // past the bound.
    it('a mark past its bound that would answer is not asked after the budget is spent: forced', async () => {
      await spendFirst();
      const gone = await seed('rt-b-past', { markedDaysAgo: 4 });
      script.set('rt-b-past', ['ok']);

      const r = await revocation.runTokenHealth();

      expect(refreshes('rt-b-past')).toHaveLength(0);
      expect(r).toMatchObject({ confirmed: 1, forced: 1, cleared: 0 });
      expect((await lean(gone)).spotifyToken).toBeNull();
    });
  });

  it('after a slow marked phase the general pass still starts, and its marks are dated from the run start', async () => {
    revocation._setRateLimitWait({ capMs: 60, jitterMs: 0, markedBudgetMs: 120 });
    for (const rt of ['rt-m1', 'rt-m2', 'rt-m3']) {
      await seed(rt, { markedDaysAgo: 1 });
      script.set(rt, ['slow']);
    }
    const fresh = await seed('rt-z-general');
    script.set('rt-z-general', ['grant']);

    const now = Date.now();
    const r = await revocation.runTokenHealth({ now });

    expect(refreshes('rt-z-general')).toHaveLength(1);
    expect(r).toMatchObject({ marked: 1 });
    expect((await lean(fresh)).spotifyRevocationSuspectedAt.getTime()).toBe(now);
  });
});

describe('SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES: default 45 minutes, [1, 60], clamped like its siblings', () => {
  it('defaults to 45 minutes', () => {
    expect(revocation._config()).toMatchObject({ markedWaitBudgetMs: 45 * 60_000, clamped: false });
  });

  it.each([['1', 1], ['30', 30], ['60', 60]])('%s is kept', (v, min) => {
    process.env.SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES = v;
    expect(revocation._config()).toMatchObject({ markedWaitBudgetMs: min * 60_000, clamped: false });
  });

  it.each([['0'], ['-5'], ['61'], ['1000'], ['junk']])('%s falls back to 45, clamped', (v) => {
    process.env.SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES = v;
    expect(revocation._config()).toMatchObject({ markedWaitBudgetMs: 45 * 60_000, clamped: true });
  });
});
