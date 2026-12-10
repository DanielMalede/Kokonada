'use strict';

// OPS-703 (the security-auditor on #365 at 4df7b53, SEC365-2; the owner's ruling of 2026-12-09): nothing
// alerted on a `[spotifyRevocation]` line that needs a person. A wrong-app credential can make Spotify
// answer invalid_grant for every account: the breaker holds, and the day-3 bound then force-erases. A run
// whose line has `breaker=held` or `breaker=open`, `forced=` above 0, `graceExceeded=1` or `config=clamped`
// now sends ONE Sentry event: level warning, or error when an erasure was forced while the breaker held or
// was open (the owner's security-incident case). It carries counts and flags only — never a user id, an
// email, a token or Spotify's answer.
//
// The REAL Sentry SDK, initialised by the app's own initSentry (its scrubbing hooks included); only the
// transport is swapped for an in-memory one, as in tests/harness/sentryWire.harness.js. Real MongoDB, the
// real spotify service and purge. Faked: Spotify's token endpoint (axios) and Redis (a stateful key map).

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';
process.env.SPOTIFY_CLIENT_ID = 'sp_id';
process.env.SPOTIFY_CLIENT_SECRET = 'sp_secret';
process.env.SENTRY_DSN = 'https://public@o0.ingest.sentry.io/0'; // never contacted: the transport is swapped

const envelopes = [];
jest.mock('@sentry/node', () => {
  const real = jest.requireActual('@sentry/node');
  return {
    ...real,
    init: (options) => real.init({
      ...options,
      transport: () => ({
        send: async (envelope) => { envelopes.push(envelope); return {}; },
        flush: async () => true,
      }),
    }),
  };
});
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
const Sentry = require('@sentry/node');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const User = require('../app/models/User');
const { __fake: redis } = require('../app/config/redis');
const { initSentry } = require('../app/config/sentry');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  initSentry(null);
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_sentry_it' });
});
afterAll(async () => {
  await Sentry.close(2000);
  await mongoose.disconnect();
  await mem.stop();
});

let script;
let users;
beforeEach(async () => {
  await User.deleteMany({});
  redis.__keys.clear();
  envelopes.length = 0;
  script = new Map();
  users = [];
  revocation._setRateLimitWait({ capMs: 1, jitterMs: 0 });
  axios.post.mockReset();
  axios.post.mockImplementation(async (_url, body) => {
    const rt = body.get('refresh_token');
    const a = script.get(rt) || 'ok';
    if (a === 'grant') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_grant', error_description: 'Refresh token revoked' } } });
    if (a === 'client') throw Object.assign(new Error('400'), { response: { status: 400, data: { error: 'invalid_client', error_description: 'Invalid client secret' } } });
    return { data: { access_token: `at-${rt}`, expires_in: 3600 } };
  });
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  revocation._setRateLimitWait();
  revocation._clock.now = () => Date.now();
  for (const k of ['SPOTIFY_REVOCATION_BREAKER_MIN']) delete process.env[k];
});

async function seed(rt, { markedDaysAgo = null } = {}) {
  const user = await User.create({ ssoProvider: 'google', ssoId: `sso-${rt}-${Math.random()}`, email: `${rt}@example.test`, musicProvider: 'spotify' });
  user.setToken('spotifyToken', { accessToken: `at0-${rt}`, refreshToken: rt, expiresAt: Date.now() + 3600e3 });
  if (markedDaysAgo !== null) user.spotifyRevocationSuspectedAt = new Date(Date.now() - markedDaysAgo * DAY);
  await user.save();
  users.push({ id: String(user._id), rt });
  return user._id;
}

async function sentEvents() {
  await Sentry.flush(2000);
  return envelopes
    .flatMap(([, items]) => items)
    .filter(([header]) => header.type === 'event')
    .map(([, payload]) => payload);
}

function expectNoPersonalData(events) {
  const text = JSON.stringify(events);
  for (const { id, rt } of users) {
    expect(text).not.toContain(id);
    expect(text).not.toContain(`${rt}@example.test`);
    expect(text).not.toContain(`at0-${rt}`);
    expect(text).not.toContain(`at-${rt}`);
    expect(text).not.toMatch(new RegExp(`"${rt}"|refresh_token`));
  }
  expect(text).not.toMatch(/invalid_grant|invalid_client|Refresh token revoked|Invalid client secret|example\.test/);
}

