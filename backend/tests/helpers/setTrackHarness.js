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

module.exports = { startMongo, buildApp, makeUser };
