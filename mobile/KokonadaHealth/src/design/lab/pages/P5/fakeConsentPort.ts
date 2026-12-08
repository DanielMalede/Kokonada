// P5's lab fake (charter §8; spec §11 G11e `consent: fake`): P5's modal port over consent records kept in memory, with
// real semantics. The lab may not reach the adapters (F-4, scripts/lab/importGraph.mjs), so this is a port-level fake;
// P5's tests drive the real adapter over a fake server instead (src/pages/P5/__tests__/__fixtures__/).
//
//   · Records: a grant is one row per request id; the status reads the latest row against the current version.
//   · No grant is recorded while capture is off (CONSENT_CAPTURE_APPROVED false until M4): grant answers `conflict`.
//   · The compensating call answers C-P5-6's four confirmations in order (compensated, notRecorded, alreadyWithdrawn,
//     superseded) and tombstones the id. The owed flag is written before the send and removed only on a confirmation;
//     every read settles a standing flag first (B3X-1 rule 6).
//   · Faults: `down` (every call fails), `dropGrantAnswer` (the grant is recorded, its answer lost).

import type { ConsentIntent, ConsentOutcome } from '../../../../app/ports/consent';
import type { ConsentModalPort } from '../../../../pages/P5/ConsentPage';
import type { StatusRead } from '../../../../pages/P5/consentModel';

export interface LabConsentRecord {
  readonly kind: 'grant' | 'withdraw';
  readonly requestId?: string;
  readonly version: number;
}

export interface LabConsentState {
  version: number;
  records: LabConsentRecord[];
  tombstones: Set<string>;
  owed: string | null;
  down: boolean;
  dropGrantAnswer: boolean;
  outcomes: ConsentOutcome[];
}

export interface FakeConsentPort {
  readonly modal: ConsentModalPort;
  readonly state: LabConsentState;
  /** The adapter's pre-check: settles a standing flag, reads once; presents (true) unless the grant is current. */
  open(intent: ConsentIntent): Promise<boolean>;
}

export const LAB_CATEGORIES = ['heart_rate', 'hrv', 'sleep', 'resting_heart_rate', 'historical_access_182d'] as const;

export function createFakeConsentPort(o: { readonly captureApproved: boolean; readonly records?: readonly LabConsentRecord[]; readonly version?: number }): FakeConsentPort {
  const state: LabConsentState = {
    version: o.version ?? 1,
    records: [...(o.records ?? [])],
    tombstones: new Set(),
    owed: null,
    down: false,
    dropGrantAnswer: false,
    outcomes: [],
  };
  let presented: { requestId: string; intent: ConsentIntent; initial: StatusRead } | null = null;
  let n = 0;
  const latest = () => state.records[state.records.length - 1];

  const status = (): StatusRead => {
    const l = latest();
    const granted = l?.kind === 'grant';
    return { ok: true, granted, stale: granted && l!.version < state.version, currentVersion: state.version };
  };

  async function compensate(requestId: string) {
    state.owed = requestId; // before the send (RA-128)
    if (state.down) return 'failed' as const;
    state.tombstones.add(requestId);
    const l = latest();
    let answer: 'compensated' | 'notRecorded' | 'alreadyWithdrawn' | 'superseded';
    if (l?.kind === 'grant' && l.requestId === requestId) {
      state.records.push({ kind: 'withdraw', version: state.version });
      answer = 'compensated';
    } else if (!state.records.some((r) => r.requestId === requestId)) answer = 'notRecorded';
    else if (l?.kind === 'withdraw') answer = 'alreadyWithdrawn';
    else answer = 'superseded';
    state.owed = null;
    return answer;
  }

  async function read(): Promise<StatusRead> {
    if (state.owed !== null && (await compensate(state.owed)) === 'failed') return { ok: false };
    if (state.down) return { ok: false };
    return status();
  }

  const modal: ConsentModalPort = {
    current: () => presented,
    read,
    async grant({ requestId }) {
      if (!o.captureApproved) return 'conflict';
      if (state.down) return 'failed';
      if (!state.tombstones.has(requestId) && !state.records.some((r) => r.requestId === requestId)) {
        state.records.push({ kind: 'grant', requestId, version: state.version });
      }
      return state.dropGrantAnswer ? 'failed' : 'granted';
    },
    compensate,
    categories: () => LAB_CATEGORIES,
    captureApproved: o.captureApproved,
    clientVersion: 1,
    newRequestId: () => `lab-request-${++n}`,
    settle(requestId, outcome) {
      if (presented === null || presented.requestId !== requestId) return;
      presented = null;
      state.outcomes.push(outcome);
    },
  };

  return {
    modal,
    state,
    async open(intent) {
      const initial = await read();
      if (initial.ok && initial.granted && !initial.stale) return false;
      presented = { requestId: `lab-presentation-${++n}`, intent, initial };
      return true;
    },
  };
}
