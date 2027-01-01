'use strict';

// Track 6's named constants (docs/contracts/parameters.md P-21…P-28). Tests read these, never a literal.

const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

module.exports = Object.freeze({
  // P-21: an erase token lives 30 days and survives a remote sign-out.
  ERASE_TOKEN_TTL_DAYS: 30,
  // P-22: an offer token lives the set's length plus 30 minutes (placeholder).
  OFFER_TOKEN_EXTRA_MIN: 30,
  offerTokenTtlSec: (setLenMin) => (Number(setLenMin) + 30) * MIN,
  // P-23: a step-up approval covers one action for 5 minutes.
  STEPUP_TTL_S: 300,
  // P-24: a reset token is single use and lives 10 minutes.
  RESET_TOKEN_TTL_S: 600,
  // P-25: codes.
  CODE_DIGITS: 6,
  CODE_TTL_S: 10 * MIN,
  CODE_TRIES: 5,
  CODE_SENDS_PER_HOUR: 5,
  CODE_WRONG_PER_HOUR: 10,
  CODE_WRONG_PER_DAY: 10, // SEC-382-7: signup, reset and email_change also cap wrong guesses per rolling day
  CODE_RESEND_COOLDOWN_S: 30,
  STEPUP_SENDS_PER_HOUR: 5,
  STEPUP_SENDS_PER_DAY: 10,
  STEPUP_WRONG_PER_DAY: 10,
  // P-26: the email-change undo link lives 7 days, single use.
  EMAIL_UNDO_DAYS: 7,
  // P-27: a phone is known after 24 full hours as the active phone.
  NEW_PHONE_KNOWN_AFTER_H: 24,
  // P-28: the socket re-checks the account epoch every 60 s (the fallback to the kokonada:auth channel).
  EPOCH_SWEEP_S: 60,
  // H-34: an installation nonce is single use and lives 2 minutes.
  NONCE_TTL_S: 2 * MIN,
  // D-11: a revoked device row is purged 30 days after revocation.
  DEVICE_PURGE_DAYS: 30,
  // D-14: a deletion receipt answers for 30 days.
  DELETION_RECEIPT_DAYS: 30,
  // Password rules (H-30).
  PASSWORD_MIN: 10,
  PASSWORD_MAX: 128,
  // Units, for the callers.
  MIN, HOUR, DAY,
});
