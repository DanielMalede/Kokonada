// The age port (B1 P1 charter §2 "Age contract" and "Age-consent wiring", §4 AGE_PASSED / AGE_BLOCKED /
// PRE_SIGNIN_EXIT). Pure over the age gate and the machine's dispatch: a pass or a block makes 0 key-value
// writes, 0 Keychain writes, 0 requests and 0 log lines (invariant 10, QA-173). The attestation stays in
// the machine's memory until SIGNED_IN. While AGE_ATTESTATION_RECORDING is off (until M4, item 69) it is
// {over16, on} alone; on, it also carries the consent triple for the language the page rendered.

import type { AgePort, ExitCause } from '../ports/shell.ts';
import type { CatalogLanguage } from '../ports/common.ts';
import { ageGate as realGate, type AgeGate } from '../../auth/ageGate.ts';
import type { AgeConsent, BootEvent } from '../../pages/P1/boot/bootMachine.ts';

/** Off until M4, flipped in the same PR as the approved copy (DEC-194 item 69). */
export const AGE_ATTESTATION_RECORDING = false;

export interface AgeAdapterDeps {
  readonly dispatch: (event: BootEvent) => void;
  readonly gate?: AgeGate;
  readonly now?: () => Date;
  readonly recording?: boolean;
  /** src/legal/terms.ts's version and hash for the rendered language (P11 §1); none until M4. */
  readonly consent?: (language: CatalogLanguage) => AgeConsent | null;
}

const pad = (n: number) => String(n).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function createAgeAdapter({ dispatch, gate = realGate, now = () => new Date(), recording = AGE_ATTESTATION_RECORDING, consent }: AgeAdapterDeps): AgePort {
  return {
    yearBounds() {
      return gate.yearBounds(gate.trustedToday(now()));
    },
    submit(answer) {
      if (answer.consented !== true) return; // 0 effects without the box
      const today = gate.trustedToday(now());
      const birth = { month: answer.month, year: answer.year };
      if (gate.checkBirth(birth, today) !== 'ok') return;
      if (!gate.passes(birth, today)) {
        dispatch({ type: 'AGE_BLOCKED' });
        return;
      }
      const triple = recording ? consent?.(answer.language) ?? null : null;
      dispatch({ type: 'AGE_PASSED', attestation: { over16: true, on: day(now()), ...(triple ? { consent: triple } : {}) } });
    },
    exit(cause: ExitCause) {
      dispatch({ type: 'PRE_SIGNIN_EXIT', cause });
    },
  };
}
