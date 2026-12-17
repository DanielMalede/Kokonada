const router = require('express').Router();
const auth = require('../middleware/auth');
const requireToken = require('../middleware/requireToken');
const { consentLimiter } = require('../middleware/rateLimiter');
const { verifyTyped } = require('../services/auth/typedTokens');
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

// Grant / withdraw are writes → rate-limited (consentLimiter). Status is a cheap read governed
// by the global apiLimiter.
router.post('/',         auth, consentLimiter, grantConsent);
router.get('/status',    auth, getStatus);
router.post('/withdraw', sessionOrErase, consentLimiter, withdraw);

module.exports = router;
