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

const { WIRE_VERSION, isVocab } = require('../../contracts/wire');
const { captureException } = require('../../config/sentry');
const { getOfferEngine } = require('../../services/offers');

const refuse = (code) => ({ ok: false, code });
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isKey = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100;
const optMs = (v) => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0);

// Validates the common shape, then runs the request against the engine.
function acked(event, validate, run) {
  return (socket) => {
    socket.on(event, async (payload, ack) => {
      if (typeof ack !== 'function') return;
      let reply;
      try {
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) reply = refuse('BAD_PAYLOAD');
        else if (payload.v !== WIRE_VERSION) reply = refuse('UNSUPPORTED_VERSION');
        else if (!isId(payload.setId) || !validate(payload)) reply = refuse('BAD_PAYLOAD');
        else reply = await run(getOfferEngine(), String(socket.data.user._id), payload);
      } catch (err) {
        captureException(err instanceof Error ? err : new Error('offer handler failed'), { scope: 'socket.offers', event });
        reply = refuse('SERVER_ERROR');
      }
      ack(reply);
    });
  };
}

// S-10: the in-app card only; notif and lock are reported over HTTP (H-20) by the native layer.
const registerShown = acked('offer_shown',
  (p) => isId(p.offerId) && p.surface === 'card',
  (engine, userId, p) => engine.shown({ userId, setId: p.setId, offerId: p.offerId, surface: 'card' }));

// S-11: first answer from any surface wins.
const registerAnswer = acked('offer_answer',
  (p) => isId(p.offerId) && typeof p.accept === 'boolean' && isVocab('offerSurface', p.surface)
    && (p.idemKey === undefined || isKey(p.idemKey)) && optMs(p.msToTrackEnd),
  (engine, userId, p) => engine.answer({
    userId, setId: p.setId, offerId: p.offerId, accept: p.accept, surface: p.surface, idemKey: p.idemKey, msToTrackEnd: p.msToTrackEnd,
  }));

// S-19 (addendum, BE-414): the user's tap reads the body now and moves the set's direction; never an offer.
const registerBodyMatch = acked('body_match',
  (p) => isVocab('offerSurface', p.surface) && isKey(p.idemKey) && optMs(p.msToTrackEnd),
  (engine, userId, p) => engine.matchBodyNow({
    userId, setId: p.setId, surface: p.surface, idemKey: p.idemKey, msToTrackEnd: p.msToTrackEnd,
  }));

function registerOffers(socket) {
  registerShown(socket);
  registerAnswer(socket);
  registerBodyMatch(socket);
}

module.exports = [registerOffers];
