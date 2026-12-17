'use strict';

// H-03 · /api/sets (mounted through mounts.d/set.js).

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const sets = require('../../controllers/setsController');

const router = express.Router();
router.get('/:setId', requireToken('access'), sets.getSet);

module.exports = router;
