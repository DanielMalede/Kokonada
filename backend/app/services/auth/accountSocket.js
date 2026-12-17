'use strict';

// Track 6's socket handlers (seam SM-2, `sockets/handlers.d/account.js`): the kokonada:auth channel and the epoch
// sweep (S-17, P-28). Every socket re-reads its account's epoch from MongoDB every EPOCH_SWEEP_S; a socket opened
// under an older epoch is told why and closed, so a lost channel message (Redis down, an instance restarting)
// costs at most one sweep interval.

const User = require('../../models/User');
const { EPOCH_SWEEP_S } = require('./params');
const { userEpoch } = require('./epoch');
const authChannel = require('./authChannel');

// The reason a socket learns from the sweep, which has no channel message to read it from.
function sweepReason(socket, user) {
  const did = socket.data?.did ?? null;
  if (did && user.activeDeviceId === did) return null; // this phone's own session moved on: reconnect quietly
  if (user.activeDeviceId && did !== user.activeDeviceId) return 'other_phone';
  return 'signed_out_everywhere';
}

async function sweepOnce(socket) {
  if (!socket.connected) return;
  const userId = socket.data?.user?._id;
  if (!userId) return;
  let u;
  try {
    u = await User.findById(userId).select('authEpoch activeDeviceId deletedAt').lean();
  } catch {
    return; // a database error is no verdict; the next sweep asks again
  }
  if (!socket.connected) return;
  if (!u || u.deletedAt) { authChannel.revokeSocket(socket, 'account_deleted'); return; }
  const sockEp = Number.isInteger(socket.data?.ep) ? socket.data.ep : 0;
  if (userEpoch(u) === sockEp) return;
  authChannel.revokeSocket(socket, sweepReason(socket, u));
}

function createAccountHandlers({ sweepMs = EPOCH_SWEEP_S * 1000 } = {}) {
  function registerEpochGuard(socket, deps = {}) {
    authChannel.start(deps.io);
    const timer = setInterval(() => { sweepOnce(socket).catch(() => {}); }, sweepMs);
    if (typeof timer.unref === 'function') timer.unref();
    socket.on('disconnect', () => clearInterval(timer));
  }
  return [registerEpochGuard];
}

module.exports = { createAccountHandlers, sweepOnce, sweepReason };
