'use strict';

// H-04…H-08 · /api/moments (mounted through routes/mounts.d/set.js). H-08 takes the access token only (SEC-379-7):
// the outbox's erase token is accepted again once track 6's "only while its device is the active one" check
// (OPEN-06) is wired with it, at integration (TASKS row BE-466).

const express = require('express');
const requireToken = require('../../middleware/requireToken');
const { momentTracksLimiter, sentenceReportLimiter } = require('../../middleware/rateLimiter');
const moments = require('../../controllers/momentsController');
const momentTracks = require('../../controllers/momentTracksController');
const sentenceReport = require('../../controllers/sentenceReportController');

const router = express.Router();
router.post('/', requireToken('access'), moments.createNote);
router.get('/', requireToken('access'), moments.list);
router.get('/:momentId', requireToken('access'), moments.getOne);
// H-12 (BE-722): what played, with titles, asked of Spotify per look and stored nowhere.
router.get('/:momentId/tracks', requireToken('access'), momentTracksLimiter, momentTracks.getTracks);
router.put('/:momentId/answers', requireToken('access'), moments.putAnswers);
// H-13 (BE-843): "report this sentence", by its key and a closed reason only.
router.post('/:momentId/report', requireToken('access'), sentenceReportLimiter, sentenceReport.report);
// H-61 (BE-828): a note the phone knows only by its clientId. Two segments, so it never meets '/:momentId'.
router.delete('/by-client/:clientId', requireToken('access'), moments.removeByClient);
router.delete('/:momentId', requireToken('access'), moments.remove);

module.exports = router;
