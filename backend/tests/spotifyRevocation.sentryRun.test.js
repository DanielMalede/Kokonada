'use strict';

// The resilience audit of #366 at c0a5882 on OPS-703's run event:
//   RA-1 (S2): a run that force-erased and then threw in the general pass sent neither its line nor its
//     event — the very case the owner ruled must open a security-incident record. The line and the event
//     are now sent in a finally, tagged aborted=yes, and the error is rethrown.
//   RA-2 (S2): captureMessage merged the breadcrumbs other code recorded on the global and isolation
//     scopes (an outgoing-HTTP breadcrumb keeps its path, e.g. /v1/playlists/<id>/tracks). The run event
//     now carries no breadcrumb.
//   RA-9 (S3, pre-existing): a run that ends with purgeFailures above 0 now sends its event too.
// The REAL Sentry SDK through the app's initSentry, transport swapped for an in-memory one; real MongoDB.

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
const ServeEvent = require('../app/models/ServeEvent');
const { __fake: redis } = require('../app/config/redis');
const { initSentry } = require('../app/config/sentry');
const revocation = require('../app/services/privacy/spotifyRevocation');

jest.setTimeout(120000);
const DAY = 24 * 3600 * 1000;

let mem;
beforeAll(async () => {
  initSentry(null);
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_spotify_revocation_sentry_run_it' });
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
    if (a === 429) throw Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '0' }, data: {} } });
    if (a === 'reset') throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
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

describe('RA-1: the line and the event survive a general pass that throws', () => {
  it('RA-1: a forced erasure while the breaker held still sends its error event when the general pass then throws', async () => {
    await holdBreaker({ withPastBound: true });
    await seed('rt-general');
    const realFind = User.find.bind(User);
    jest.spyOn(User, 'find').mockImplementation((filter, ...rest) => {
      if (filter && filter.spotifyRevocationSuspectedAt === null) throw new Error('database unavailable');
      return realFind(filter, ...rest);
    });

    await expect(revocation.runTokenHealth()).rejects.toThrow('database unavailable');

    const line = console.log.mock.calls.map((c) => c.join(' ')).find((l) => l.startsWith('[spotifyRevocation]'));
    expect(line).toMatch(/ forced=1 /);
    expect(line).toMatch(/ breaker=held /);
    expect(line).toMatch(/ aborted=1( |$)/);
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('error');
    expect(events[0].tags).toMatchObject({ forcedWhileBreaker: 'yes', aborted: 'yes' });
    expect(JSON.stringify(events)).not.toContain('database unavailable');
    expectNoPersonalData(events);
  });

  it('a run that completes is tagged aborted=no', async () => {
    await holdBreaker();
    await revocation.runTokenHealth();
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].tags).toMatchObject({ aborted: 'no' });
  });
});

describe('RA-2: the run event carries no breadcrumb recorded elsewhere', () => {
  const CANARY = '/v1/playlists/PLAYLIST-CANARY-7731/tracks';
  function recordElsewhere() {
    Sentry.getGlobalScope().addBreadcrumb({ category: 'http', type: 'http', data: { url: `https://api.spotify.com${CANARY}`, method: 'POST' } });
    Sentry.getIsolationScope().addBreadcrumb({ category: 'http', type: 'http', data: { url: `https://api.spotify.com${CANARY}?iso=1` } });
    Sentry.addBreadcrumb({ category: 'socket', message: `emitted for ${CANARY}` });
  }
  afterEach(() => {
    Sentry.getGlobalScope().clearBreadcrumbs();
    Sentry.getIsolationScope().clearBreadcrumbs();
    Sentry.getCurrentScope().clearBreadcrumbs();
  });

  it('(precondition) a plain message event in this process does carry those breadcrumbs', async () => {
    recordElsewhere();
    Sentry.captureMessage('control');
    const events = await sentEvents();
    expect(JSON.stringify(events)).toContain('PLAYLIST-CANARY-7731');
  });

  it('RA-2: the run event carries no breadcrumb recorded elsewhere in the process', async () => {
    recordElsewhere();
    await holdBreaker();
    await revocation.runTokenHealth();
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].breadcrumbs ?? []).toEqual([]);
    expect(JSON.stringify(events)).not.toContain('PLAYLIST-CANARY-7731');
  });
});

