'use strict';

// BE-661 — the refresh port the handler hands to the generation core (orchestrator.generateV2's
// `refreshDiscovery`). The core calls it at most once per generation, when selection came back empty
// or under MIN_FILL with no familiar track in it, with the ledger's serve window.
//
// It asks the SAME discovery port the first fetch used, as `fetchTracks(params, query, { excludeCanonicalKeys })`:
//   * `params` and `query` are the engine's own (the query is the health-free DiscoveryQuery the first
//     fetch sent, never rebuilt here, so nothing new reaches a provider and the LLM is not asked again);
//   * the third argument stays in process: a port uses it to leave served tracks out while it collects.
// It never lifts the serve window: whatever comes back is selected under the window like any candidate.
//
// Inside the AI step's budget: it makes no request when less than MIN_REFRESH_BUDGET_MS is left, and
// cuts a stalled one at what is left, so the extra fetch can never push a generation to the wall clock.
// `onStall` (RA-22) is told when, and only when, that cut fires: the caller decides whether the stall was
// Spotify's (its request had started) and so whether to pause Spotify discovery, as it does for the first fetch.

const MIN_REFRESH_BUDGET_MS = 2000;

function makeRefreshDiscovery({ fetchTracks, params, query, deadlineAt, now = Date.now, onStall = null }) {
  return async ({ excludeCanonicalKeys } = {}) => {
    // No query, no request: the same fail-closed rule the discovery ports themselves keep.
    if (typeof fetchTracks !== 'function' || !query) return [];
    const remaining = deadlineAt - now();
    if (!(remaining >= MIN_REFRESH_BUDGET_MS)) return [];

    let timer;
    const budget = new Promise((_, reject) => {
      timer = setTimeout(() => {
        try { onStall?.(); } catch { /* a stall hook never changes the outcome */ }
        reject(Object.assign(new Error(`discovery refresh exceeded ${remaining}ms budget`), { code: 'gen_budget' }));
      }, remaining);
      timer.unref?.();
    });
    try {
      const fresh = await Promise.race([fetchTracks(params, query, { excludeCanonicalKeys }), budget]);
      return Array.isArray(fresh) ? fresh : [];
    } finally {
      clearTimeout(timer);
    }
  };
}

module.exports = { makeRefreshDiscovery, MIN_REFRESH_BUDGET_MS };
