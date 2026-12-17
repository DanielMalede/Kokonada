const express = require('express');
const ctl = require('../controllers/authController');
// GDPR data export lives in a separate controller (T3.4).
const { exportAccountData } = require('../controllers/gdprExportController');
const { authLimiter, refreshLimiter: defaultRefreshLimiter } = require('../middleware/rateLimiter');
const auth = require('../middleware/auth');
const requireToken = require('../middleware/requireToken');
const { emailAccountsEnabled } = require('../config/features');

// P-31: the email-account routes answer 404 NOT_FOUND while the flag is off (read per request).
const emailOnly = (req, res, next) => (emailAccountsEnabled() ? next() : res.status(404).json({ code: 'NOT_FOUND' }));

// The account and security routes (docs/contracts/http.md H-30…H-53), mounted at /api/auth by app/index.js.
// The limiters are injectable so a test can drive a flow end to end; production uses the defaults.
function createAuthRouter({ publicLimiter = authLimiter, refreshLimiter = defaultRefreshLimiter } = {}) {
  const router = express.Router();

  // Mobile-first: clients send their provider token, backend verifies and issues JWT
  router.post('/google',   publicLimiter, ctl.googleAuth);
  router.post('/apple',    publicLimiter, ctl.appleAuth);

  // Email and password accounts (H-30…H-37), only while EMAIL_ACCOUNTS_ENABLED (P-31, OPEN-17).
  router.post('/signup',                  emailOnly, publicLimiter, ctl.signup);
  router.post('/verify',                  emailOnly, publicLimiter, ctl.verify);
  router.post('/code/resend',             emailOnly, publicLimiter, ctl.resendCode);
  router.post('/login',                   emailOnly, publicLimiter, ctl.login);
  router.post('/password/reset/request',  emailOnly, publicLimiter, ctl.resetRequest);
  router.post('/password/reset/verify',   emailOnly, publicLimiter, ctl.resetVerify);
  router.post('/password/reset/confirm',  emailOnly, requireToken('reset'), ctl.resetConfirm);

  // Refresh-token rotation, on its own budget.
  router.post('/refresh',  refreshLimiter, ctl.refresh);

  // Protected routes
  router.post('/logout', auth, ctl.logout);
  // GDPR hard-delete of the account + all associated data (irreversible)
  router.delete('/account', auth, ctl.deleteAccount);
  // GDPR data export (Art. 15/20): the caller downloads their own data as JSON
  router.get('/account/export', auth, exportAccountData);
  router.get('/me', auth, ctl.me);

  // H-34: the installation nonce.
  router.post('/nonce', publicLimiter, ctl.nonce);

  // H-42: sign out every other phone.
  router.post('/sessions/revoke-others', requireToken('access'), ctl.revokeOthers);

  return router;
}

module.exports = createAuthRouter();
module.exports.createAuthRouter = createAuthRouter;
