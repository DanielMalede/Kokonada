'use strict';

// HTTP idempotency (http.md § Conventions; D-07 idem:*): a write that carries `Idempotency-Key` answers a repeat
// with its first response, for 24 hours. Scoped per user and per route, so two routes never share a key.

const live = require('./liveStore');
const P = require('./params');

const KEY_RE = /^[A-Za-z0-9-]{8,64}$/;

/** Wraps `handler(req) → { status, body }`; sends it, or the stored first response for a repeated key. */
function idempotent(route, handler) {
  return async function idempotentRoute(req, res, next) {
    try {
      const raw = req.headers['idempotency-key'];
      const key = typeof raw === 'string' && KEY_RE.test(raw) ? raw : null;
      const slot = key ? `idem:${String(req.user._id)}:http:${route}:${key}` : null;
      if (slot) {
        const first = await live.get(slot);
        if (first) return first.body === undefined ? res.status(first.status).end() : res.status(first.status).json(first.body);
      }
      const out = await handler(req);
      if (slot && out.status < 400) await live.setNX(slot, out, P.IDEM_TTL_S);
      return out.body === undefined ? res.status(out.status).end() : res.status(out.status).json(out.body);
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { idempotent };
