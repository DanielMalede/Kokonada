// P9's rights machine (B3 P9 spec §3 "Withdraw", "Download", "Withdraw age-check consent", "Delete", "Log out";
// charter §4, P9-I, RA-130). It holds which Dialog is open, which right runs and the notices, and it is the
// only place a right's port call starts: a destructive call runs only from confirm() on an open Dialog, once
// per open; nothing runs on creation, on mount or on focus.
//
// One right at a time; deletion is exclusive. Log out cancels nothing itself: a running export is abandoned
// by its adapter when the session ends; a running withdrawal or deletion, and a standing owed withdrawal,
// are awaited up to the bound first.

import type { AccountPort, DeleteOutcome, ExportOutcome, WithdrawOutcome } from '../../app/ports/account.ts';
import type { OnChange, Unsubscribe } from '../../app/ports/common.ts';

export type RightsDialog = 'withdraw' | 'delete' | 'ageConsent';
export type RunningRight = 'withdraw' | 'export' | 'delete';
export type ExportNotice = 'saved' | 'failed.network' | 'failed.write' | 'failed.tooLarge' | 'failed.busy';
export type EndedReason = 'loggedOut' | 'accountDeleted';

export interface RightsState {
  readonly dialog: RightsDialog | null;
  /** The open delete or age Dialog shows `you.delete.failed` with Try again. */
  readonly deleteFailed: boolean;
  readonly running: RunningRight | null;
  readonly withdrawNotice: 'done' | 'failed' | null;
  readonly exportNotice: ExportNotice | null;
  readonly loggingOut: boolean;
  readonly ended: EndedReason | null;
}

export interface RightsDeps {
  readonly account: Pick<AccountPort, 'revokeHealthConsent' | 'exportData' | 'deleteAccount' | 'logout'>;
  /** This uid's owed marker stands (ConsentStatus.owed, the last read). */
  owed(): boolean;
  /** ConsentPort.settleOwed (DEC-202: the only owed-withdrawal operation). */
  settleOwed(): Promise<'clear' | 'blocked'>;
  /** The session ended from this page: P1's LOGGED_OUT or ACCOUNT_DELETED. */
  onEnded(reason: EndedReason): void;
  /** A withdrawal settled: re-read the consent status. */
  onConsentChanged(): void;
  /** T_timeout (P5 §0.5). */
  readonly boundMs: number;
}

export interface RightsMachine {
  state(): RightsState;
  subscribe(onChange: OnChange): Unsubscribe;
  open(dialog: RightsDialog): void;
  /** The Dialog's way out (Cancel, back, the scrim). Ignored while deleting. */
  cancel(): void;
  /** The open Dialog's confirming action: its right, at most once while it runs. */
  confirm(): void;
  /** The Download row: no Dialog (the save dialog is the system's). */
  startExport(): void;
  dismiss(notice: 'withdraw' | 'export'): void;
  logout(): Promise<void>;
  /** An account switch: everything in flight is dropped unread (QA-019, RA-94). */
  reset(): void;
}

const IDLE: RightsState = {
  dialog: null,
  deleteFailed: false,
  running: null,
  withdrawNotice: null,
  exportNotice: null,
  loggingOut: false,
  ended: null,
};

const EXPORT_NOTICE: Readonly<Record<'network' | 'write' | 'tooLarge' | 'busy', ExportNotice>> = {
  network: 'failed.network',
  write: 'failed.write',
  tooLarge: 'failed.tooLarge',
  busy: 'failed.busy',
};

