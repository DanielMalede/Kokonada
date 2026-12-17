'use strict';

// H-01, H-02 (NextPlan) and H-03 (a set's state). New-route error shape: { code }. No exception text reaches a
// response; a failure that is not a known code goes to next(err).

const nextPlanRepo = require('../repositories/nextPlanRepo');

const userIdOf = (req) => String(req.user._id);

async function getPlan(req, res, next) {
  try {
    return res.json(await nextPlanRepo.getOrCreate(userIdOf(req)));
  } catch (err) {
    return next(err);
  }
}

function parseIfMatch(h) {
  if (typeof h !== 'string' || !/^"?\d+"?$/.test(h.trim())) return null;
  return Number(h.trim().replace(/"/g, ''));
}

async function putPlan(req, res, next) {
  try {
    return res.json(await nextPlanRepo.put(userIdOf(req), parseIfMatch(req.headers['if-match']), req.body));
  } catch (err) {
    if (err instanceof nextPlanRepo.PlanError) return res.status(err.status).json({ code: err.code });
    return next(err);
  }
}

module.exports = { getPlan, putPlan };
