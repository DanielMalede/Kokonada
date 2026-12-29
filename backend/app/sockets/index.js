'use strict';

const { Server } = require('socket.io');
const { verifyTyped } = require('../services/auth/typedTokens');
const { epochHolds, tokenEpoch } = require('../services/auth/epoch');
const { isRevoked } = require('../utils/tokenDenylist');
const User = require('../models/User');
const { registerBiometricHandler } = require('./biometricHandler');
const { captureException } = require('../config/sentry');

// Live Socket.IO server instance, captured on creation so non-socket code
// (e.g. the watch HR ingest controller) can look up a user's browser socket.
let _io = null;

// Seam SM-2: one handlers file per track (set = track 3, offers = track 4, account = track 6), each an array of
// register(socket, deps) functions, required by literal path so the source guards can follow every module.
// Registered on every connection in that order, after the biometric handler. A malformed entry stops the server.
const HANDLER_GROUPS = Object.freeze([
  { file: 'set', handlers: require('./handlers.d/set') },
  { file: 'offers', handlers: require('./handlers.d/offers') },
  { file: 'account', handlers: require('./handlers.d/account') },
]);
function loadHandlers(groups) {
  const out = [];
  for (const { file, handlers } of groups) {
    if (!Array.isArray(handlers)) throw new Error(`handlers.d/${file}.js must export an array of register(socket, deps)`);
    handlers.forEach((register, i) => {
      if (typeof register !== 'function') throw new Error(`handlers.d/${file}.js[${i}] must be a register(socket, deps) function`);
      out.push({ file, register });
    });
  }
  return out;
}

// The wire version the client declared in handshake.auth.wire (socket.md § Versioning). A client that declares
// none, or anything but a small positive integer, is a wire v2 client: what every shipping client is today.
const LEGACY_WIRE = 2;
function parseWire(value) {
  return Number.isInteger(value) && value >= 1 && value <= 1000 ? value : LEGACY_WIRE;
}

function createSocketServer(httpServer, { handlerGroups = HANDLER_GROUPS } = {}) {
  const handlers = loadHandlers(handlerGroups);
  // No `cors` option at all. Engine.IO only builds a CORS middleware when `opts.cors` is truthy,
  // so omitting it emits no Access-Control-Allow-Origin and no browser page can open this socket.
  // It was never a real gate anyway — Engine.IO wires the same `cors` npm middleware, which sets
  // headers and calls next(); it does NOT reject an upgrade (that was half of BE-008). The only
  // client is the React Native app, which is not a browser and is authenticated by an explicit
  // `handshake.auth.token`. `FRONTEND_URL` was its last reader in this file.
  const io = new Server(httpServer);

  io.use(async (socket, next) => {
    try {
      // BE-008 — EXPLICIT CREDENTIAL ONLY. This handshake used to fall back to the raw
      // `Cookie:` header, which was a cross-site WebSocket hijacking hole: the session
      // cookie is `SameSite=None` in production so a browser attaches it to CROSS-SITE
      // requests; a WebSocket upgrade is exempt from the same-origin policy; and
      // `/socket.io/` never reaches Express middleware at all (Engine.IO installs its own
      // request/upgrade listeners ahead of it), so `csrfOriginGuard` could never see this
      // door. Any page on the internet could open an authenticated duplex socket for a
      // logged-in user and read back Art.9 biometric payloads.
      //
      // An Origin check is NOT the fix — nothing here reads one, and React Native sends
      // none, so an allowlist would break the real client while the hole stayed open to
      // anyone willing to omit the header. The fix is to refuse the AMBIENT credential the
      // browser attaches by itself and require an EXPLICIT one. Both shipping clients
      // already pass `auth.token` (mobile/.../net/socketFactory.ts).
      // Pinned by tests/socket.crossSite.test.js.
      const token = socket.handshake.auth?.token;

      if (!token) return next(new Error('unauthorized'));

      // Handshake (socket.md, BE-124): an access token only. An offer, erase, stepup, reset or connect token
      // opens no socket.
      const { claims: payload } = verifyTyped(token, ['access']);

      // A logged-out (revoked-jti) token must not open a socket either — the
      // HTTP middleware already refuses it; this door has to match. (audit S8-1)
      const ifSilent = () => require('../services/auth/devices').sessionEnded(payload.userId, payload.did); // BE-915
      if (payload.jti && (await isRevoked(payload.jti, { ifSilent }))) {
        return next(new Error('unauthorized'));
      }

      const user = await User.findById(payload.userId).select(
        '-spotifyToken -youtubeMusicToken -wearableToken'
      );

      if (!user || user.deletedAt) return next(new Error('unauthorized'));
      // ...issued under the account's current epoch: a phone signed out elsewhere opens nothing.
      if (!epochHolds(payload, user)) return next(new Error('unauthorized'));

      socket.data.user = user;
      // Sockets outlive JWTs. Remember the expiry so in-session packets can be
      // refused once the token dies instead of trusting the handshake forever,
      // and the jti so logout can kill exactly this token's socket. (audit S8-4)
      socket.data.tokenExp = payload.exp || null;
      socket.data.jti = payload.jti || null;
      socket.data.wire = parseWire(socket.handshake.auth?.wire);
      socket.data.ep = tokenEpoch(payload);
      socket.data.did = payload.did ?? null;
      next();
    } catch (err) {
      // Bad/expired tokens are routine and expected — don't report those. Anything
      // else caught here (e.g. a DB error while loading the user) is a real fault that
      // was previously swallowed silently; surface it.
      const expected = err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError'
        || err.name === 'TypedTokenError');
      if (!expected) captureException(err, { scope: 'socket.auth' });
      next(new Error('unauthorized'));
    }
  });

  // Low-level engine failures (failed WebSocket upgrades, transport/handshake errors,
  // reconnect failures) never reach the middleware above — capture them here so a client
  // that can't stay connected is visible instead of silently dark. Engine.IO passes a PLAIN
  // object {req, code, message, context}; handed to Sentry as-is it is serialized with the raw
  // request (its header list — cookies, Bearer — and the URL with its session id). Only the code,
  // Engine.IO's fixed message and the context's error name leave the process.
  io.engine.on('connection_error', (err) => {
    captureException(new Error(`engine.io ${err?.code}: ${err?.message}`), {
      scope: 'socket.engine',
      code: err?.code,
      reason: err?.context?.name,
    });
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.user._id}`);
    // Refuse every packet that arrives after the handshake JWT expired: tell the
    // client why (so it can refresh + reconnect), then drop the connection. (audit S8-2)
    socket.use((packet, next) => {
      const exp = socket.data.tokenExp;
      if (exp && Date.now() / 1000 >= exp) {
        socket.emit('auth_expired');
        socket.disconnect(true);
        return; // swallow the packet — never reaches handlers
      }
      next();
    });
    // Per-socket runtime errors (handler throws, transport drops mid-stream).
    socket.on('error', (err) => {
      captureException(err, { scope: 'socket', userId: String(socket.data.user?._id) });
    });
    registerBiometricHandler(socket);
    const deps = Object.freeze({ io });
    for (const { file, register } of handlers) {
      const report = (err) => captureException(err, { scope: 'socket.handlers', file });
      try {
        const out = register(socket, deps);
        if (out && typeof out.then === 'function') out.then(undefined, report);
      } catch (err) {
        report(err);
      }
    }
  });

  _io = io;
  return io;
}

function getIo() {
  return _io;
}

module.exports = { createSocketServer, getIo, loadHandlers, parseWire, HANDLER_GROUPS };
