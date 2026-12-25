'use strict';

// BE-843 · H-13 POST /api/moments/:momentId/report. Body { sentenceKey, reason, lang? }, each from a closed list, and
// nothing else (no free text, no words of the person). The caller's own set moment only: another account's moment, a
// note or an unknown id reads as not found. Idempotent per (moment, sentence): 201 {} the first time, 200 {} after,
// and the first report's reason stands. Nothing on this path is logged.

const momentRepo = require('../repositories/momentRepo');
const SentenceReport = require('../models/SentenceReport');
const { HEALTH_TELLING_KEYS } = require('../services/privacy/sentenceReportErasure');
const { admitHealthProcessing } = require('../services/privacy/healthConsentGate');

const { SENTENCE_KEYS, REPORT_REASONS, REPORT_LANGS } = SentenceReport;
const ALLOWED = new Set(['sentenceKey', 'reason', 'lang']);
const bad = (res) => res.status(400).json({ code: 'BAD_REQUEST' });

function bodyOf(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  if (Object.keys(b).some((k) => !ALLOWED.has(k))) return null;
  if (!SENTENCE_KEYS.includes(b.sentenceKey) || !REPORT_REASONS.includes(b.reason)) return null;
  if (b.lang !== undefined && !REPORT_LANGS.includes(b.lang)) return null;
  return { sentenceKey: b.sentenceKey, reason: b.reason, lang: b.lang ?? null };
}

async function report(req, res, next) {
  try {
    const body = bodyOf(req.body);
    if (!body) return bad(res);
    const userId = String(req.user._id);
    const m = await momentRepo.findOwned(userId, req.params.momentId);
    if (!m || m.kind !== 'set') return res.status(404).json({ code: 'NOT_FOUND' });
    // BE-903: a report whose key tells of the heart rate or the strap is a heart-rate trace (BE-876). Without a current grant it is
    // not kept: the same answer as a repeat, so the door says nothing of the person's consent.
    const tellsOfBody = HEALTH_TELLING_KEYS.includes(body.sentenceKey);
    if (tellsOfBody && !(await admitHealthProcessing(userId))) return res.status(200).json({});
    let made;
    try {
      made = await SentenceReport.create({ userId, momentId: m._id, ...body });
    } catch (err) {
      if (err && err.code === 11000) return res.status(200).json({});
      throw err;
    }
    // BE-886: the moment may have been deleted (H-08) between the read and the write; then this report goes with it.
    if (!(await momentRepo.findOwned(userId, String(m._id)))) {
      await SentenceReport.deleteOne({ _id: made._id, userId });
      return res.status(404).json({ code: 'NOT_FOUND' });
    }
    // BE-903: a withdrawal may have run between the read of the consent and the write (it found no row to erase). Read it again
    // after the write, as above for the moment, and take the row back; the answer stays the usual one.
    if (tellsOfBody && !(await admitHealthProcessing(userId))) await SentenceReport.deleteOne({ _id: made._id, userId });
    return res.status(201).json({});
  } catch (err) {
    return next(err);
  }
}

module.exports = { report, _bodyOf: bodyOf };
