'use strict';

// A stateful stand-in for the Redis client with real command semantics for what the shared limits use: strings with a
// millisecond expiry (set with PX and NX, get, pttl, pexpire, incrby, decrby, del) and MULTI. Expiry reads Date.now(), so a
// test that moves the clock moves the keys' lives. `outage.on` makes every command reject as a dropped socket does; a client
// that lacks a command throws a TypeError, as a real one does when the code calls a command it does not have.
function createCounterRedis() {
  const store = new Map(); // key -> { v: string, exp: number|null }
  const outage = { on: false };
  const live = (k) => {
    const e = store.get(k);
    if (e && e.exp !== null && e.exp <= Date.now()) { store.delete(k); return null; }
    return e || null;
  };
  const guard = () => { if (outage.on) throw Object.assign(new Error('ECONNRESET'), { code: 'ECONNRESET' }); };
  const cmd = {
    set(k, v, ...opts) {
      const nx = opts.includes('NX');
      const px = opts.includes('PX') ? Number(opts[opts.indexOf('PX') + 1]) : null;
      if (nx && live(k)) return null;
      store.set(k, { v: String(v), exp: px === null ? null : Date.now() + px });
      return 'OK';
    },
    get(k) { const e = live(k); return e ? e.v : null; },
    pttl(k) { const e = live(k); return !e ? -2 : e.exp === null ? -1 : e.exp - Date.now(); },
    pexpire(k, ms) { const e = live(k); if (!e) return 0; e.exp = Date.now() + Number(ms); return 1; },
    incrby(k, n) { const e = live(k) || { v: '0', exp: null }; e.v = String(Number(e.v) + Number(n)); store.set(k, e); return Number(e.v); },
    decrby(k, n) { const e = live(k) || { v: '0', exp: null }; e.v = String(Number(e.v) - Number(n)); store.set(k, e); return Number(e.v); },
    del(k) { return store.delete(k) ? 1 : 0; },
  };
  const client = { store, outage };
  for (const name of Object.keys(cmd)) client[name] = async (...a) => { guard(); return cmd[name](...a); };
  client.multi = () => {
    const ops = [];
    const chain = { async exec() { guard(); return ops.map((op) => { try { return [null, op()]; } catch (e) { return [e, null]; } }); } };
    for (const name of Object.keys(cmd)) chain[name] = (...a) => { ops.push(() => cmd[name](...a)); return chain; };
    return chain;
  };
  return client;
}

module.exports = { createCounterRedis };
