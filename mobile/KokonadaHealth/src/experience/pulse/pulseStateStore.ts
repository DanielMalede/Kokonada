import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ApiResult } from '../../net/apiClient';
import type { BodyError } from '../../app/ports/body';
import { classifyPulseResponse, fetchPulseState, type PulseConsentCode, type PulseReadResult, type PulseState } from './pulseApi';

// Ephemeral holder for the owner's physiological snapshot (state-vector vitals). NEVER
// persisted — these decrypted vitals live only in memory, consistent with the warm
// lane. Fetch is SINGLE-FLIGHT and stale-while-revalidate: a failed/duplicate refresh
// keeps the last good data on screen rather than blanking the gauges.
//
// C-P7-2 (B2 P7 charter §2):
//   · the answer is parsed (pulseApi.parsePulseState); a malformed body is an error, never data (QA-147);
//   · only the exact consent codes clear the data, at once; any other 403 is `server` (RA-73);
//   · a read is bounded by PULSE_READ_TIMEOUT_MS, the flag is released in `finally`, and a late answer
//     is dropped: each read carries the epoch and its own sequence number (RA-74);
//   · reset() clears the store and bumps the epoch (RA-51); C-B2-T wires it into the teardown;
//   · `fetchedAt` is a monotonic time, so an age never moves with the wall clock (RA-82).

/**
 * The bound on one pulse read. DEC-087's T_timeout is OPEN, so this is the client's existing per-request
 * deadline (apiClient REQUEST_TIMEOUT_MS) until DEC-087 rules a value; the store takes it injected.
 */
export const PULSE_READ_TIMEOUT_MS = 15_000;

export interface PulseStoreState {
  data: PulseState | null;
  loading: boolean;
  /** Monotonic ms of the last good read (RA-82); null when there is no data. */
  fetchedAt: number | null;
  /** The last read's failure; the last good data stays beside it. */
  error: { kind: BodyError } | null;
  /** The server's consent code when it refused the read; the data is cleared. */
  consent: PulseConsentCode | null;
  /** Bumped by reset() and clearForConsent(); a read started under an older epoch never lands. */
  epoch: number;
  refresh(): Promise<void>;
  /** (RA-73, item 115) No grant: clears the last good data at once and drops any read in flight. */
  clearForConsent(code: PulseConsentCode): void;
  /** (RA-51) The teardown: everything cleared, the epoch bumped. */
  reset(): void;
}

export type PulseStateStore = StoreApi<PulseStoreState>;

type Fetcher = () => Promise<ApiResult<unknown>>;

export interface PulseStoreOptions {
  timeoutMs?: number;
  /** A monotonic clock in ms. */
  now?: () => number;
}

const monotonicNow = (): number => performance.now();

export function createPulseStateStore(fetcher: Fetcher = fetchPulseState, opts: PulseStoreOptions = {}): PulseStateStore {
  const timeoutMs = opts.timeoutMs ?? PULSE_READ_TIMEOUT_MS;
  const now = opts.now ?? monotonicNow;
  let seq = 0; // the read that owns `loading`

  return createStore<PulseStoreState>((set, get) => ({
    data: null,
    loading: false,
    fetchedAt: null,
    error: null,
    consent: null,
    epoch: 0,
    async refresh() {
      if (get().loading) return; // single-flight — a foreground burst fires one fetch
      const mine = ++seq;
      const epoch = get().epoch;
      const current = () => mine === seq && epoch === get().epoch;
      set({ loading: true });
      let timer: ReturnType<typeof setTimeout> | undefined;
      const bound = new Promise<'timeout'>((resolve) => { timer = setTimeout(() => resolve('timeout'), timeoutMs); });
      let outcome: PulseReadResult | 'timeout';
      try {
        outcome = await Promise.race([
          // AR338-6: the executor runs the fetcher now and turns a synchronous throw into a rejection.
          new Promise<ApiResult<unknown>>((resolve) => { resolve(fetcher()); })
            .then(classifyPulseResponse, (): PulseReadResult => ({ kind: 'error', error: 'server' })),
          bound,
        ]);
      } finally {
        clearTimeout(timer);
        if (current()) set({ loading: false });
      }
      if (!current()) return; // reset, consent cleared, or a later read: this answer is dropped
      if (outcome === 'timeout') set({ error: { kind: 'timeout' } });
      else if (outcome.kind === 'ok') set({ data: outcome.data, fetchedAt: now(), error: null, consent: null });
      else if (outcome.kind === 'consent') get().clearForConsent(outcome.code);
      else set({ error: { kind: outcome.error } }); // keep last good data (stale-while-revalidate)
    },
    clearForConsent(code) {
      seq += 1;
      set({ data: null, fetchedAt: null, error: null, consent: code, loading: false, epoch: get().epoch + 1 });
    },
    reset() {
      seq += 1;
      set({ data: null, fetchedAt: null, error: null, consent: null, loading: false, epoch: get().epoch + 1 });
    },
  }));
}

export const pulseStateStore = createPulseStateStore();
