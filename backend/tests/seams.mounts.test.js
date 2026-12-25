'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// Seam SM-1 — routes/mounts.d (docs/contracts/README.md SM-1, http.md § Conventions "Mounting"). One file per
// track — set (track 3), offers (track 4), account (track 6) — each an array of { path, router }, required by a
// literal path (so the source guards, e.g. youtubeTokenWriters (d), can follow every module) and mounted under
// /api in that order, behind the /api rate limiter and ahead of the error handler. A track adds routes without
// editing app/index.js. With the three files empty, the app is exactly what it was.

const fs = require('fs');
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

const pingRouter = (reply) => {
  const r = express.Router();
  r.get('/ping', (req, res) => res.json({ from: reply }));
  return r;
};

describe('SM-1 the real mounts.d', () => {
  // The shape, not the content: each track fills its own file, so an entry is checked for what the loader needs.
  it('holds the three track files and track 4\'s features.js; each is an array of { path, router } mounts', () => {
    expect(fs.readdirSync(MOUNTS_DIR).sort()).toEqual(['account.js', 'features.js', 'offers.js', 'set.js']);
    for (const f of ['set', 'offers', 'account']) {
      const mounts = require(path.join(MOUNTS_DIR, f));
      expect([f, Array.isArray(mounts)]).toEqual([f, true]);
      for (const m of mounts) {
        expect(Object.keys(m).sort()).toEqual(['path', 'router']);
        expect(m.path).toMatch(/^\/[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)?$/);
        expect(typeof m.router).toBe('function');
      }
    }
    // Track 4 (contracts SM-1): offers.js mounts the offer routes and re-exports features.js, which app/index.js
    // never requires by itself.
    expect(require(path.join(MOUNTS_DIR, 'offers')).map((m) => m.path)).toEqual(['/sets', '/features']);
  });

  it('app/index.js requires each of them by a literal path', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.js'), 'utf8');
    for (const f of ['set', 'offers', 'account']) {
      expect(src).toContain(`require('./routes/mounts.d/${f}')`);
    }
  });
});

describe('SM-1 the real app with the real mounts.d', () => {
  let mod;
  beforeAll(() => { jest.isolateModules(() => { mod = require('../app/index'); }); });

  it('mounts exactly what the three files hold, in their order, on top of its seven routers, the error handler last', () => {
    const expected = ['set', 'offers', 'account']
      .flatMap((file) => require(path.join(MOUNTS_DIR, file)).map((m) => ({ file, path: m.path })));
    expect(mod.mounted).toEqual(expected);
    const names = stackOf(mod.app).map((l) => l.name);
    expect(names.filter((n) => n === 'router')).toHaveLength(7 + expected.length);
    expect(names[names.length - 1]).toBe('errorHandler');
  });
});

describe('SM-1 the real app with routes in the track files', () => {
  let mod;
  beforeAll(() => {
    jest.isolateModules(() => {
      // Listed in reverse on purpose: the mount order is set, offers, account, whatever the require order.
      jest.doMock('../app/routes/mounts.d/account', () => [{ path: '/shared', router: pingRouter('account') }]);
      jest.doMock('../app/routes/mounts.d/offers', () => {
        const r = require('express').Router();
        r.get('/fail', () => { throw new Error('boom'); });
        return [{ path: '/boom', router: r }, { path: '/shared', router: pingRouter('offers') }];
      });
      jest.doMock('../app/routes/mounts.d/set', () => [{ path: '/probe', router: pingRouter('set') }]);
      mod = require('../app/index');
    });
  });

  it('mounts them under /api in the order set, offers, account', async () => {
    expect(mod.mounted).toEqual([
      { file: 'set', path: '/probe' },
      { file: 'offers', path: '/boom' },
      { file: 'offers', path: '/shared' },
      { file: 'account', path: '/shared' },
    ]);
    const res = await request(mod.app).get('/api/probe/ping');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ from: 'set' });
    expect((await request(mod.app).get('/api/shared/ping')).body).toEqual({ from: 'offers' }); // first mounted wins
    expect((await request(mod.app).get('/probe/ping')).status).toBe(404);
  });

  it('they sit behind the /api rate limiter', async () => {
    const res = await request(mod.app).get('/api/probe/ping');
    expect(res.status).toBe(200); // the mounted route answered, not a 404 that also passes the limiter
    expect(res.headers).toHaveProperty('ratelimit-limit');
  });

  it('a throw in a mounted route reaches the real error handler (no stack, no message on a 5xx)', async () => {
    const res = await request(mod.app).get('/api/boom/fail');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });

  it('the existing routers stay ahead of the mounted ones, the error handler last', () => {
    const names = stackOf(mod.app).map((l) => l.name);
    expect(names.filter((n) => n === 'router')).toHaveLength(11);
    expect(names[names.length - 1]).toBe('errorHandler');
  });
});

describe('SM-1 loadMounts(app, groups)', () => {
  let loadMounts;
  beforeAll(() => { jest.isolateModules(() => { ({ loadMounts } = require('../app/index')); }); });

  it('mounts every entry of every group, in group then array order', async () => {
    const app = express();
    const mounted = loadMounts(app, [
      { file: 'set', mounts: [{ path: '/a', router: pingRouter('a') }, { path: '/a/b', router: pingRouter('ab') }] },
      { file: 'offers', mounts: [] },
      { file: 'account', mounts: [{ path: '/c', router: pingRouter('c') }] },
    ]);
    expect(mounted).toEqual([{ file: 'set', path: '/a' }, { file: 'set', path: '/a/b' }, { file: 'account', path: '/c' }]);
    expect((await request(app).get('/api/a/ping')).body).toEqual({ from: 'a' });
    expect((await request(app).get('/api/a/b/ping')).body).toEqual({ from: 'ab' });
    expect((await request(app).get('/api/c/ping')).body).toEqual({ from: 'c' });
  });

  it.each([
    ['an export that is not an array', { path: '/a', router: () => {} }, /mounts\.d\/set\.js must export an array/],
    ['no path', [{ router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['a path without a leading slash', [{ path: 'x', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['the bare root', [{ path: '/', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['a parent segment', [{ path: '/a/../auth', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['a route parameter', [{ path: '/:id', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['a wildcard', [{ path: '/a*', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['a trailing slash', [{ path: '/a/', router: express.Router() }], /mounts\.d\/set\.js\[0\]/],
    ['no router', [{ path: '/a' }], /mounts\.d\/set\.js\[0\]/],
    ['a router that is not a function', [{ path: '/a', router: {} }], /mounts\.d\/set\.js\[0\]/],
    ['a bad second entry', [{ path: '/a', router: express.Router() }, null], /mounts\.d\/set\.js\[1\]/],
  ])('refuses to boot on %s, naming the file and entry', (_label, mounts, msg) => {
    expect(() => loadMounts(express(), [{ file: 'set', mounts }])).toThrow(msg);
  });
});
