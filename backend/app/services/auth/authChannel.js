'use strict';

// S-17 delivery: the `kokonada:auth` channel (docs/contracts/socket.md S-17). When an account's epoch moves, every
// socket of that account opened under an older epoch is told `auth_revoked` and disconnected, on this instance
// at once and on every other instance through Redis pub/sub. The 60-second epoch sweep (accountSocket.js, P-28)
// is the fallback when Redis is down or a message is lost.
//
// A socket of the phone that caused the bump (`keepDid`, or `keepJti` for a client with no installation) is
// disconnected WITHOUT auth_revoked: it holds a fresh
// session from the same response and reconnects on it. No message carries a token, an email or a code; the
// payload is { userId, ep, reason, keepDid } and none of it is logged.

const crypto = require('crypto');
const { getRedis, createConnection } = require('../../config/redis');

const CHANNEL = 'kokonada:auth';
const REASONS = Object.freeze(['other_phone', 'signed_out_everywhere', 'password_reset', 'email_changed', 'account_deleted']);
const INSTANCE = crypto.randomUUID();

let ioRef = null;
let subscriber = null;

function getIo() {
  if (ioRef) return ioRef;
  try {
    return require('../../sockets/index').getIo();
  } catch {
    return null;
  }
}

function revokeSocket(socket, reason) {
  try {
    if (reason) socket.emit('auth_revoked', { v: 3, reason });
  } finally {
    socket.disconnect(true);
  }
}

// Applies one message to this instance's sockets. ep: the account's new epoch (sockets at or above it stay).
async function deliverLocal({ userId, ep, reason, keepDid = null, keepJti = null }) {
  const io = getIo();
  if (!io || !userId) return 0;
  const sockets = await io.in(`user:${userId}`).fetchSockets();
  let n = 0;
  for (const s of sockets) {
    const sockEp = Number.isInteger(s.data?.ep) ? s.data.ep : 0;
    if (ep !== null && ep !== undefined && sockEp >= ep) continue;
    const own = (keepDid && s.data?.did === keepDid) || (keepJti && s.data?.jti === keepJti);
    revokeSocket(s, own ? null : reason);
    n += 1;
  }
  return n;
}

async function publish(message) {
  if (!REASONS.includes(message.reason)) throw new TypeError('unknown auth_revoked reason');
  const msg = {
    userId: String(message.userId), ep: message.ep ?? null, reason: message.reason,
    keepDid: message.keepDid ?? null, keepJti: message.keepJti ?? null,
  };
  await deliverLocal(msg);
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.publish(CHANNEL, JSON.stringify({ ...msg, from: INSTANCE }));
  } catch {
    // The sweep is the fallback (P-28).
  }
}

// Subscribes this instance once; a no-op without Redis. Called with the socket server.
function start(io) {
  if (io) ioRef = io;
  if (subscriber || !getRedis()) return;
  try {
    subscriber = createConnection({ lazyConnect: false });
    if (!subscriber) return;
    subscriber.on('error', () => {});
    subscriber.subscribe(CHANNEL).catch(() => {});
    subscriber.on('message', (channel, raw) => {
      if (channel !== CHANNEL) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || msg.from === INSTANCE || !REASONS.includes(msg.reason)) return;
      deliverLocal(msg).catch(() => {});
    });
  } catch {
    subscriber = null;
  }
}

async function stop() {
  const s = subscriber;
  subscriber = null;
  ioRef = null;
  if (s) { try { await s.quit(); } catch { /* closed */ } }
}

module.exports = { CHANNEL, REASONS, publish, deliverLocal, start, stop, revokeSocket };
