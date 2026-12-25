const crypto = require('crypto');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { verifyTyped } = require('../services/auth/typedTokens');
const { takeBatch } = require('../services/wearable/healthBatchBudget');

const WATCH_INGEST_PATH = '/api/integrations/watch/hr';

// True for the high-frequency watch HR ingest endpoint, which has its own
// dedicated limiter and must NOT count against the general /api/ budget.
function isWatchIngest(req) {
  const url = req.originalUrl || '';
  return url.split('?')[0] === WATCH_INGEST_PATH;
}

const HEALTH_BATCH_PATH = '/api/integrations/health/batch';

// BE-857 (W-4): the account that uploads health samples, or null. Only a POST on the exact path with an access token this
// server signed and that has not ended has an account; anything else (no token, a forged, ended or other token) is the
// general limit's. This names a budget and nothing more: the route's own sign-in and consent gate decide, as before.
function healthBatchAccount(req) {
  if (req.method !== 'POST' || (req.originalUrl || '').split('?')[0] !== HEALTH_BATCH_PATH) return null;
  const header = req.headers?.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  try {
    const { userId } = verifyTyped(header.slice(7), ['access']).claims;
    return typeof userId === 'string' && userId ? userId : null;
  } catch { return null; }
}

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isWatchIngest, // watch streaming is governed by watchLimiter instead
  message: { error: 'Too many requests — please try again later' },
});

// The limit over all of /api/. The health upload meets its account's own budget here, before the sign-in reads the
// database, so a session that was revoked is counted as well.
exports.apiLimiter = async (req, res, next) => {
  const account = healthBatchAccount(req);
  if (account === null) return generalLimiter(req, res, next);
  let taken;
  try { taken = await takeBatch(account); } catch (err) { return next(err); }
  if (taken.ok) return next();
  res.set('Retry-After', String(taken.retryAfterSec));
  return res.status(429).json({ error: 'Too many health uploads — please try again later', code: 'RATE_LIMITED', retryAfterSec: taken.retryAfterSec });
};

// Strict limit on auth endpoints to prevent credential stuffing
exports.authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts — please try again in 15 minutes' },
});

// Refresh gets its own budget (security F15: it shared authLimiter with sign-in, so a phone refreshing every 15
// minutes behind a shared NAT spent the sign-in budget of everyone behind it).
exports.refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts — please try again in 15 minutes' },
});

// RA-10: the three public routes that are not sign-in each get a budget of their own, so receipt polling, installation
// nonces and an undo page never spend the sign-in budget (authLimiter, 10 an IP and 15 minutes) of everyone behind
// the same address. Each is its own limiter instance, and so its own counter.
const publicBudget = (max) => rateLimit({
  windowMs: 15 * 60 * 1000,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — please try again in 15 minutes' },
});
exports.nonceLimiter = publicBudget(60);     // H-34: one nonce per installation proof
exports.statusLimiter = publicBudget(120);   // H-48: the deletion receipt's poll
exports.undoLimiter = publicBudget(20);      // H-41: the undo page, a 32-byte single-use token

// Watch HR ingest: a low-frequency stream — one ping per ~5 minutes (0.2/min)
// to preserve watch battery. Keyed on a hash of the device token (NOT IP —
// testers share carrier NAT). 5/min is far above the expected rate but still
// caps a looping/misbehaving watch app.
exports.watchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      return crypto.createHash('sha256').update(header.slice(7)).digest('hex');
    }
    // ipKeyGenerator normalizes IPv6 to a /64 subnet so a client can't rotate
    // addresses within its subnet to bypass the limit (express-rate-limit v8).
    return ipKeyGenerator(req.ip);
  },
  message: { error: 'Too many heart-rate posts — slow down' },
});

// Client-reported discovery playback failures. Per-user keyed (testers share carrier NAT, so
// IP keying would collapse them into one bucket). The report is client-trusted and the write is
// GLOBAL (nulls a shared cached uri → forces a re-resolution for everyone), so the cap is kept
// tight: genuine playback failures are rare, and 10/min still caps a looping/griefing client's
// re-resolution amplification. Accepted trade-off (locked design A1/B1): trust the authed report,
// bound abuse to transient re-search load — never data loss (metadata survives; the uri self-heals).
exports.playbackFailedLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  message: { error: 'Too many playback-failure reports — slow down' },
});

// Consent grant/withdraw writes (audit H-9) — sensitive, auth-adjacent, and genuinely rare
// (a user consents/withdraws a handful of times, ever). Per-USER keyed like playbackFailedLimiter
// (testers share carrier NAT, so IP keying would collapse them into one bucket); the cap is well
// above any legitimate rate while still bounding a looping/abusive client.
exports.consentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  message: { error: 'Too many consent updates — please try again later' },
});

// H-12 (BE-722): one look at a moment's titles is one Spotify request per track on the app's shared Development
// Mode budget, so a user's looks are bounded: per user, not per address (testers share carrier NAT).
exports.momentTracksLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  // MB-607: http.md § Conventions: a 429 of a new route carries retryAfterSec (whole seconds to the window's end), as the
  // track budget's 429 does.
  handler: (req, res) => {
    const resetAt = req.rateLimit?.resetTime instanceof Date ? req.rateLimit.resetTime.getTime() : Date.now() + 60 * 1000;
    res.status(429).json({ code: 'RATE_LIMITED', retryAfterSec: Math.min(60, Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))) });
  },
});

// H-13 (BE-843): a sentence report is a person's own act; ten an hour per account is more than any honest use.
exports.sentenceReportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?._id ? String(req.user._id) : ipKeyGenerator(req.ip)),
  handler: (req, res) => {
    const resetAt = req.rateLimit?.resetTime instanceof Date ? req.rateLimit.resetTime.getTime() : Date.now() + 60 * 60 * 1000;
    res.status(429).json({ code: 'RATE_LIMITED', retryAfterSec: Math.min(3600, Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))) });
  },
});

exports._isWatchIngest = isWatchIngest;
