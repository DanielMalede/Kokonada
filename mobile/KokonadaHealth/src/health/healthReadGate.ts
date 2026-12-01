// C-P5-7 (B3X-3, option B) and C-P6-4: the one health-read gate, below the pages. Every start of a health
// read asks it first: the four Health Connect read starts (the history sync, the history fetch, the REST
// fallback, the lane start in liveHr.ts), healthLane.evaluate, the whr_ mint, the push start and
// lane.oneShot(). shadow.healthReadGateCoverage lists them.
//
// Two facts, both per account and both on this phone:
//   • the owed-withdrawal marker `koko.consent.<uid>.owedWithdraw` (B3X-3 rule 1). Its writer is
//     consentOwedWithdrawal.ts (the held consent branch); this module only READS it, by presence: while
//     the key exists, whatever its value parses to, no health read may start (rule 2);
//   • the Health Connect read switch `koko.prefs.<uid>.hcRead` (C-P6-4; default on). Off stops Health
//     Connect reads only; the strap and the lane's other starts do not read Health Connect.
//
// It fails closed: no account, no store bound yet, a store that throws, or a switch value this build does
// not recognise all read as "not allowed". The marker's writer and the switch's writer call
// notifyHealthReadGateChanged (setHealthConnectRead does it itself), so a running reader (the REST
// fallback) stops at once rather than at its next tick.

export const OWED_WITHDRAW_KEY_PREFIX = 'koko.consent';
export const owedWithdrawKey = (uid: string): string => `${OWED_WITHDRAW_KEY_PREFIX}.${uid}.owedWithdraw`;

export const HEALTH_PREFS_KEY_PREFIX = 'koko.prefs';
export const hcReadKey = (uid: string): string => `${HEALTH_PREFS_KEY_PREFIX}.${uid}.hcRead`;

/** `healthConnect`: a Health Connect data read (the switch applies). `other`: the lane's other starts. */
export type HealthReadKind = 'healthConnect' | 'other';

export interface HealthReadGateKV {
  getString(key: string): string | null | undefined;
  set(key: string, value: string): void;
}

let kv: HealthReadGateKV | null = null;
// What this process decided for the switch, per account, so a failed write cannot undo a switch-off.
const decided = new Map<string, boolean>();
const listeners = new Set<() => void>();

/** Bind the encrypted store the boot opened (null unbinds: everything reads as not allowed). */
export function configureHealthReadGate(o: { kv: HealthReadGateKV | null }): void {
  kv = o.kv;
  decided.clear();
  notifyHealthReadGateChanged();
}

function present(value: string | null | undefined): boolean {
  return value !== null && value !== undefined;
}

function switchOn(uid: string, store: HealthReadGateKV): boolean {
  if (decided.has(uid)) return decided.get(uid) === true;
  const v = store.getString(hcReadKey(uid));
  if (!present(v)) return true; // the default is on (C-P6-4)
  return v === '1';
}

/**
 * May a health read start for this account now? False while the owed marker exists, and for Health
 * Connect reads while the read switch is off. Never throws.
 */
export function healthReadAllowed(uid: string | null, kind: HealthReadKind = 'healthConnect'): boolean {
  const store = kv;
  if (!uid || !store) return false;
  try {
    if (present(store.getString(owedWithdrawKey(uid)))) return false;
    if (kind === 'healthConnect' && !switchOn(uid, store)) return false;
    return true;
  } catch {
    return false;
  }
}

/** The Health Connect read switch (C-P6-4). Off stops every Health Connect read for this account at once. */
export function setHealthConnectRead(uid: string, on: boolean): void {
  decided.set(uid, on);
  try { kv?.set(hcReadKey(uid), on ? '1' : '0'); } catch { /* honoured for this process anyway */ }
  notifyHealthReadGateChanged();
}

export function subscribeHealthReadGate(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Called by a writer of either fact (the marker's writer included) after it changed one. */
export function notifyHealthReadGateChanged(): void {
  for (const l of [...listeners]) {
    try { l(); } catch { /* one listener never stops the rest */ }
  }
}
