'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// Seam SM-1 — routes/mounts.d/ (docs/contracts/README.md SM-1, http.md § Conventions "Mounting"). Each
// mounts.d/*.js exports { path, router } and is mounted under /api in filename order, behind the /api rate
// limiter and ahead of the error handler, so a track adds routes without editing app/index.js. With only the
// placeholder in the directory, the app is exactly what it was.

const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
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

const MOUNTS_DIR = path.join(__dirname, '..', 'app', 'routes', 'mounts.d');
const stackOf = (app) => app._router?.stack ?? app.router?.stack ?? [];

function tmpDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mounts-d-'));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
  return dir;
}

const routerFile = (mountPath, reply) => `
  const express = require(${JSON.stringify(require.resolve('express'))});
  const router = express.Router();
  router.get('/ping', (req, res) => res.json({ from: ${JSON.stringify(reply)} }));
  module.exports = { path: ${JSON.stringify(mountPath)}, router };
`;

describe('SM-1 the real app with the real mounts.d', () => {
  let mod;
  beforeAll(() => { jest.isolateModules(() => { mod = require('../app/index'); }); });

  it('the directory exists and holds no route module yet (only the placeholder)', () => {
    expect(fs.existsSync(MOUNTS_DIR)).toBe(true);
    const js = fs.readdirSync(MOUNTS_DIR).filter((n) => n.endsWith('.js') && !n.startsWith('_') && !n.startsWith('.'));
    expect(js).toEqual([]);
  });

  it('mounts nothing, and the app keeps exactly its seven routers with the error handler last', () => {
    expect(mod.mounted).toEqual([]);
    const names = stackOf(mod.app).map((l) => l.name);
    expect(names.filter((n) => n === 'router')).toHaveLength(7);
    expect(names[names.length - 1]).toBe('errorHandler');
  });
});

describe('SM-1 the real app with a route module dropped into mounts.d', () => {
  let mod;
  const probe = path.join(MOUNTS_DIR, '10-probe.js');
  const second = path.join(MOUNTS_DIR, '20-boom.js');

  beforeAll(() => {
    const realReaddir = fs.readdirSync;
    jest.spyOn(fs, 'readdirSync').mockImplementation((dir, ...rest) => (
      path.resolve(String(dir)) === path.resolve(MOUNTS_DIR) ? ['20-boom.js', '.gitkeep', '10-probe.js'] : realReaddir(dir, ...rest)
    ));
    jest.isolateModules(() => {
      jest.doMock(probe, () => {
        const r = require('express').Router();
        r.get('/ping', (req, res) => res.json({ ok: true }));
        return { path: '/probe', router: r };
      }, { virtual: true });
      jest.doMock(second, () => {
        const r = require('express').Router();
        r.get('/fail', () => { throw new Error('boom'); });
        return { path: '/boom', router: r };
      }, { virtual: true });
      mod = require('../app/index');
    });
  });
  afterAll(() => jest.restoreAllMocks());

  it('mounts it under /api in filename order', async () => {
    expect(mod.mounted).toEqual([{ file: '10-probe.js', path: '/probe' }, { file: '20-boom.js', path: '/boom' }]);
    const res = await request(mod.app).get('/api/probe/ping');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect((await request(mod.app).get('/probe/ping')).status).toBe(404);
  });

  it('it sits behind the /api rate limiter', async () => {
    const res = await request(mod.app).get('/api/probe/ping');
    expect(res.status).toBe(200); // the mounted route answered, not a 404 that also passes the limiter
    expect(res.headers).toHaveProperty('ratelimit-limit');
  });

  it('a throw in a mounted route reaches the real error handler (no stack, no message on a 5xx)', async () => {
    const res = await request(mod.app).get('/api/boom/fail');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });

  it('the existing routers stay ahead of the mounted ones', () => {
    const names = stackOf(mod.app).map((l) => l.name);
    expect(names.filter((n) => n === 'router')).toHaveLength(9);
    expect(names[names.length - 1]).toBe('errorHandler');
  });
});

describe('SM-1 loadMounts(app, dir)', () => {
  let loadMounts;
  beforeAll(() => { jest.isolateModules(() => { ({ loadMounts } = require('../app/index')); }); });

  it('mounts every *.js in filename order and skips placeholders, _private, dotfiles and non-js', async () => {
    const dir = tmpDir({
      '20-b.js': routerFile('/b', 'b'),
      '10-a.js': routerFile('/a', 'a'),
      '11-a2.js': routerFile('/a', 'a2'),
      '_helper.js': 'throw new Error("must not load")',
      '.hidden.js': 'throw new Error("must not load")',
      '.gitkeep': '',
      'README.md': '# not a module',
      'notes.json': '{}',
    });
    const app = express();
    const mounted = loadMounts(app, dir);
    expect(mounted).toEqual([
      { file: '10-a.js', path: '/a' },
      { file: '11-a2.js', path: '/a' },
      { file: '20-b.js', path: '/b' },
    ]);
    expect((await request(app).get('/api/a/ping')).body).toEqual({ from: 'a' }); // first mounted wins
    expect((await request(app).get('/api/b/ping')).body).toEqual({ from: 'b' });
  });

  it('a missing directory mounts nothing', () => {
    expect(loadMounts(express(), path.join(os.tmpdir(), 'no-such-mounts-d-dir'))).toEqual([]);
  });

  it.each([
    ['no path', 'module.exports = { router: require("express").Router() };'],
    ['a path without a leading slash', 'module.exports = { path: "x", router: require("express").Router() };'],
    ['the bare root', 'module.exports = { path: "/", router: require("express").Router() };'],
    ['a parent segment', 'module.exports = { path: "/a/../auth", router: require("express").Router() };'],
    ['a route parameter', 'module.exports = { path: "/:id", router: require("express").Router() };'],
    ['a wildcard', 'module.exports = { path: "/a*", router: require("express").Router() };'],
    ['a trailing slash', 'module.exports = { path: "/a/", router: require("express").Router() };'],
    ['no router', 'module.exports = { path: "/a" };'],
    ['a router that is not a function', 'module.exports = { path: "/a", router: {} };'],
  ])('refuses to boot on a module with %s, naming the file', (_label, body) => {
    const fixed = body.replace(/require\("express"\)/g, `require(${JSON.stringify(require.resolve('express'))})`);
    const dir = tmpDir({ '30-bad.js': fixed });
    expect(() => loadMounts(express(), dir)).toThrow(/mounts\.d\/30-bad\.js/);
  });
});
