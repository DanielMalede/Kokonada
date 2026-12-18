'use strict';

// Track 3's test harness: a real Mongo (mongodb-memory-server), a real User, a real typed access token and the
// real requireToken, and the track's own routers mounted exactly as app/index.js mounts them (mounts.d/set.js).
// Callers jest.mock config/redis and config/sentry before requiring this file.

const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function startMongo(dbName) {
  const mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName });
  return async () => {
    await mongoose.disconnect();
    await mem.stop();
  };
}

function buildApp() {
  const app = express();
  app.use(express.json());
  // eslint-disable-next-line global-require
  for (const { path, router } of require('../../app/routes/mounts.d/set')) app.use(`/api${path}`, router);
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => res.status(500).json({ code: 'SERVER_ERROR' }));
  return app;
}

async function makeUser(email = `u${Date.now()}${Math.random()}@example.test`) {
  // eslint-disable-next-line global-require
  const User = require('../../app/models/User');
  // eslint-disable-next-line global-require
  const { signTyped } = require('../../app/services/auth/typedTokens');
  const user = await User.create({ email, name: 'T', ssoProvider: 'google', ssoId: `g-${Math.random().toString(36).slice(2)}` });
  const token = signTyped('access', { userId: String(user._id) }, 600);
  return { user, userId: String(user._id), auth: `Bearer ${token}` };
}

/**
 * A stateful Redis fake with the semantics the live store and the erasure registry use: string values, a TTL per
 * key (EX), set-if-absent (NX), DEL of many keys, SCAN MATCH with real glob semantics, and WATCH/MULTI/EXEC that
 * aborts when the watched key was written in between. `__keys()` lists what is alive.
 */
function fakeRedis() {
  const m = new Map(); // key -> { v, exp }
  const alive = (k) => {
    const e = m.get(k);
    if (e && e.exp && e.exp <= Date.now()) m.delete(k);
    return m.get(k);
  };
  const glob = (p) => new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  let watched = null;
  let dirty = false;
  const c = {
    async get(k) { return alive(k)?.v ?? null; },
    async set(k, v, ...args) {
      const nx = args.includes('NX');
      const exIdx = args.indexOf('EX');
      if (nx && alive(k)) return null;
      m.set(k, { v: String(v), exp: exIdx >= 0 ? Date.now() + Number(args[exIdx + 1]) * 1000 : null });
      if (watched === k) dirty = true;
      return 'OK';
    },
    async del(...keys) {
      let n = 0;
      for (const k of keys.flat()) {
        if (alive(k) && m.delete(k)) n += 1;
        if (watched === k) dirty = true;
      }
      return n;
    },
    async exists(k) { return alive(k) ? 1 : 0; },
    async scan(_cursor, _match, pattern) {
      const re = glob(pattern);
      return ['0', [...m.keys()].filter((k) => alive(k) && re.test(k))];
    },
    async watch(k) { watched = k; dirty = false; return 'OK'; },
    async unwatch() { watched = null; return 'OK'; },
    multi() {
      const ops = [];
      const tx = {
        set(...a) { ops.push(a); return tx; },
        async exec() {
          if (dirty) { watched = null; return null; }
          watched = null;
          for (const a of ops) await c.set(...a);
          return ops.map(() => [null, 'OK']);
        },
      };
      return tx;
    },
    __keys: () => [...m.keys()].filter((k) => alive(k)),
    __value: (k) => alive(k)?.v ?? null,
  };
  return c;
}

module.exports = { startMongo, buildApp, makeUser, fakeRedis };
