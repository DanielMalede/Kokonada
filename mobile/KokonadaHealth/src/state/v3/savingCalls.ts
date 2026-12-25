// While one of these is out, Android's back says "עוד רגע, שומרים…" and changes nothing (prototype L985-987: S.submitting,
// S.eBusy; a deletion and an export say so themselves, by their phase).
import type { AccountActions } from './accountSlice';

export type Saving = { now(): boolean; run<R>(f: () => Promise<R>): Promise<R> };

export function createSaving(): Saving {
  let out = 0;
  return {
    now: () => out > 0,
    async run(f) { out += 1; try { return await f(); } finally { out -= 1; } },
  };
}

const CALLS = [
  'emailSignup', 'emailVerify', 'emailResend', 'emailLogin', 'resetRequest', 'resetVerify', 'resetConfirm',
  'changePassword', 'requestEmailChange', 'confirmEmailChange', 'verifyStepUp',
] as const satisfies ReadonlyArray<keyof AccountActions>;

/** The same slice, with the calls that save something of the account counted while they are out. */
export function countSaving<S extends AccountActions>(slice: S, saving: Saving): S {
  const out = { ...slice };
  for (const name of CALLS) {
    const f = slice[name] as (...a: unknown[]) => Promise<unknown>;
    (out as Record<string, unknown>)[name] = (...a: unknown[]) => saving.run(() => f(...a));
  }
  return out;
}
