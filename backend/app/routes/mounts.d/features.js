'use strict';

// H-22 GET /api/features (access token) → { hrOffers } — the server flag HR_OFFERS_ENABLED (P-30), read per request
// so a redeploy with the variable changed takes effect without a code change. The app hides every offer string
// and never starts the offer path when false. Required by mounts.d/offers.js (track 4); not loaded by app/index.js
// directly.

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const features = require('../../config/features');

const router = express.Router();
router.get('/', requireToken('access'), (req, res) => {
  res.status(200).json({ hrOffers: features.hrOffersEnabled() });
});

module.exports = [{ path: '/features', router }];
