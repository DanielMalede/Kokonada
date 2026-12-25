'use strict';

// Consent API (audit H-9, GDPR Art.9). Authenticated-only — mounted behind the shared auth
// middleware in routes/consent.js. Delegates all state to services/privacy/consent (the single
// source of truth for the append-only ConsentRecord); this layer is just the HTTP contract.

const {
  recordConsent, withdrawConsent, getConsentStatus, HEALTH_CONSENT_PURPOSE,
} = require('../services/privacy/consent');
const {
  getConsentStatusWithGrant, CURRENT_CONSENT_VERSION, CONSENT_DATA_CATEGORIES,
} = require('../services/privacy/consentState');

// SEC-BP-2: a grant over the wire is recorded only from a client built against this version (clientVersion equal to
// CURRENT_CONSENT_VERSION, never absent) that names exactly this version's categories, in any order, each once. The
// live phone sends both (mobile consentApi.ts grantConsent). Anything else would record a person as a current grantor
// of terms they were not shown, so it gets the answer an outdated app already handles (409 stale_client) and no row.
function isThisVersionsGrant({ clientVersion, dataCategories }) {
  if (clientVersion !== CURRENT_CONSENT_VERSION) return false;
  if (!Array.isArray(dataCategories) || dataCategories.length !== CONSENT_DATA_CATEGORIES.length) return false;
  const sent = new Set(dataCategories);
  return sent.size === CONSENT_DATA_CATEGORIES.length && CONSENT_DATA_CATEGORIES.every((c) => sent.has(c));
}
const { userLogId, closedErrorType } = require('../services/privacy/logId');

// H3b (DT-S6 W-A) — a withdrawal must also reach the user's OPEN sockets. Each one holds the last
// heart rate, the play window's samples and the baseline blob in memory, and without this they were
// written into the next generation's PlaylistSession and fed to the rewards after the user withdrew.
// The sockets stay connected (a server-initiated disconnect is never retried by the client); only
// their held Art.9 state is withheld. Lazy requires, like authController: the socket module drags
// the whole handler chain in. Per process only — a second instance would need a shared adapter
// (ARCH-004). Best-effort: the withdrawal row already stands, and every later biometric the socket
// receives is refused by the gate anyway, so a failed purge is logged, never a failed response. The line names
// the user by the keyed pseudonym (services/privacy/logId, owner ruling 2026-12-22), never the id, and the error by
// its class name, never its message (RA-28).
async function withholdLiveSockets(userId) {
  try {
    const io = require('../sockets/index').getIo();
    if (!io) return;
    const { withholdSocketBiometrics } = require('../sockets/biometricHandler');
    const sockets = await io.in(`user:${userId}`).fetchSockets();
    for (const s of sockets) withholdSocketBiometrics(s.id);
  } catch (err) {
    console.warn(`[consent-withdrawal] live-socket purge failed user=${userLogId(userId)}: ${closedErrorType(err)}`);
  }
}

// POST /api/consent  — body { purpose, dataCategories, clientVersion, appVersion, locale }
// clientVersion (resilience-audit finding) is the contract version the CALLER's consent copy/
// categories were built against. Required (SEC-BP-2), with exactly this version's dataCategories: an absent or other
// version, or other categories, is rejected (409 stale_client) before anything is recorded.
// appVersion and locale (MB-062, REG-034): the build the grant was given in, which names the rendered
// consent screen, and the device's language setting (not the screen's language: the
// consent text has no translation yet). Optional for back-compat.
exports.grantConsent = async (req, res, next) => {
  try {
    const { purpose, dataCategories, clientVersion, appVersion, locale } = req.body || {};
    if (!purpose) return res.status(400).json({ error: 'purpose is required' });
    if (!isThisVersionsGrant({ clientVersion, dataCategories })) {
      return res.status(409).json({ error: 'stale_client', currentVersion: CURRENT_CONSENT_VERSION });
    }
    const result = await recordConsent(req.user._id, { purpose, dataCategories, clientVersion, appVersion, locale });
    if (!result.ok) return res.status(409).json({ error: result.reason, currentVersion: result.currentVersion });
    // Echo the fresh, canonical status so the client confirms the new state in one round trip, with the new
    // grant's id (H-23): the id a later withdrawal names (DEC-214).
    res.status(201).json({ ...(await getConsentStatus(req.user._id, purpose)), grantId: String(result.record._id) });
  } catch (err) { next(err); }
};

// GET /api/consent/status?purpose=...
exports.getStatus = async (req, res, next) => {
  try {
    const purpose = req.query?.purpose;
    if (!purpose) return res.status(400).json({ error: 'purpose is required' });
    // H-24: the status plus the current grant's id, or null.
    res.json(await getConsentStatusWithGrant(req.user._id, purpose));
  } catch (err) { next(err); }
};

// POST /api/consent/withdraw  — body { purpose }
// The service also erases the wearable footprint on withdrawal (data-minimization).
// H-25 (DEC-214): body { purpose, grantId, clientAt, deviceId } + Idempotency-Key, with an access or an erase
// token. A body that names its grant withdraws that grant only; the answer adds { status, grantId (the
// withdrawn one), newerGrantKept, erasure: 'done' | 'pending' }. A legacy body without grantId withdraws the
// latest grant and answers exactly as before.
exports.withdraw = async (req, res, next) => {
  try {
    const { purpose, grantId, clientAt, deviceId } = req.body || {};
    if (!purpose) return res.status(400).json({ error: 'purpose is required' });
    if (grantId === undefined) {
      // The unbound (pre-H-25) withdrawal: it answers with the consent status, whatever the erasure reported.
      await withdrawConsent(req.user._id, purpose);
      if (purpose === HEALTH_CONSENT_PURPOSE) await withholdLiveSockets(req.user._id);
      return res.json(await getConsentStatus(req.user._id, purpose));
    }
    // H-25: bound to the grant it withdraws (DEC-214), idempotent, and it says whether erasure finished.
    const result = await withdrawConsent(req.user._id, purpose, { grantId, clientAt, deviceId, idemKey: req.get('Idempotency-Key') });
    if (result?.notFound) return res.status(404).json({ code: 'GRANT_NOT_FOUND' });
    if (purpose === HEALTH_CONSENT_PURPOSE) await withholdLiveSockets(req.user._id);
    const status = await getConsentStatus(req.user._id, purpose);
    return res.json({
      ...status,
      status: 'withdrawn',
      grantId: result.grantId,
      newerGrantKept: result.newerGrantKept,
      erasure: result.erasureFailures.length ? 'pending' : 'done',
    });
  } catch (err) { next(err); }
};
