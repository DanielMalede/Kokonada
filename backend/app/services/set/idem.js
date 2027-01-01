'use strict';

// HTTP idempotency (http.md § Conventions; D-07 idem:*): a write that carries `Idempotency-Key` answers a repeat
// with its first response, for 24 hours. Scoped per user and per route, so two routes never share a key.
//
// What is stored is the route's choice (`record`): a route whose answer carries personal data stores only what it
// needs to rebuild that answer (`replay`), never the data itself (SEC-379-2: H-07 keeps { status, momentId },
// never the answers or "how now").

const live = require('./liveStore');
const P = require('./params');
const { once } = require('./idemClaim');

const KEY_RE = /^[A-Za-z0-9-]{8,64}$/;
const ID_RE = /^[0-9a-fA-F]{24}$/;

const send = (res, out) => (out.body === undefined ? res.status(out.status).end() : res.status(out.status).json(out.body));

/**
 * Wraps `handler(req) → { status, body }`; sends it, or the stored first response for a repeated key.
 * opts.record(out) → the value stored (default: `out` itself); opts.replay(req, stored) → the response for a
 * repeat (default: the stored value).
 */
function idempotent(route, handler, { record = (out) => out, replay = null } = {}) {
  return async function idempotentRoute(req, res, next) {
    try {
      const raw = req.headers['idempotency-key'];
      const key = typeof raw === 'string' && KEY_RE.test(raw) ? raw : null;
      // The slot names the moment a route acts on (SEC-379-10): one key on two moments is two requests.
      const target = req.params && ID_RE.test(String(req.params.momentId ?? '')) ? `${String(req.params.momentId).toLowerCase()}:` : '';
      const slot = key ? `idem:${String(req.user._id)}:http:${route}:${target}${key}` : null;
      if (!slot) return send(res, await handler(req));
      // Claimed first (RA-3): a repeat that arrives while the first runs waits for its response and replays it.
      const r = await once(slot, P.IDEM_TTL_S, () => handler(req), { keep: (out) => out.status < 400, record });
      if (r.first) return send(res, r.out);
      return send(res, replay ? await replay(req, r.stored) : r.stored);
    } catch (err) {
      return next(err);
    }
  };
}

const names = (v, id) => v != null && typeof v === 'object' && (String(v.momentId) === id || String(v.setId) === id);

/**
 * H-08: every idempotency record of the user that names the moment, in its key or in its value (set_start's
 * record holds the setId it made). Another moment's records stay.
 */
async function dropMomentRecords(userId, momentId) {
  const uid = String(userId);
  const id = String(momentId);
  if (!ID_RE.test(uid) || !ID_RE.test(id)) return 0;
  let dropped = 0;
  for (const k of await live.keys(`idem:${uid}:`)) {
    if (k.split(':').includes(id) || names(await live.get(k), id)) {
      await live.del(k);
      dropped += 1;
    }
  }
  return dropped;
}

module.exports = { idempotent, dropMomentRecords };
