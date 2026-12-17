'use strict';

// H-04…H-08 · /api/moments (mounted through routes/mounts.d/set.js). H-08 also takes the outbox's erase token; the
// "only while its device is the active one" rule (OPEN-06) is track 6's device check, added with it.

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const moments = require('../../controllers/momentsController');

const router = express.Router();
router.post('/', requireToken('access'), moments.createNote);
router.get('/', requireToken('access'), moments.list);
router.get('/:momentId', requireToken('access'), moments.getOne);
router.put('/:momentId/answers', requireToken('access'), moments.putAnswers);
router.delete('/:momentId', requireToken('access', 'erase'), moments.remove);

module.exports = router;
