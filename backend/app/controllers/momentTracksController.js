'use strict';

// H-12 (BE-722) · GET /api/moments/:momentId/tracks. The moment keeps Spotify track ids only (owner ruling 2026-12-22,
// BE-571); the titles are asked of Spotify now, for this response, and kept nowhere (services/set/momentTrackTitles.js).
// The caller's own moment only: another user's reads as not found. A failure is a closed code, never a 500 and never
// Spotify's own text. Nothing on this path is logged.

const momentRepo = require('../repositories/momentRepo');
const User = require('../models/User');
const momentTitles = require('../services/set/momentTrackTitles');

const CLOSED_STATUS = {
  SPOTIFY_NOT_CONNECTED: 409, RECONNECT_REQUIRED: 409, SPOTIFY_REFUSED: 409, SPOTIFY_BUSY: 503, SPOTIFY_UNAVAILABLE: 502, RATE_LIMITED: 429,
};
const bad = (res) => res.status(400).json({ code: 'BAD_REQUEST' });
const uid = (req) => String(req.user._id);

// A whole number written in digits within [min, max], the default when absent, null when anything else.
const wholeNumber = (v, dflt, min, max) => {
  if (v === undefined) return dflt;
  if (typeof v !== 'string' || !/^\d{1,4}$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
};

const page = (body) => ({ retryAfterSec: null, tracksExpired: false, complete: true, next: null, ...body });

async function getTracks(req, res, next) {
  try {
    const limit = wholeNumber(req.query.limit, momentTitles.PAGE_DEFAULT, 1, momentTitles.PAGE_MAX);
    const offset = wholeNumber(req.query.offset, 0, 0, 9999);
    if (limit === null || offset === null) return bad(res);
    const m = await momentRepo.findOwned(uid(req), req.params.momentId);
    if (!m) return res.status(404).json({ code: 'NOT_FOUND' });
    const stored = m.kind === 'set' ? await momentRepo.tracksOf(uid(req), m._id) : null;
    if (!stored) return res.json(page({ tracks: [], total: 0, offset, tracksExpired: m.kind === 'set' }));
    const all = stored.tracks.map((x) => x.id);
    const ids = all.slice(offset, offset + limit);
    if (ids.length === 0) return res.json(page({ tracks: [], total: all.length, offset }));
    const user = await User.findById(uid(req));
    if (!user) return res.status(404).json({ code: 'NOT_FOUND' });
    const out = await momentTitles.fetchTitles(user, ids);
    const end = offset + ids.length;
    return res.json(page({
      tracks: out.tracks, total: all.length, offset, next: end < all.length ? end : null, complete: out.complete, retryAfterSec: out.retryAfterSec,
    }));
  } catch (err) {
    const status = err && CLOSED_STATUS[err.closed];
    if (!status) return next(err);
    if ((err.closed === 'SPOTIFY_BUSY' || err.closed === 'RATE_LIMITED') && err.retryAfterSec) {
      res.set('Retry-After', String(err.retryAfterSec));
      return res.status(status).json({ code: err.closed, retryAfterSec: err.retryAfterSec });
    }
    return res.status(status).json({ code: err.closed });
  }
}

module.exports = { getTracks };
