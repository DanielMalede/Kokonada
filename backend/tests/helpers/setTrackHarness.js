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
 * key (EX), set-if-absent (NX), DEL of many keys, SCAN MATCH with real glob semantics, and the live store's compare-and-set
 * script (EVAL), which writes only while the key still holds the value read. `__keys()` lists what is alive.
 */
function fakeRedis() {
  const m = new Map(); // key -> { v, exp }
  const alive = (k) => {
    const e = m.get(k);
    if (e && e.exp && e.exp <= Date.now()) m.delete(k);
    return m.get(k);
  };
  const glob = (p) => new RegExp(`^${p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  const c = {
    async get(k) { return alive(k)?.v ?? null; },
    async set(k, v, ...args) {
      const nx = args.includes('NX');
      const exIdx = args.indexOf('EX');
      if (nx && alive(k)) return null;
      m.set(k, { v: String(v), exp: exIdx >= 0 ? Date.now() + Number(args[exIdx + 1]) * 1000 : null });
      return 'OK';
    },
    async del(...keys) {
      let n = 0;
      for (const k of keys.flat()) {
        if (alive(k) && m.delete(k)) n += 1;
      }
      return n;
    },
    async exists(k) { return alive(k) ? 1 : 0; },
    async scan(_cursor, _match, pattern) {
      const re = glob(pattern);
      return ['0', [...m.keys()].filter((k) => alive(k) && re.test(k))];
    },
    // liveStore.update's compare-and-set script (services/set/liveStore.js CAS_SCRIPT), atomic as one Redis call is:
    // SET with its EX only while the key still holds the value read (ARGV[1] '0': it was absent).
    // liveStore.delIf's script: DEL only while the key still holds ARGV[1].
    async eval(script, _n, k, had, expected, next, ttl) {
      const cur = alive(k)?.v ?? null;
      if (script === require('../../app/services/set/liveStore').DEL_IF_SCRIPT) return cur === had && m.delete(k) ? 1 : 0;
      if (had === '0' ? cur !== null : cur !== expected) return 0;
      m.set(k, { v: String(next), exp: Date.now() + Number(ttl) * 1000 });
      return 1;
    },
    __keys: () => [...m.keys()].filter((k) => alive(k)),
    __value: (k) => alive(k)?.v ?? null,
  };
  return c;
}

module.exports = { startMongo, buildApp, makeUser, fakeRedis };
