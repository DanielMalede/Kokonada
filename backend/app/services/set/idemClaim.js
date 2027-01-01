'use strict';

// Claim-first idempotency (RA-3, #379). A repeated request that arrives while the first is still running is the
// same request: it must not act again. The first to set the slot (set-if-absent) holds a short claim and acts; it
// then replaces the claim with its record, or drops the claim when it refused (a refusal is never replayed). Any
// other delivery of the same key waits, bounded, for that record and answers from it; when the claim goes without
// a record it claims again and acts itself, exactly as a retry after a refusal would.

const crypto = require('crypto');
const live = require('./liveStore');
const P = require('./params');

// `by`: who holds it (BE-926), random, so that a delivery that cannot know whether its claim was made takes back only its own.
const newClaim = () => ({ inflight: true, by: crypto.randomUUID() });
const isClaim = (v) => v != null && typeof v === 'object' && v.inflight === true && Object.keys(v).every((k) => k === 'inflight' || k === 'by');
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

class IdemWaitTimeout extends Error {
  constructor() {
    super('idempotency: the first request did not finish in time');
    this.name = 'IdemWaitTimeout';
    this.code = 'SERVER_ERROR';
  }
}

/**
 * once(key, ttlSec, compute, { keep, record }) → { first: true, out } for the delivery that acted, or
 * { first: false, stored } for one that found the first one's record. `keep(out)` says whether `out` is recorded
 * (default: always); `record(out)` is what is stored (default: `out`). A throw from `compute` drops the claim and
 * propagates. Throws IdemWaitTimeout when the first delivery holds its claim past P.IDEM_WAIT_MS.
 */
async function once(key, ttlSec, compute, { keep = () => true, record = (o) => o } = {}) {
  const deadline = Date.now() + P.IDEM_WAIT_MS;
  for (;;) {
    const claim = newClaim();
    let claimed;
    try {
      claimed = await live.setNX(key, claim, P.IDEM_CLAIM_TTL_S);
    } catch (err) {
      // The claim may have been made and only its answer lost. Not waited for: it goes out on the same connection after the claim,
      // and before anything the next delivery sends.
      live.delIf(key, claim).catch(() => {});
      throw err;
    }
    if (claimed) {
      let out;
      try {
        out = await compute();
      } catch (err) {
        await live.del(key).catch(() => {});
        throw err;
      }
      try {
        if (keep(out)) await live.set(key, record(out), ttlSec);
        else await live.del(key);
      } catch (err) {
        // RA-24: the act happened but its record could not be stored. The claim goes (best-effort), so a repeat is
        // not answered SERVER_ERROR for the claim's whole TTL, and the caller hears of the failure. Only the claim: a record
        // that was stored after all (its answer was lost) stays, and the repeat is answered from it (BE-926).
        await live.delIf(key, claim).catch(() => {});
        throw err;
      }
      return { first: true, out };
    }
    for (;;) {
      const v = await live.get(key);
      if (v != null && !isClaim(v)) return { first: false, stored: v };
      if (v == null) break; // the claim went without a record: claim again
      if (Date.now() >= deadline) throw new IdemWaitTimeout();
      await sleep(P.IDEM_POLL_MS);
    }
  }
}

module.exports = { once, isClaim, IdemWaitTimeout };
