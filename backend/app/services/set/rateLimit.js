'use strict';

// Token buckets for the set doors (SEC-379-4; socket.md: RATE_LIMITED). A bucket holds up to `burst` tokens and
// refills at `perSec`; a request takes one or is refused. Per socket (one per connection, dropped with it) and per
// user (shared by the user's sockets on this instance; an idle bucket is dropped once it would be full again, so
// the map holds only users who are active now). Pure arithmetic on the clock handed in: no timer, nothing logged.

function bucket({ burst, perSec }, now) {
  return { tokens: burst, at: now, burst, perSec };
}

function refill(b, now) {
  const dt = Math.max(0, now - b.at) / 1000;
  b.tokens = Math.min(b.burst, b.tokens + dt * b.perSec);
  b.at = Math.max(b.at, now);
}

/** True when `b` (refilled to `now`) has a whole token. */
function hasToken(b, now) {
  refill(b, now);
  return b.tokens >= 1;
}

const users = new Map(); // userId -> bucket

function userBucket(userId, rate, now) {
  let b = users.get(userId);
  if (!b) {
    b = bucket(rate, now);
    users.set(userId, b);
  }
  return b;
}

// Drop the users whose bucket has refilled: they hold no state worth keeping.
function prune(now) {
  for (const [id, b] of users) {
    refill(b, now);
    if (b.tokens >= b.burst) users.delete(id);
  }
}

/**
 * A gate for one socket: `take(userId)` → true when both the socket's and the user's bucket had a token (and takes
 * one from each), false when either is empty (and takes nothing).
 */
function socketGate({ socketRate, userRate, now = () => Date.now() }) {
  let mine = null;
  let calls = 0;
  return {
    take(userId) {
      const t = now();
      if (!mine) mine = bucket(socketRate, t);
      calls += 1;
      if (calls % 100 === 0) prune(t);
      const ub = userBucket(String(userId), userRate, t);
      if (!hasToken(mine, t) || !hasToken(ub, t)) return false;
      mine.tokens -= 1;
      ub.tokens -= 1;
      return true;
    },
  };
}

module.exports = { socketGate, _resetUsers: () => users.clear() };
