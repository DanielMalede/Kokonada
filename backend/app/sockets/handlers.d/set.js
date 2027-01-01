'use strict';

// Seam SM-2 - track 3's socket handlers: the set events (S-01 to S-08, S-14). An array of register(socket, deps)
// functions, registered by app/sockets/index.js on every connection in the order set, offers, account. Only track 3
// edits this file.
//
// Every acked v3 request answers { ok, ... } or { ok:false, code } from the closed list (socket.md, Acks). An
// exception's text never reaches a payload or a log line: it is reported under the event's name only (T1).
// set_playback has no ack, so a refusal answers wire_error (S-18). biometric_push (S-14) stays on the legacy handler,
// which routes a v3 sample to setBus only.

const engine = require('../../services/set/setEngine');
const otherPhoneSet = require('../../services/set/otherPhoneSet');
const P = require('../../services/set/params');
const { socketGate } = require('../../services/set/rateLimit');
const { setStartDown } = require('../../services/generation/providerDown');
const biometric = require('../biometricHandler');
const { captureException } = require('../../config/sentry');

// The user's playback provider, read the way the generation reads it. Null when none is connected (NO_PROVIDER).
async function defaultResolveProvider(userId) {
  // Lazy: the user model and the provider rule load only when a set starts.
  const User = require('../../models/User');
  const { resolveMusicProvider, resolvePlaybackProvider } = require('../../utils/providerSelect');
  const user = await User.findById(userId);
  if (!user) return null;
  return resolvePlaybackProvider(user) || resolveMusicProvider(user) || null;
}

// BE-860: while Spotify's 429 holds every search of the app, no set can be built for anyone.
function defaultProviderDown(provider) {
  return setStartDown(provider, require('../../services/spotify').sharedPauseMs?.());
}

const SERVER_ERROR = Object.freeze({ ok: false, code: 'SERVER_ERROR' });
const RATE_LIMITED = Object.freeze({ ok: false, code: 'RATE_LIMITED' });

// RA-211: the set_starts this process took, by user and reqId, for as long as their acks are replayed. A repeat whose
// first is not here was taken by a process that has gone (a phone holds one socket): its build died with it.
const startsHere = new Map(); // key -> expiry
function noteStart(key) {
  const now = Date.now();
  for (const [k, exp] of startsHere) if (exp <= now) startsHere.delete(k);
  const known = startsHere.has(key);
  startsHere.set(key, now + P.PENDING_SET_TTL_S * 1000);
  return known;
}

// One acked door: the handler's answer, or SERVER_ERROR. An event sent without an ack function is dropped: the
// contract makes every one of these requests acked, and a reply nobody can read is work nobody asked for. A request
// past the socket's or the user's token bucket is refused before any work (SEC-379-4). Bound to one socket's gate,
// so every door still reads acked('<event>', <handler>) (art9GateClass.structural scans that shape).
const ackedBy = (gate) => (event, run) => async (payload, ack) => {
  if (typeof ack !== 'function') return;
  let answer;
  try {
    answer = gate() ? await run(payload) : RATE_LIMITED;
  } catch (err) {
    captureException(err, { scope: `set.${event}` });
    answer = SERVER_ERROR;
  }
  // F-17: a refused set_start left no trace on the server. The code alone.
  if (event === 'set_start' && !answer?.ok) console.warn(`[set] set_start refused: ${answer?.code}`);
  try { ack(answer); } catch { /* a client that hung up */ }
};

function registerSet(socket, deps = {}) {
  const userId = () => socket?.data?.user?._id;
  const resolveProvider = deps.resolveProvider || defaultResolveProvider;
  const providerDown = deps.providerDown || defaultProviderDown;
  const limiter = socketGate({ socketRate: P.SOCKET_RATE, userRate: P.USER_RATE, ...(deps.now ? { now: deps.now } : {}) });
  const gate = () => limiter.take(userId());
  const acked = ackedBy(gate);
  // BE-871: a set left playing on a phone the account moved from is ended, and the request asked once more.
  const pastOtherPhone = async (run) => {
    const res = await run();
    if (res?.code !== 'SET_ALREADY_PLAYING' || !(await otherPhoneSet.clearedFor({ userId: userId(), did: socket?.data?.did }))) return res;
    return run();
  };

  socket.on('set_start', acked('set_start', async (payload) => {
    const key = `${userId()}:${payload?.reqId}`;
    const known = noteStart(key);
    let res;
    let pending;
    try {
      res = await pastOtherPhone(() => engine.start({ userId: userId(), payload, deps: { resolveProvider, providerDown } }));
      if (res?.ok && res.duplicate) pending = await engine.pendingOf(userId(), res.setId);
    } catch (err) {
      // SEC-BP-15: no build began here, so this process does not claim it and the phone's repeat builds the set.
      if (!known) startsHere.delete(key);
      throw err;
    }
    if (!res || !res.ok) {
      if (!known) startsHere.delete(key);
      return res;
    }
    // A set already built (its tracks are held), playing or gone is never built again.
    if (res.duplicate) {
      // BE-807: built and not playing yet: its playlist_ready may have reached nobody, so it is sent again, after the ack.
      const ready = engine.readyOf(pending, res.setId, payload.reqId);
      if (ready) setImmediate(() => socket.emit('playlist_ready', ready));
      if (known || pending?.tracks !== null) return { ok: true, setId: res.setId, duplicate: true };
    }
    // The build reports on the v2 events under reqId; the ack does not wait for it.
    biometric.startSetGeneration(socket, { setId: res.setId, reqId: payload.reqId })
      .catch((err) => captureException(err, { scope: 'set.generate' }));
    return { ok: true, setId: res.setId, ...(res.duplicate ? { duplicate: true } : {}) };
  }));

  // BE-855: the offer token in the ack carries this session's epoch and installation (H-46).
  socket.on('set_playing', acked('set_playing', (payload) => pastOtherPhone(() => engine.playing({ userId: userId(), payload, session: { ep: socket?.data?.ep, did: socket?.data?.did } }))));
  socket.on('set_boundary', acked('set_boundary', (payload) => engine.boundary({ userId: userId(), payload })));
  socket.on('steer_set', acked('steer_set', (payload) => engine.steer({ userId: userId(), payload })));
  socket.on('set_end', acked('set_end', (payload) => engine.end({ userId: userId(), payload })));

  // S-05: no ack. A refusal answers wire_error with the closed code.
  socket.on('set_playback', async (payload) => {
    let res;
    try {
      res = gate() ? await engine.playback({ userId: userId(), payload }) : RATE_LIMITED;
    } catch (err) {
      captureException(err, { scope: 'set.set_playback' });
      res = SERVER_ERROR;
    }
    if (res && res.ok === false) socket.emit('wire_error', { v: 3, event: 'set_playback', code: res.code });
  });
}

module.exports = [registerSet];
