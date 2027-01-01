'use strict';

// Seam SM-1 — track 4's routes: the offer and privacy routes (H-20…H-22, and the H-27 body-match addendum). An array
// of { path, router }, mounted under /api by app/index.js in the order set, offers, account. Only track 4 edits
// this file; it may require further router files by literal path (features.js).
//
// H-20 POST /api/sets/:setId/offers/:offerId/shown   offer (sid = setId) or access · surfaces notif, lock only
// H-21 POST /api/sets/:setId/offers/:offerId/answer  offer (sid = setId) or access
// H-27 POST /api/sets/:setId/body-match              offer (sid = setId) or access · BE-414 "match my body now"
// H-22 GET  /api/features                            access (features.js)
//
// The `/sets` prefix is shared with track 3's router (H-03). Each route here authenticates itself, so a request
// track 3's router does not match falls through to these. Errors use the new-route shape { code }; another
// user's set reads as SET_NOT_FOUND (no existence hint). Nothing here logs.

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const { isVocab } = require('../../contracts/wire');
const { getOfferEngine } = require('../../services/offers');

const STATUS = Object.freeze({
  BAD_PAYLOAD: [400, 'BAD_REQUEST'],
  SET_NOT_FOUND: [404, 'SET_NOT_FOUND'],
  NOT_OWNER: [404, 'SET_NOT_FOUND'],
  OFFER_UNKNOWN: [404, 'OFFER_UNKNOWN'],
  FEATURE_OFF: [404, 'FEATURE_OFF'],
  OFFER_EXPIRED: [410, 'OFFER_EXPIRED'],
  SET_NOT_PLAYING: [409, 'SET_NOT_PLAYING'],
  CONSENT_WITHDRAWN: [409, 'CONSENT_WITHDRAWN'],
  NOT_PLAYING: [409, 'NOT_PLAYING'],
  NO_LIVE_SOURCE: [409, 'NO_LIVE_SOURCE'],
});

const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isKey = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100;
const optMs = (v) => v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0);
const bad = (res) => res.status(400).json({ code: 'BAD_REQUEST' });

// An `offer` token opens only the set it was minted for (claim `sid`).
function scopeToSet(req, res, next) {
  if (req.auth?.typ === 'offer' && String(req.auth.claims?.sid ?? '') !== req.params.setId) {
    return res.status(403).json({ code: 'WRONG_TOKEN_TYPE' });
  }
  return next();
}

// Engine result → HTTP: `ok` is dropped from a success, a refusal maps through STATUS.
function reply(res, result) {
  if (result.ok) {
    const { ok: _ok, ...body } = result;
    return res.status(200).json(body);
  }
  const [status, code] = STATUS[result.code] || [500, 'SERVER_ERROR'];
  return res.status(status).json({ code });
}

const sets = express.Router({ mergeParams: true });
// RA-14: the same id rule as the socket doors (a string of 1 to 64 characters), after authentication, before the
// engine and any store key.
const requireSetId = (req, res, next) => (isId(req.params.setId) ? next() : bad(res));
const guard = [requireToken('offer', 'access'), scopeToSet, requireSetId];

sets.post('/:setId/offers/:offerId/shown', ...guard, async (req, res) => {
  const { surface } = req.body || {};
  if (!isId(req.params.offerId) || (surface !== 'notif' && surface !== 'lock')) return bad(res);
  return reply(res, await getOfferEngine().shown({
    userId: String(req.user._id), setId: req.params.setId, offerId: req.params.offerId, surface,
  }));
});

sets.post('/:setId/offers/:offerId/answer', ...guard, async (req, res) => {
  const { accept, surface, idemKey, msToTrackEnd } = req.body || {};
  if (!isId(req.params.offerId) || typeof accept !== 'boolean' || !isVocab('offerSurface', surface)
    || (idemKey !== undefined && !isKey(idemKey)) || !optMs(msToTrackEnd)) return bad(res);
  return reply(res, await getOfferEngine().answer({
    userId: String(req.user._id), setId: req.params.setId, offerId: req.params.offerId, accept, surface, idemKey, msToTrackEnd,
  }));
});

sets.post('/:setId/body-match', ...guard, async (req, res) => {
  const { surface, idemKey, msToTrackEnd } = req.body || {};
  if (!isVocab('offerSurface', surface) || !isKey(idemKey) || !optMs(msToTrackEnd)) return bad(res);
  return reply(res, await getOfferEngine().matchBodyNow({
    userId: String(req.user._id), setId: req.params.setId, surface, idemKey, msToTrackEnd,
  }));
});

module.exports = [
  { path: '/sets', router: sets },
  ...require('./features'),
];