export function createRightsMachine(deps: RightsDeps): RightsMachine {
  let current: RightsState = IDLE;
  // Bumped by reset(): an answer from an older generation is dropped unread.
  let generation = 0;
  let inFlight: Promise<unknown> | null = null;
  let loggingOut: Promise<void> | null = null;
  const listeners = new Set<OnChange>();

  const set = (patch: Partial<RightsState>) => {
    current = { ...current, ...patch };
    for (const l of [...listeners]) l();
  };

  const busy = () => current.running !== null || current.loggingOut || current.ended !== null;

  /** Runs one right's call; its answer lands only in the generation that started it. */
  function run<T>(right: RunningRight, call: () => Promise<T>, settle: (answer: T) => void) {
    const gen = generation;
    const p = call().then(
      (answer) => { if (gen === generation) settle(answer); },
      () => { if (gen === generation) set({ running: null }); },
    );
    inFlight = p;
    void p.finally(() => { if (inFlight === p) inFlight = null; });
    return right;
  }

  function withdraw() {
    set({ dialog: null, running: 'withdraw', withdrawNotice: null });
    run('withdraw', () => deps.account.revokeHealthConsent(), (o: WithdrawOutcome) => {
      if (o.kind === 'abandoned') {
        set({ running: null });
        return;
      }
      set({ running: null, withdrawNotice: o.kind === 'done' ? 'done' : 'failed' });
      deps.onConsentChanged();
    });
  }

  function deleteAccount() {
    set({ running: 'delete', deleteFailed: false });
    run('delete', () => deps.account.deleteAccount(), (o: DeleteOutcome) => {
      if (o.kind === 'deleted') {
        set({ running: null, dialog: null, deleteFailed: false, ended: 'accountDeleted' });
        deps.onEnded('accountDeleted');
        return;
      }
      if (o.kind === 'failed') set({ running: null, deleteFailed: true });
      else set({ running: null, dialog: null, deleteFailed: false });
    });
  }

  const bounded = (p: Promise<unknown>): Promise<void> => new Promise((resolve) => {
    const timer = setTimeout(resolve, deps.boundMs);
    p.then(() => undefined, () => undefined).then(() => { clearTimeout(timer); resolve(); });
  });

  return {
    state: () => current,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => { listeners.delete(onChange); };
    },
    open(dialog) {
      if (busy() || current.dialog !== null) return;
      set({ dialog, deleteFailed: false });
    },
    cancel() {
      if (current.dialog === null || current.running === 'delete') return;
      set({ dialog: null, deleteFailed: false });
    },
    confirm() {
      if (current.dialog === null || current.running !== null || current.loggingOut || current.ended !== null) return;
      if (current.dialog === 'withdraw') withdraw();
      else deleteAccount();
    },
    startExport() {
      if (busy() || current.dialog !== null) return;
      set({ running: 'export', exportNotice: null });
      run('export', () => deps.account.exportData(), (o: ExportOutcome) => {
        set({ running: null, exportNotice: o.kind === 'saved' ? 'saved' : o.kind === 'failed' ? EXPORT_NOTICE[o.reason] : null });
      });
    },
    dismiss(notice) {
      if (notice === 'withdraw') set({ withdrawNotice: null });
      else set({ exportNotice: null });
    },
    logout() {
      if (loggingOut !== null) return loggingOut;
      if (current.ended !== null) return Promise.resolve();
      set({ loggingOut: true });
      loggingOut = (async () => {
        // P9-I: an export is left to its adapter (the session end abandons it); a withdrawal or a deletion is awaited.
        if (inFlight !== null && (current.running === 'withdraw' || current.running === 'delete')) await bounded(inFlight);
        // RA-130: a standing owed withdrawal is sent first; if it fails the marker stays (item 119).
        if (current.ended === null && deps.owed()) await bounded(deps.settleOwed());
        if (current.ended === null) {
          await deps.account.logout();
          set({ ended: 'loggedOut', loggingOut: false, dialog: null });
          deps.onEnded('loggedOut');
        } else {
          set({ loggingOut: false });
        }
      })();
      return loggingOut;
    },
    reset() {
      // A deletion or a logout ends the session itself: the session-ended event it causes is its own outcome, not
      // an account switch, so it keeps running to its ACCOUNT_DELETED or LOGGED_OUT.
      if (current.running === 'delete' || current.loggingOut) return;
      generation += 1;
      inFlight = null;
      loggingOut = null;
      set(IDLE);
    },
  };
}
