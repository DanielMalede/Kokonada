'use strict';

// Login throttle (H-33; security F11). Wrong logins count per (email, IP) and per IP, in Redis, shared by every
// instance. SEC-382-9: every count is also kept in this process's own bounded map, and a Redis that is absent or
// errors is answered from that map, never as "no wrong tries" (the throttle never fails open). Past a free allowance the next try waits a delay that
// doubles per wrong try, up to 15 minutes; there is never a hard per-email lock, so nobody can lock a known
// user out. Every current-password check (change password, email change) counts against the same counter.
// Keys hold the keyed email hash, never the email.

const { getRedis } = require('../../config/redis');

const WINDOW_S = 15 * 60;
const FREE_PER_PAIR = 5;
const FREE_PER_IP = 30;
const MAX_DELAY_S = 15 * 60;

const MEMORY_MAX = 10000;
const memory = new Map();

function readMemory(key) {
  const v = memory.get(key);
  if (v && v.exp <= Date.now()) { memory.delete(key); return null; }
  return v ? v.val : null;
}

// Bounded: expired entries go first, then the oldest written (a Map iterates in insertion order).
function writeMemory(key, val) {
  memory.delete(key);
  memory.set(key, { val, exp: Date.now() + WINDOW_S * 1000 });
  if (memory.size <= MEMORY_MAX) return;
  const t = Date.now();
  for (const [k, v] of memory) if (v.exp <= t) memory.delete(k);
  for (const k of memory.keys()) {
    if (memory.size <= MEMORY_MAX) break;
    memory.delete(k);
  }
}

async function read(key) {
  const local = readMemory(key);
  const redis = getRedis();
  if (!redis) return local;
  try {
    // Redis is authoritative while it answers (a success on another instance clears it there); the map, which
    // mirrors every write, answers only when it errors.
    const raw = await redis.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return local;
  }
}

async function write(key, val) {
  writeMemory(key, val);
  const redis = getRedis();
  if (!redis) return;
  try { await redis.set(key, JSON.stringify(val), 'EX', WINDOW_S); } catch { /* the map holds it */ }
}

async function clear(key) {
  memory.delete(key);
  const redis = getRedis();
  if (!redis) return;
  try { await redis.set(key, JSON.stringify({ n: 0, last: 0 }), 'EX', 1); } catch { /* best effort */ }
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
const memorySize = () => memory.size;

module.exports = { check, fail, succeed, resetForTests, memorySize, FREE_PER_PAIR, FREE_PER_IP, MAX_DELAY_S, MEMORY_MAX };
