'use strict';

// A stateful stand-in for the Redis client the auth services use, with real command semantics (RA-33): strings
// (get/set/publish), hashes (hgetall, MULTI of hincrby/hset/expire) and del. Each command takes effect atomically
// when it runs. `yieldBetweenCalls` makes every command wait a turn of the event loop, as a socket does.
// `outage.get` fails the reads, `outage.set` the writes. A client that lacks a command throws a TypeError, as a
// real one does when the code calls a command it does not have.
function createRedisFake({ yieldBetweenCalls = false } = {}) {
  const store = new Map();
  const outage = { get: false, set: false };
  const tick = () => (yieldBetweenCalls ? new Promise((r) => setImmediate(r)) : Promise.resolve());
  const hash = (k) => { const h = store.get(k); return h instanceof Map ? h : new Map(); };
  const client = {
    store,
    outage,
    async set(k, v, ...opts) { await tick(); if (outage.set) throw new Error('ECONNRESET'); if (opts.includes('NX') && store.has(k)) return null; store.set(k, v); return 'OK'; },
    async get(k) { await tick(); if (outage.get) throw new Error('ECONNRESET'); return store.has(k) ? store.get(k) : null; },
    async publish() { return 0; },
    async hgetall(k) { await tick(); if (outage.get) throw new Error('ECONNRESET'); const h = store.get(k); return h instanceof Map ? Object.fromEntries(h) : {}; },
    async del(k) { await tick(); if (outage.set) throw new Error('ECONNRESET'); return store.delete(k) ? 1 : 0; },
    multi() {
      const ops = [];
      const chain = {
        hincrby(k, f, by) { ops.push(() => { const h = hash(k); h.set(f, String(Number(h.get(f) || 0) + by)); store.set(k, h); return Number(h.get(f)); }); return chain; },
        hset(k, f, v) { ops.push(() => { const h = hash(k); h.set(f, String(v)); store.set(k, h); return 1; }); return chain; },
        expire() { ops.push(() => 1); return chain; },
        async exec() { await tick(); if (outage.set) throw new Error('ECONNRESET'); return ops.map((op) => [null, op()]); },
      };
      return chain;
    },
  };
  return client;
}

module.exports = { createRedisFake };