describe('RA-9: a purge failure sends the event', () => {
  it('a run that ends with purgeFailures above 0 sends one warning', async () => {
    const gone = await seed('rt-due', { markedDaysAgo: 2.5 });
    script.set('rt-due', 'grant');
    jest.spyOn(ServeEvent, 'deleteMany').mockRejectedValue(new Error('purge write failed'));

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ breaker: 'closed', forced: 0, purgeFailures: 1 });
    expect(String((await User.findById(gone).lean()).spotifyToken)).toBe('null');
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ purgeFailures: 'yes' });
    expect(events[0].extra).toMatchObject({ purgeFailures: 1 });
    expectNoPersonalData(events);
  });
});

// CMP366-2 (the compliance-auditor on #366 at d8e8805, S2): a general pass cut short sends the event
// (generalStopped=yes); a lap still open a day after it began is an error (lapOverdue=yes).
describe('CMP366-2: a general pass cut short is not silent', () => {
  const LAP_KEY = 'spotifyTokenHealth:lapStartedAt';
  async function rateLimitedPass() {
    for (const n of [1, 2, 3, 4, 5]) {
      await seed(`rt-g${n}`);
      script.set(`rt-g${n}`, 429);
    }
  }

  it('a pass stopped short on its first day is a warning, generalStopped=yes, lapOverdue=no', async () => {
    await rateLimitedPass();
    await revocation.runTokenHealth();
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ generalStopped: 'yes', lapOverdue: 'no', breaker: 'closed' });
    expectNoPersonalData(events);
  });

  it('a lap still open a day after it began is an error, lapOverdue=yes', async () => {
    await rateLimitedPass();
    const now = Date.now();
    redis.__keys.set(LAP_KEY, String(now - DAY));
    await revocation.runTokenHealth({ now });
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('error');
    expect(events[0].tags).toMatchObject({ generalStopped: 'yes', lapOverdue: 'yes', forcedWhileBreaker: 'no' });
    expect(events[0].fingerprint).toEqual(['spotify-token-health', 'error']);
  });

  it('a completed lap is quiet, whatever its start', async () => {
    await seed('rt-g1');
    redis.__keys.set(LAP_KEY, String(Date.now() - 3 * DAY));
    await revocation.runTokenHealth();
    expect(await sentEvents()).toEqual([]);
  });
});

// The regulatory-researcher's brief on #366 at d8e8805.
describe('forcedWhileBreaker counts what happened when each erasure was forced', () => {
  // Gap a: an unlink made while the breaker held whose purge then failed twice is still a forced, confirmed
  // unlink (the token is gone); purgeFailures counts the owed purge on its own.
  it('gap a: a forced unlink while the breaker held whose purge failed is an error, forcedWhileBreaker=yes', async () => {
    await holdBreaker({ withPastBound: true });
    jest.spyOn(ServeEvent, 'deleteMany').mockRejectedValue(new Error('purge write failed'));

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ breaker: 'held', forced: 1, confirmed: 1, purgeFailures: 1, forcedWhileBreaker: 1 });
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('error');
    expect(events[0].tags).toMatchObject({ forcedWhileBreaker: 'yes', purgeFailures: 'yes' });
    expectNoPersonalData(events);
  });

  // Gap b: the breaker can open in the general pass after step 3 forced an erasure with it closed; that
  // erasure was not made while the breaker held.
  it('gap b: an erasure forced with the breaker closed stays forcedWhileBreaker=no when the breaker opens later', async () => {
    await seed('rt-a-past', { markedDaysAgo: 4 });
    script.set('rt-a-past', 'reset'); // a transient answer past the bound: forced, breaker closed
    await seed('rt-b-general');
    script.set('rt-b-general', 'client'); // the general pass then opens the breaker

    const r = await revocation.runTokenHealth();

    expect(r).toMatchObject({ breaker: 'open', forced: 1, forcedWhileBreaker: 0 });
    const events = await sentEvents();
    expect(events).toHaveLength(1);
    expect(events[0].level).toBe('warning');
    expect(events[0].tags).toMatchObject({ breaker: 'open', forced: 'yes', forcedWhileBreaker: 'no' });
    expect(events[0].extra).toMatchObject({ forcedWhileBreaker: 0 });
  });
});
