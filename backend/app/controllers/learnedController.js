'use strict';

// H-09…H-11 · "מה Kokonada למדה". Copy keys only; the server sends no sentence.

const ledger = require('../services/learning/ledger');
const { isFacetKey } = require('../services/learning/facets');
const { idempotent } = require('../services/set/idem');

const uid = (req) => String(req.user._id);

async function list(req, res, next) {
  try {
    return res.json(await ledger.learned({ userId: uid(req) }));
  } catch (err) {
    return next(err);
  }
}

async function forgetFacet(req, res, next) {
  try {
    if (!isFacetKey(req.params.facetKey)) return res.status(400).json({ code: 'BAD_REQUEST' });
    await ledger.forgetFacet({ userId: uid(req), facetKey: req.params.facetKey });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
}

const reset = idempotent('learned_reset', async (req) => {
  await ledger.reset({ userId: uid(req) });
  return { status: 204 };
});

module.exports = { list, forgetFacet, reset };
