'use strict';

// BE-661 — the refresh port the handler hands to the generation core (orchestrator.generateV2's
// `refreshDiscovery`). The core calls it at most once per generation, when selection came back empty
// or under MIN_FILL with no familiar track in it, with the ledger's serve window.
//
// It asks the SAME discovery port the first fetch used, as `fetchTracks(params, query, { excludeCanonicalKeys, signal })`:
//   * `params` and `query` are the engine's own (the query is the health-free DiscoveryQuery the first
//     fetch sent, never rebuilt here, so nothing new reaches a provider and the LLM is not asked again);
//   * the third argument stays in process: a port uses `excludeCanonicalKeys` to leave served tracks out
//     while it collects, and `signal` to stop issuing requests once the pass is cut (RA-102).
// It never lifts the serve window: whatever comes back is selected under the window like any candidate.
//
// Inside the AI step's budget: it makes no request when less than MIN_REFRESH_BUDGET_MS is left, and
// cuts a stalled one at what is left, so the extra fetch can never push a generation to the wall clock.
// The cut aborts the signal and tells `onCut` (RA-22). Whether the cut was Spotify's stall is the CALLER's
// policy, one helper shared with the first fetch (RA-101): this port only reports that it cut.
// `isStale` (RA-105): a run that was superseded gets `[]` before the fetch and after it.

const MIN_REFRESH_BUDGET_MS = 2000;
// The clock is read at each call (`() => Date.now()`), never bound once at construction: a test that installs fake timers
// after the port was built, and a process whose clock is adjusted, both see the time the call really starts at.

function makeRefreshDiscovery({ fetchTracks, params, query, deadlineAt, now = () => Date.now(), onCut = null, isStale = null }) {
  const stale = () => { try { return !!(isStale && isStale()); } catch { return false; } };
  return async ({ excludeCanonicalKeys } = {}) => {
    // No query, no request: the same fail-closed rule the discovery ports themselves keep.
    if (typeof fetchTracks !== 'function' || !query) return [];
    const remaining = deadlineAt - now();
    if (!(remaining >= MIN_REFRESH_BUDGET_MS)) return [];
    if (stale()) return [];

    const controller = new AbortController();
    let timer;
    const budget = new Promise((_, reject) => {
      timer = setTimeout(() => {
        try { onCut?.(); } catch { /* a cut hook never changes the outcome */ }
        controller.abort();
        reject(Object.assign(new Error(`discovery refresh exceeded ${remaining}ms budget`), { code: 'gen_budget' }));
      }, remaining);
      timer.unref?.();
    });
    try {
      const fresh = await Promise.race([fetchTracks(params, query, { excludeCanonicalKeys, signal: controller.signal }), budget]);
      if (stale()) return [];
      return Array.isArray(fresh) ? fresh : [];
    } finally {
      clearTimeout(timer);
    }
  };
}

module.exports = { makeRefreshDiscovery, MIN_REFRESH_BUDGET_MS };
