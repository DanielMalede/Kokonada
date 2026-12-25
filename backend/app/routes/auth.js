const express = require('express');
const ctl = require('../controllers/authController');
// GDPR data export lives in a separate controller (T3.4).
const { exportAccountData } = require('../controllers/gdprExportController');
const {
  authLimiter, refreshLimiter: defaultRefreshLimiter, nonceLimiter: defaultNonceLimiter,
  statusLimiter: defaultStatusLimiter, undoLimiter: defaultUndoLimiter,
} = require('../middleware/rateLimiter');
const auth = require('../middleware/auth');
const requireToken = require('../middleware/requireToken');
const { emailAccountsEnabled } = require('../config/features');
const { requireStepUp } = require('../services/auth/stepUp');

// RA-317: the phone's signature held and its nonce could not be marked as used (Redis is there and fails). Nobody passes,
// and it is not the phone's error: it may ask again. Every other error goes on to the app's handler.
const RETRY_AFTER_S = 5;
const spendUnavailable = (err, req, res, next) => (err?.code === 'SPEND_UNAVAILABLE' && !res.headersSent
  ? res.status(503).json({ code: 'UNAVAILABLE', retryAfterSec: RETRY_AFTER_S })
  : next(err));

// P-31: the email-account routes answer 404 NOT_FOUND while the flag is off (read per request).
const emailOnly = (req, res, next) => (emailAccountsEnabled() ? next() : res.status(404).json({ code: 'NOT_FOUND' }));

// The account and security routes (docs/contracts/http.md H-30…H-53), mounted at /api/auth by app/index.js.
// The limiters are injectable so a test can drive a flow end to end; production uses the defaults.
function createAuthRouter({
  publicLimiter = authLimiter, refreshLimiter = defaultRefreshLimiter,
  nonceLimiter = defaultNonceLimiter, statusLimiter = defaultStatusLimiter, undoLimiter = defaultUndoLimiter,
} = {}) {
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

  // H-38…H-41: an email account changes its password or its address; the undo is the public page's (never gated,
  // so an undo stays possible for its 7 days whatever the flag).
  router.post('/password/change',      emailOnly, requireToken('access'), requireStepUp('password'), ctl.passwordChange);
  router.post('/email/change/request', emailOnly, requireToken('access'), requireStepUp('email'), ctl.emailChangeRequest);
  router.post('/email/change/confirm', emailOnly, requireToken('access'), ctl.emailChangeConfirm);
  router.post('/email/change/undo',    undoLimiter, ctl.emailChangeUndo);
  // H-69, H-70: an email account adds a Google sign-in to itself, or takes it off.
  router.post('/google/link',   emailOnly, requireToken('access'), requireStepUp('google_link'), ctl.googleLink);
  router.post('/google/unlink', emailOnly, requireToken('access'), requireStepUp('google_unlink'), ctl.googleUnlink);

  // Refresh-token rotation, on its own budget.
  router.post('/refresh',  refreshLimiter, ctl.refresh);

  // Protected routes
  router.post('/logout', auth, ctl.logout);
  // H-47: GDPR hard-delete of the account + all associated data (irreversible). Access (+ step-up on a phone not
  // yet known), or the outbox's erase token from the active, known phone (R-32).
  router.delete('/account', requireToken('access', 'erase'), requireToken.eraseDeviceGate({ known: true }),
    requireStepUp('delete'), ctl.deleteAccount);
  // H-48: the deletion receipt's state.
  router.get('/account/deletion-status', statusLimiter, ctl.deletionStatus);
  // H-49: GDPR data export (Art. 15/20), access (+ step-up on a phone not yet known); every export mails the owner.
  router.get('/account/export', requireToken('access'), requireStepUp('export'), ctl.exportMail, exportAccountData);
  router.get('/me', auth, ctl.me);

  // H-34: the installation nonce.
  router.post('/nonce', nonceLimiter, ctl.nonce);

  // H-43…H-45: step-up and the erase token.
  router.post('/step-up/code', requireToken('access'), ctl.stepUpCode);
  router.post('/step-up/verify', requireToken('access'), ctl.stepUpVerify);
  router.post('/erase-token', requireToken('access'), ctl.eraseToken);

  // H-42: sign out every other phone.
  router.post('/sessions/revoke-others', requireToken('access'), ctl.revokeOthers);

  router.use(spendUnavailable);
  return router;
}

module.exports = createAuthRouter();
module.exports.createAuthRouter = createAuthRouter;
