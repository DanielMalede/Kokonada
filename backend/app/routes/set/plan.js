'use strict';

// H-01, H-02 · /api/plan (mounted through routes/mounts.d/set.js).

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const sets = require('../../controllers/setsController');

const router = express.Router();
router.get('/next', requireToken('access'), sets.getPlan);
router.put('/next', requireToken('access'), sets.putPlan);

module.exports = router;
