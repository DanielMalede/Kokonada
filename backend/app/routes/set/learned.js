'use strict';

// H-09…H-11 · /api/learned (mounted through routes/mounts.d/set.js).

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const learned = require('../../controllers/learnedController');

const router = express.Router();
router.get('/', requireToken('access'), learned.list);
router.delete('/facets/:facetKey', requireToken('access'), learned.forgetFacet);
router.post('/reset', requireToken('access'), learned.reset);

module.exports = router;
