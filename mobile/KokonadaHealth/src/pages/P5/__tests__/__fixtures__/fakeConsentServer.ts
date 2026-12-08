// P5's test fixture: a consent server in memory with real semantics, and the real consent adapter over it, so P5's
// tests drive the code the app runs. (The lab cannot reach the adapters, F-4; its port-level fake is
// src/design/lab/pages/P5/fakeConsentPort.ts.)
//
//   · The server keeps consent records, the current version and per-request ids. GET answers from the records; a grant
//     POST records one row per request id (a repeat answers the recorded status, C-P5-6); a version mismatch is 409.
//   · The compensating call answers by C-P5-6's four branches in order: compensated (the latest record is that grant),
//     notRecorded (no record carries the id), alreadyWithdrawn (the latest is a withdrawal), superseded (a newer grant
//     from another request stands, nothing written). It also tombstones the id, so a late grant with it records nothing
//     (RA-145).
//   · Faults are switches on the server: `down` (every call fails at once), `hang` (no call answers, the bound settles
//     it), `dropGrantAnswer` (the grant is recorded but its answer is lost: the ambiguous submit).

import { createConsentAdapter, type ConsentAdapter, type ConsentApi, type OwedStore, type ServerConsentStatus } from '../../../../app/adapters/consentAdapter';

export interface FakeRecord {
  readonly kind: 'grant' | 'withdraw';
  readonly requestId?: string;
  readonly version: number;
}

export interface FakeConsentServer {
  readonly api: ConsentApi;
  readonly state: {
    version: number;
    records: FakeRecord[];
    tombstones: Set<string>;
    down: boolean;
    hang: boolean;
    dropGrantAnswer: boolean;
    readonly calls: { get: number; grant: number; compensate: number };
  };
}

export function createFakeConsentServer(o: { readonly version?: number; readonly records?: readonly FakeRecord[] } = {}): FakeConsentServer {
  const state: FakeConsentServer['state'] = {
    version: o.version ?? 1,
    records: [...(o.records ?? [])],
    tombstones: new Set(),
    down: false,
    hang: false,
    dropGrantAnswer: false,
    calls: { get: 0, grant: 0, compensate: 0 },
  };
  const latest = () => state.records[state.records.length - 1];
  const status = (): ServerConsentStatus => {
    const l = latest();
    const granted = l?.kind === 'grant';
    return { granted, currentVersion: state.version, staleVersion: granted && l!.version < state.version };
  };
  const never = <T>() => new Promise<T>(() => {});
  const api: ConsentApi = {
    async fetchStatus() {
      if (state.hang) return never();
      if (state.down) return { ok: false, error: 'network' };
      state.calls.get++;
      return { ok: true, data: status() };
    },
    async grant(body) {
      if (state.hang) return never();
      if (state.down) return { ok: false, error: 'network' };
      state.calls.grant++;
      if (body.clientVersion !== state.version) return { ok: false, status: 409, error: 'stale_client' };
      if (!state.tombstones.has(body.requestId) && !state.records.some((r) => r.requestId === body.requestId)) {
        state.records.push({ kind: 'grant', requestId: body.requestId, version: state.version });
      }
      if (state.dropGrantAnswer) return { ok: false, error: 'network' };
      return { ok: true, data: status() };
    },
    async compensate(requestId) {
      if (state.hang) return never();
      if (state.down) return { ok: false, error: 'network' };
      state.calls.compensate++;
      state.tombstones.add(requestId);
      const l = latest();
      if (l?.kind === 'grant' && l.requestId === requestId) {
        state.records.push({ kind: 'withdraw', version: state.version });
        return { ok: true, answer: 'compensated' };
      }
      if (!state.records.some((r) => r.requestId === requestId)) return { ok: true, answer: 'notRecorded' };
      if (l?.kind === 'withdraw') return { ok: true, answer: 'alreadyWithdrawn' };
      return { ok: true, answer: 'superseded' };
    },
  };
  return { api, state };
}

/** An in-memory owed-withdrawal store, by uid. */
export function createMemoryOwedStore(): OwedStore & { readonly map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, get: (uid) => map.get(uid) ?? null, set: (uid, id) => void map.set(uid, id), remove: (uid) => void map.delete(uid) };
}

export const FAKE_CATEGORIES = ['heart_rate', 'hrv', 'sleep', 'resting_heart_rate', 'historical_access_182d'] as const;

/** The real adapter over the fake server. */
export function createFakeConsentAdapter(o: {
  readonly server: FakeConsentServer;
  readonly captureApproved: boolean;
  readonly present?: () => void;
  readonly dismiss?: () => void;
  readonly owed?: OwedStore;
  readonly uid?: string;
  readonly timeoutMs?: number;
}): ConsentAdapter {
  let n = 0;
  return createConsentAdapter({
    api: o.server.api,
    clientVersion: 1,
    categories: FAKE_CATEGORIES,
    captureApproved: o.captureApproved,
    present: o.present ?? (() => {}),
    dismiss: o.dismiss ?? (() => {}),
    session: { epoch: () => 1, uid: () => o.uid ?? 'lab-user' },
    owed: o.owed,
    timeoutMs: o.timeoutMs,
    newRequestId: () => `lab-request-${++n}`,
  });
}
