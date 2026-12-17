'use strict';

// Login throttle (H-33; security F11). Wrong logins count per (email, IP) and per IP, in Redis, shared by every
// instance (an in-process map only when Redis is absent). Past a free allowance the next try waits a delay that
// doubles per wrong try, up to 15 minutes; there is never a hard per-email lock, so nobody can lock a known
// user out. Every current-password check (change password, email change) counts against the same counter.
// Keys hold the keyed email hash, never the email.

const { getRedis } = require('../../config/redis');

const WINDOW_S = 15 * 60;
const FREE_PER_PAIR = 5;
const FREE_PER_IP = 30;
const MAX_DELAY_S = 15 * 60;

const memory = new Map();

async function read(key) {
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  const v = memory.get(key);
  if (v && v.exp <= Date.now()) { memory.delete(key); return null; }
  return v ? v.val : null;
}

async function write(key, val) {
  const redis = getRedis();
  if (redis) {
    try { await redis.set(key, JSON.stringify(val), 'EX', WINDOW_S); } catch { /* best effort */ }
    return;
  }
  memory.set(key, { val, exp: Date.now() + WINDOW_S * 1000 });
}

async function clear(key) {
  const redis = getRedis();
  if (redis) {
    try { await redis.set(key, JSON.stringify({ n: 0, last: 0 }), 'EX', 1); } catch { /* best effort */ }
    return;
  }
  memory.delete(key);
}

const pairKey = (eh, ip) => `auth:login:pair:${eh}:${ip || '-'}`;
const ipKey = (ip) => `auth:login:ip:${ip || '-'}`;

function waitFor(entry, free, now) {
  if (!entry || entry.n <= free) return 0;
  const delay = Math.min(MAX_DELAY_S, 2 ** (entry.n - free));
  const left = Math.ceil(entry.last / 1000 + delay - now / 1000);
  return left > 0 ? left : 0;
}

// → { ok: true } or { ok: false, retryAfterSec }.
async function check({ emailHash, ip, now = Date.now() }) {
  const [pair, perIp] = await Promise.all([read(pairKey(emailHash, ip)), read(ipKey(ip))]);
  const wait = Math.max(waitFor(pair, FREE_PER_PAIR, now), waitFor(perIp, FREE_PER_IP, now));
  return wait > 0 ? { ok: false, retryAfterSec: wait } : { ok: true };
}

async function fail({ emailHash, ip, now = Date.now() }) {
  for (const key of [pairKey(emailHash, ip), ipKey(ip)]) {
    const e = (await read(key)) || { n: 0, last: 0 };
    await write(key, { n: e.n + 1, last: now });
  }
}

async function succeed({ emailHash, ip }) {
  await clear(pairKey(emailHash, ip));
}

function resetForTests() { memory.clear(); }

module.exports = { check, fail, succeed, resetForTests, FREE_PER_PAIR, FREE_PER_IP, MAX_DELAY_S };
