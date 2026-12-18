'use strict';

// Seam SM-2 — track 4's socket handlers: the offer events (S-09…S-16, and the S-19 body_match addendum). An array
// of register(socket, deps) functions, registered by app/sockets/index.js on every connection in the order set,
// offers, account. Only track 4 edits this file.
//
// Client → server, acked (socket.md § Versioning): offer_shown (S-10, the card's only reporter), offer_answer
// (S-11), body_match (S-19, BE-414 "match my body now"). Server → client events are emitted by the engine
// (services/offers) to the user's wire >= 3 sockets. The user is always the authenticated socket's; a payload
// never names it. Every ack is { ok: true, … } or { ok: false, code }: an exception's text never reaches it,
// and nothing here logs a payload (T1).
//
// Round 2 (security-auditor at b09ab81): each socket has one request budget for the three doors together
// (OFFER_SOCKET_RATE, SEC-380-4), checked before anything else; and another user's set reads as SET_NOT_FOUND,
// never NOT_OWNER (SEC-380-6), as on the HTTP doors.

const { WIRE_VERSION, isVocab } = require('../../contracts/wire');
const { captureException } = require('../../config/sentry');
const { getOfferEngine } = require('../../services/offers');
const { OFFER_SOCKET_RATE } = require('../../services/offers/params');

const refuse = (code) => ({ ok: false, code });
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isKey = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100;
const optMs = (v) => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0);

// Validates the common shape, runs the request against the engine and acks once. Every registration below is
// an inline arrow with a literal event name, so the Art. 9 structural guard (tests/art9GateClass.structural)
// reads each door's body. None reads a biometric: a body match reads the live sample from the offer store.
// A sliding window of admitted request times; a refused request is not recorded (playbackEvent.js's rule).
function admit(budget, nowMs = Date.now()) {
  budget.hits = budget.hits.filter((t) => t > nowMs - OFFER_SOCKET_RATE.windowMs);
  if (budget.hits.length >= OFFER_SOCKET_RATE.max) return false;
  budget.hits.push(nowMs);
  return true;
}

const CODE_ON_SOCKET = Object.freeze({ NOT_OWNER: 'SET_NOT_FOUND' });
const outward = (reply) => (reply && reply.ok === false && CODE_ON_SOCKET[reply.code] ? refuse(CODE_ON_SOCKET[reply.code]) : reply);

async function respond(socket, budget, event, payload, ack, validate, run) {
  if (typeof ack !== 'function') return;
  let reply;
  try {
    if (!admit(budget)) reply = refuse('RATE_LIMITED');
    else if (!payload || typeof payload !== 'object' || Array.isArray(payload)) reply = refuse('BAD_PAYLOAD');
    else if (payload.v !== WIRE_VERSION) reply = refuse('UNSUPPORTED_VERSION');
    else if (!isId(payload.setId) || !validate(payload)) reply = refuse('BAD_PAYLOAD');
    else reply = outward(await run(getOfferEngine(), String(socket.data.user._id), payload));
  } catch (err) {
    captureException(err instanceof Error ? err : new Error('offer handler failed'), { scope: 'socket.offers', event });
    reply = refuse('SERVER_ERROR');
  }
  ack(reply);
}

// S-10: the in-app card only; notif and lock are reported over HTTP (H-20) by the native layer.
const validShown = (p) => isId(p.offerId) && p.surface === 'card';
// S-11: first answer from any surface wins.
const validAnswer = (p) => isId(p.offerId) && typeof p.accept === 'boolean' && isVocab('offerSurface', p.surface)
  && (p.idemKey === undefined || isKey(p.idemKey)) && optMs(p.msToTrackEnd);
// S-19 (addendum, BE-414): the user's tap reads the body now and moves the set's direction; never an offer.
const validBodyMatch = (p) => isVocab('offerSurface', p.surface) && isKey(p.idemKey) && optMs(p.msToTrackEnd);

function registerOffers(socket) {
  // Built on the first connection, so every instance holding a socket subscribes to kokonada:* (S-16).
  getOfferEngine();
  const budget = { hits: [] };
  socket.on('offer_shown', async (payload, ack) => {
    await respond(socket, budget, 'offer_shown', payload, ack, validShown,
      (engine, userId, p) => engine.shown({ userId, setId: p.setId, offerId: p.offerId, surface: 'card' }));
  });
  socket.on('offer_answer', async (payload, ack) => {
    await respond(socket, budget, 'offer_answer', payload, ack, validAnswer, (engine, userId, p) => engine.answer({
      userId, setId: p.setId, offerId: p.offerId, accept: p.accept, surface: p.surface, idemKey: p.idemKey, msToTrackEnd: p.msToTrackEnd,
    }));
  });
  socket.on('body_match', async (payload, ack) => {
    await respond(socket, budget, 'body_match', payload, ack, validBodyMatch, (engine, userId, p) => engine.matchBodyNow({
      userId, setId: p.setId, surface: p.surface, idemKey: p.idemKey, msToTrackEnd: p.msToTrackEnd,
    }));
  });
}

module.exports = [registerOffers];
