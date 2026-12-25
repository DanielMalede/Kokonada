const router = require('express').Router();
const auth = require('../middleware/auth');
const requireToken = require('../middleware/requireToken');
const { consentLimiter, withdrawLimiter } = require('../middleware/rateLimiter');
const { verifyTyped } = require('../services/auth/typedTokens');
const { HEALTH_CONSENT_PURPOSE } = require('../services/privacy/consentState');
const { grantConsent, getStatus, withdraw } = require('../controllers/consentController');

// GDPR Art.9 consent (audit H-9). Every route requires a logged-in user.
//
// The withdrawal also accepts an `erase` token (H-25, DEC-214): the phone's outbox sends a withdrawal later,
// possibly after a remote sign-out, so it is minted without the session epoch. An erase token opens this route
// only; every other route here stays behind the session middleware, which refuses it (its key is not the
// access key). A request without an erase token takes the session middleware exactly as before.
const requireErase = requireToken('erase');
function bearerIsErase(req) {
  const header = req.headers?.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  try {
    return verifyTyped(header.slice(7), ['erase']).typ === 'erase';
  } catch {
    return false;
  }
}
const sessionOrErase = (req, res, next) => (bearerIsErase(req) ? requireErase(req, res, next) : auth(req, res, next));
// SEC-380-8: the erase token exists for the health-consent outbox, so it withdraws that purpose and nothing else.
// SEC-BP-12: and only a grant it names. The unbound legacy body withdraws the LATEST grant, so a withdrawal queued on an
// old phone would take down a newer grant given since and erase its data; it stays open to the session alone.
function eraseHealthOnly(req, res, next) {
  if (req.auth?.typ !== 'erase') return next();
  if (req.body?.purpose !== HEALTH_CONSENT_PURPOSE) return res.status(403).json({ code: 'WRONG_TOKEN_TYPE' });
  if (typeof req.body?.grantId !== 'string' || !req.body.grantId) return res.status(400).json({ code: 'GRANT_ID_REQUIRED' });
  return next();
}

// Grant / withdraw are writes → rate-limited, each on its own count (consentLimiter, withdrawLimiter). Status is a cheap read governed
// by the global apiLimiter.
router.post('/',         auth, consentLimiter, grantConsent);
router.get('/status',    auth, getStatus);
router.post('/withdraw', sessionOrErase, eraseHealthOnly, withdrawLimiter, withdraw);

module.exports = router;
