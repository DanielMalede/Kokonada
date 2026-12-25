// What the vault says about a consent withdrawal that had to wait (prototype L601-603), kept per account in the encrypted
// on-phone store, and the watch that tells the health sender the Body screen is open (MB-629). Dates and a count only.
import type { AppServices, AppStore } from './appStore';
import type { ConsentRecordState } from '../../net/wire';
import { withdrawInfoKey } from './accountKeys';

export type WithdrawInfo = { withdrawTries: number; withdrawSince: string | null; bgNote: string | null };
export type WithdrawNotes = WithdrawInfo & { withdrawNeedsLogin: boolean };
export const NO_WITHDRAW_NOTES: WithdrawNotes = { withdrawTries: 0, withdrawSince: null, withdrawNeedsLogin: false, bgNote: null };

const time = (x: unknown): string | null => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : null);

export function readWithdrawInfo(local: AppServices['local'], account: string | null): WithdrawInfo {
  let held: Partial<Record<keyof WithdrawInfo, unknown>> | null = null;
  try { held = JSON.parse((local && account ? local.getItem(withdrawInfoKey(account)) : null) ?? 'null'); } catch { /* unreadable: nothing is known */ }
  const n = held?.withdrawTries;
  return { withdrawTries: typeof n === 'number' && n > 0 ? Math.floor(n) : 0, withdrawSince: time(held?.withdrawSince), bgNote: time(held?.bgNote) };
}

/** MB-799: "never gave" or "withdrew", as last known in this account's sign-in; anything else is not known. */
export type ConsentRecord = ConsentRecordState | 'unknown';
export function readConsentRecord(local: AppServices['local'], account: string | null): ConsentRecord {
  try {
    const held = (JSON.parse((local && account ? local.getItem(withdrawInfoKey(account)) : null) ?? 'null') as { record?: unknown } | null)?.record;
    return held === 'none' || held === 'withdrawn' ? held : 'unknown';
  } catch { return 'unknown'; }
}

/** Null, or nothing to say, leaves no key behind. A consent that is given is the server's to say at each start, so it is not kept. */
export function writeWithdrawInfo(local: AppServices['local'], account: string | null, info: (WithdrawInfo & { record?: ConsentRecord }) | null): void {
  if (!local || !account) return;
  if (info && (info.withdrawTries > 0 || info.withdrawSince || info.bgNote || info.record === 'none' || info.record === 'withdrawn')) local.setItem(withdrawInfoKey(account), JSON.stringify(info));
  else local.removeItem(withdrawInfoKey(account));
}

/** Calls the port when the Body screen opens and when it is left, its session ends or the store goes away. */
export function watchBodyScreen(store: AppStore, svc: Pick<AppServices, 'account' | 'bodyScreen'>): () => void {
  let open = false;
  const tell = (to: boolean) => { if (to !== open) { open = to; svc.bodyScreen?.(to); } };
  const un = store.subscribe((s) => tell(s.screen === 'body' && (!svc.account || !!s.session)));
  return () => { un(); tell(false); };
}
