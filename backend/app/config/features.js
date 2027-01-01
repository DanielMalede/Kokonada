'use strict';

// Server feature flags (seam SM-5; docs/contracts/parameters.md P-30, P-31; BE-583). All default OFF: a flag is on only
// when its env var is exactly "true". Read at call time so a redeploy with a changed variable takes effect
// without a code change, and a test can flip one.

const FLAG_NAMES = Object.freeze(['HR_OFFERS_ENABLED', 'EMAIL_ACCOUNTS_ENABLED', 'HR_LEARNING_ENABLED']);

const isOn = (name) => process.env[name] === 'true';

// P-30: HR offers exist only when on (DEC-210). H-22 reports it; S-03 mints an offer token only when on.
const hrOffersEnabled = () => isOn('HR_OFFERS_ENABLED');

// P-31: email signup and login only when on; off until a mail provider exists (OPEN-17).
const emailAccountsEnabled = () => isOn('EMAIL_ACCOUNTS_ENABLED');

// BE-583 (owner 2026-12-22): the kill switch of heart-rate learning in a set. Off: no window is held, no follow is
// recorded, no `hr` learning row is written and no hrBias moves a set's start.
const hrLearningEnabled = () => isOn('HR_LEARNING_ENABLED');

module.exports = Object.freeze({ FLAG_NAMES, hrOffersEnabled, emailAccountsEnabled, hrLearningEnabled });
