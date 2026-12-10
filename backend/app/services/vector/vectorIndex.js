'use strict';

const mongoAdapter = require('./mongoAtlasVectorAdapter');
const embeddingSpace = require('./embeddingSpace');

// The VectorIndex port. Default adapter is Mongo/Atlas; tests and local dev
// inject the in-memory fake via use(). Swapping to Qdrant later = one adapter.
let _adapter = null;

function use(adapter) { _adapter = adapter; }
const _a = () => _adapter ?? mongoAdapter;

// `opts` (W4-014: `{version}`) is forwarded verbatim — the port stays a pass-through and never
// decides which embedding space is live; `embeddingSpace` does, at the call site.
const upsertMany = (docs)                => _a().upsertMany(docs);
const getMany    = (recordingKeys, opts) => _a().getMany(recordingKeys, opts);
const queryNear  = (vector, opts)        => _a().queryNear(vector, opts);

// BE-381 boot warm-up: ONE read-only query with a fixed, non-user unit vector of the LIVE space's
// dimension, so the first user request is not the cold $vectorSearch (prod 2026-12-09: a cold one
// missed its 2.5 s budget and the user got no playlist). It probes with the SAME k discovery serves
// with by default (DISCOVERY_K x DISCOVERY_OVERFETCH, read the same way), so numCandidates, and the
// index regions touched, match a real query rather than a 10-candidate one. Never throws, writes
// nothing and adds no log line of its own; but a failed probe goes through queryNear, which warns
// ONCE per process that vector search is off, so a warm-up failure uses up that one-shot warning.
const envNum = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
async function warmUp() {
  try {
    const version = embeddingSpace.readVersion();
    const probe = new Array(embeddingSpace.spaceFor(version).dim).fill(0);
    probe[0] = 1;
    const k = Math.max(1, envNum(process.env.DISCOVERY_K, 30) * envNum(process.env.DISCOVERY_OVERFETCH, 6));
    await queryNear(probe, { k, version });
  } catch { /* an enhancement's warm-up must never reach the caller */ }
}

module.exports = { use, upsertMany, getMany, queryNear, warmUp };