// The breaker holds when open marks exceed max(BREAKER_MIN, ceil(0.1 × linked)): four open marks of four.
async function holdBreaker({ withPastBound = false } = {}) {
  for (const rt of ['rt-h1', 'rt-h2', 'rt-h3']) {
    await seed(rt, { markedDaysAgo: 1 });
    script.set(rt, 'grant');
  }
  await seed('rt-h4', { markedDaysAgo: withPastBound ? 4 : 1 });
  script.set('rt-h4', 'grant');
}

describe('OPS-703: one Sentry event for a run that needs a person', () => {
  it('a quiet run sends nothing', async () => {
    await seed('rt-a');
    await revocation.runTokenHealth();
    expect(await sentEvents()).toEqual([]);
  });

  it('breaker=held sends one warning, with the counts and flags', async () => {
    await holdBreaker();
    const r = await revocation.runTokenHealth();
    expect(r.breaker).toBe('held');

    const events = await sentEvents();
    expect(events).toHaveLength(1);
    const [e] = events;
    expect(e.level).toBe('warning');
    expect(e.message).toBe('[spotifyRevocation] run needs attention');
    expect(e.tags).toMatchObject({ job: 'spotify-token-health', breaker: 'held', forced: 'no', forcedWhileBreaker: 'no', graceExceeded: 'no', configClamped: 'no' });
    expect(e.extra).toMatchObject({ breaker: 'held', forced: 0, checked: 4, marked: 4 });
    expect(e.fingerprint).toEqual(['spotify-token-health', 'warning']);
    expectNoPersonalData(events);
  });

  it('forced above 0 while the breaker held is an error (the security-incident case)', async () => {
    await holdBreaker({ withPastBound: true });
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ breaker: 'held', forced: 1 });

    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('error');
    expect(events[0].tags).toMatchObject({ breaker: 'held', forced: 'yes', forcedWhileBreaker: 'yes' });
    expect(events[0].extra).toMatchObject({ forced: 1 });
    expect(events[0].fingerprint).toEqual(['spotify-token-health', 'error']);
    expectNoPersonalData(events);
  });

  it('breaker=open (our credentials refused) with a forced erasure is an error', async () => {
    await seed('rt-past', { markedDaysAgo: 4 });
    script.set('rt-past', 'client');
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ breaker: 'open', forced: 1 });

    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('error');
    expect(events[0].tags).toMatchObject({ breaker: 'open', forcedWhileBreaker: 'yes' });
    expectNoPersonalData(events);
  });

  it('breaker=open with nothing forced is a warning', async () => {
    await seed('rt-a');
    script.set('rt-a', 'client');
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ breaker: 'open', forced: 0 });
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ breaker: 'open', forced: 'no' });
  });

  it('forced above 0 with the breaker closed is a warning', async () => {
    revocation._setRateLimitWait({ capMs: 1, jitterMs: 0 });
    await seed('rt-past', { markedDaysAgo: 4 });
    // A transient answer (a network error) past the bound: forced, breaker closed.
    script.set('rt-past', 'ok');
    axios.post.mockImplementation(async () => { throw Object.assign(new Error('reset'), { code: 'ECONNRESET' }); });
    const r = await revocation.runTokenHealth();
    expect(r).toMatchObject({ breaker: 'closed', forced: 1 });
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ breaker: 'closed', forced: 'yes', forcedWhileBreaker: 'no' });
    expectNoPersonalData(events);
  });

  it('config=clamped sends a warning', async () => {
    process.env.SPOTIFY_REVOCATION_BREAKER_MIN = '99';
    await seed('rt-a');
    await revocation.runTokenHealth();
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ configClamped: 'yes', breaker: 'closed' });
  });

  it('graceExceeded sends a warning', async () => {
    await seed('rt-a');
    let t = 0;
    revocation._clock.now = () => { t += revocation.REVOCATION_DAY_GRACE_MS + 1; return t; };
    await revocation.runTokenHealth();
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].tags).toMatchObject({ graceExceeded: 'yes' });
    expect(events[0].extra.durationMs).toBeGreaterThan(revocation.REVOCATION_DAY_GRACE_MS);
  });
});
