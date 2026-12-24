'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// The version gate's server half (docs/contracts/http.md H-60, parameters.md P-34, P-35): GET /health also answers
// `minBuild` (an integer) and `minVersionName` (a string) when MIN_APP_BUILD and MIN_APP_VERSION_NAME name them. A value
// that is absent or malformed leaves its key out, so the phone blocks nothing (fail open), and the boot says so once,
// in one fixed line that carries no value. The route stays cheap and unauthenticated.

const fs = require('fs');
const path = require('path');
const request = require('supertest');

jest.mock('../app/config/db', () => jest.fn().mockResolvedValue(undefined));
jest.mock('../app/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  getRedis: jest.fn(() => null),
  createConnection: jest.fn(),
}));
jest.mock('../app/workers', () => ({ startInProcessWorkers: jest.fn(() => []) }));
jest.mock('../app/config/sentry', () => ({
  initSentry: jest.fn(),
  captureException: jest.fn(),
  sentryErrorHandler: (err, req, res, next) => next(err),
}));

// Assembling the whole app is slow on a busy machine.
jest.setTimeout(60000);

const VARS = ['MIN_APP_BUILD', 'MIN_APP_VERSION_NAME'];
const saved = {};
beforeEach(() => { for (const v of VARS) { saved[v] = process.env[v]; delete process.env[v]; } });
afterEach(() => { for (const v of VARS) { if (saved[v] === undefined) delete process.env[v]; else process.env[v] = saved[v]; } });

const minVersion = () => require('../app/config/minVersion');
const loadApp = (env = {}) => {
  Object.assign(process.env, env);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  let app;
  jest.isolateModules(() => { ({ app } = require('../app/index')); });
  return { app, warn };
};

describe('config/minVersion.js reads the two variables', () => {
  const read = (env) => minVersion().readMinVersion(env);

  it('names nothing when neither is set', () => {
    expect(read({})).toEqual({ fields: {}, malformed: false });
  });

  it('answers both, as an integer and a string', () => {
    expect(read({ MIN_APP_BUILD: '12', MIN_APP_VERSION_NAME: '1.1.0' })).toEqual({ fields: { minBuild: 12, minVersionName: '1.1.0' }, malformed: false });
  });

  it('a build alone is answered alone', () => {
    expect(read({ MIN_APP_BUILD: '7' })).toEqual({ fields: { minBuild: 7 }, malformed: false });
  });

  it('surrounding spaces are not part of the value', () => {
    expect(read({ MIN_APP_BUILD: ' 12 ', MIN_APP_VERSION_NAME: ' 1.1 ' }).fields).toEqual({ minBuild: 12, minVersionName: '1.1' });
  });

  it.each(['12abc', 'abc', '-3', '+3', '1.5', '0', '00', '012', '', '   ', '1e3', '0x10', '1,000', '٣', '2100000001', '99999999999999999999', 'NaN', 'Infinity', '12\n13'])(
    'a malformed build %p leaves minBuild out, and the name with it, and counts as malformed',
    (bad) => {
      expect(read({ MIN_APP_BUILD: bad, MIN_APP_VERSION_NAME: '1.1.0' })).toEqual({ fields: {}, malformed: true });
    },
  );

  it('the largest build Google Play allows is accepted; one more is not', () => {
    expect(read({ MIN_APP_BUILD: '2100000000' }).fields).toEqual({ minBuild: 2100000000 });
    expect(read({ MIN_APP_BUILD: '2100000001' }).fields).toEqual({});
  });

  it.each(['1.1.0-beta', '<b>1</b>', '1..2', '.1', '1.', 'v1.1', '1.1.0.0.0', '1'.repeat(30), '١.٠', ''])(
    'a malformed name %p leaves minVersionName out and keeps the build',
    (bad) => {
      expect(read({ MIN_APP_BUILD: '12', MIN_APP_VERSION_NAME: bad })).toEqual({ fields: { minBuild: 12 }, malformed: bad.trim() !== '' });
    },
  );

  it('a name with no build says nothing a phone can use: no key, and it counts as malformed', () => {
    expect(read({ MIN_APP_VERSION_NAME: '1.1.0' })).toEqual({ fields: {}, malformed: true });
  });

  it('returns a fresh, plain object each time (no shared state)', () => {
    const a = read({ MIN_APP_BUILD: '12' });
    a.fields.minBuild = 99;
    expect(read({ MIN_APP_BUILD: '12' }).fields.minBuild).toBe(12);
  });
});

describe('GET /health', () => {
  afterEach(() => jest.restoreAllMocks());

  it('answers exactly status and ts when nothing is configured, with no warning', async () => {
    const { app, warn } = loadApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['status', 'ts']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('adds minBuild as a number and minVersionName as a string, with no credential at all', async () => {
    const { app, warn } = loadApp({ MIN_APP_BUILD: '12', MIN_APP_VERSION_NAME: '1.1.0' });
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', minBuild: 12, minVersionName: '1.1.0' });
    expect(typeof res.body.minBuild).toBe('number');
    expect(warn).not.toHaveBeenCalled();
  });

  it('reads the variables when asked, so a changed value is seen without a restart', async () => {
    const { app } = loadApp({ MIN_APP_BUILD: '12' });
    expect((await request(app).get('/health')).body.minBuild).toBe(12);
    process.env.MIN_APP_BUILD = '13';
    expect((await request(app).get('/health')).body.minBuild).toBe(13);
    delete process.env.MIN_APP_BUILD;
    expect('minBuild' in (await request(app).get('/health')).body).toBe(false);
  });

  it('a malformed value fails open: the keys are absent, the answer is still 200, and the boot warned once with a fixed line', async () => {
    const { app, warn } = loadApp({ MIN_APP_BUILD: '12abc', MIN_APP_VERSION_NAME: 'SECRET-LOOKING-VALUE' });
    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(['status', 'ts']);
    }
    expect(warn).toHaveBeenCalledTimes(1);
    const line = warn.mock.calls[0].join(' ');
    expect(line).not.toContain('12abc');
    expect(line).not.toContain('SECRET-LOOKING-VALUE');
    expect(warn.mock.calls[0]).toHaveLength(1);
  });

  it('is the same fixed line for every kind of malformed value, and none for a good or an empty one', () => {
    const say = (env) => { const lines = []; minVersion().warnIfMalformed(env, (l, ...rest) => lines.push([l, ...rest])); return lines; };
    const bad = ['12abc', '-3', '1.5', '99999999999'].map((b) => say({ MIN_APP_BUILD: b }));
    for (const l of bad) expect(l).toEqual(bad[0]);
    expect(bad[0]).toEqual([[minVersion().MALFORMED_WARNING]]);
    expect(say({ MIN_APP_BUILD: '12', MIN_APP_VERSION_NAME: '1.1.0' })).toEqual([]);
    expect(say({ MIN_APP_BUILD: '', MIN_APP_VERSION_NAME: '' })).toEqual([]);
    expect(say({})).toEqual([]);
  });
});

describe('backend/.env.example names the two variables and sets neither', () => {
  const example = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8').split(/\r?\n/);
  it.each(VARS)('%s is listed, empty, with a comment above it', (name) => {
    const i = example.findIndex((l) => l.startsWith(`${name}=`));
    expect(i).toBeGreaterThan(0);
    expect(example[i]).toBe(`${name}=`);
    expect(example[i - 1].startsWith('#')).toBe(true);
  });
});
