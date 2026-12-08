import type { DeleteOutcome, ExportOutcome, WithdrawOutcome } from '../../../app/ports/account';
import { createRightsMachine, type RightsDeps } from '../rightsMachine';

// P9 §4 "Withdraw", "Download", "Delete", "Age consent", "One right at a time", P9-I and RA-130, as a machine over a
// stateful fake account. The fake records every call; no destructive call is ever made without an explicit confirm.

/** A deferred answer the test settles by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function fakeWorld() {
  const calls: string[] = [];
  const pending = {
    withdraw: deferred<WithdrawOutcome>(),
    export: deferred<ExportOutcome>(),
    delete: deferred<DeleteOutcome>(),
    settle: deferred<'clear' | 'blocked'>(),
  };
  let owed = false;
  const ended: string[] = [];
  let consentChanged = 0;
  const deps: RightsDeps = {
    account: {
      revokeHealthConsent: () => { calls.push('withdraw'); return pending.withdraw.promise; },
      exportData: () => { calls.push('export'); return pending.export.promise; },
      deleteAccount: () => { calls.push('delete'); return pending.delete.promise; },
      logout: async () => { calls.push('logout'); },
    },
    owed: () => owed,
    settleOwed: () => { calls.push('settleOwed'); return pending.settle.promise; },
    onEnded: (reason) => { ended.push(reason); },
    onConsentChanged: () => { consentChanged += 1; },
    boundMs: 30_000,
  };
  return {
    deps,
    calls,
    pending,
    ended,
    setOwed: (v: boolean) => { owed = v; },
    consentChanged: () => consentChanged,
    renew(kind: keyof typeof pending) { (pending as Record<string, unknown>)[kind] = deferred(); },
  };
}

const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('P9 rightsMachine · nothing runs without a confirm', () => {
  it('creating the machine, opening and cancelling each Dialog calls nothing', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    for (const d of ['withdraw', 'delete', 'ageConsent'] as const) {
      m.open(d);
      expect(m.state().dialog).toBe(d);
      m.cancel();
      expect(m.state().dialog).toBeNull();
    }
    expect(w.calls).toEqual([]);
  });

  it('a confirm with no Dialog open calls nothing', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.confirm();
    expect(w.calls).toEqual([]);
  });

  it('a double confirm runs the right once (RA-135)', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('delete');
    m.confirm();
    m.confirm();
    expect(w.calls).toEqual(['delete']);
  });
});

describe('P9 rightsMachine · Withdraw (QA-152: two taps)', () => {
  it('open + confirm = one withdrawal; the Dialog closes at once; done → the notice and a re-read', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    expect(m.state()).toMatchObject({ dialog: null, running: 'withdraw' });
    w.pending.withdraw.resolve({ kind: 'done' });
    await flush();
    expect(m.state()).toMatchObject({ running: null, withdrawNotice: 'done' });
    expect(w.consentChanged()).toBe(1);
    expect(w.calls).toEqual(['withdraw']);
  });

  it('failed → the failed notice; a retry is another explicit open and confirm', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    w.pending.withdraw.resolve({ kind: 'failed' });
    await flush();
    expect(m.state()).toMatchObject({ running: null, withdrawNotice: 'failed' });
    expect(w.consentChanged()).toBe(1);
  });

  it('abandoned (the session moved) draws nothing', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    w.pending.withdraw.resolve({ kind: 'abandoned' });
    await flush();
    expect(m.state()).toMatchObject({ running: null, withdrawNotice: null });
  });
});

describe('P9 rightsMachine · one right at a time; deletion exclusive', () => {
  it('while a withdrawal runs, no Dialog opens and no export starts', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    m.open('delete');
    m.startExport();
    expect(m.state().dialog).toBeNull();
    expect(w.calls).toEqual(['withdraw']);
  });

  it('while an export runs, the delete Dialog does not open', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.startExport();
    m.open('delete');
    expect(m.state()).toMatchObject({ dialog: null, running: 'export' });
  });
});

describe('P9 rightsMachine · Download', () => {
  it.each([
    [{ kind: 'saved' } as ExportOutcome, 'saved'],
    [{ kind: 'failed', reason: 'network' } as ExportOutcome, 'failed.network'],
    [{ kind: 'failed', reason: 'write' } as ExportOutcome, 'failed.write'],
    [{ kind: 'failed', reason: 'tooLarge' } as ExportOutcome, 'failed.tooLarge'],
    [{ kind: 'failed', reason: 'busy' } as ExportOutcome, 'failed.busy'],
    [{ kind: 'cancelled' } as ExportOutcome, null],
    [{ kind: 'abandoned' } as ExportOutcome, null],
    [{ kind: 'unavailable' } as ExportOutcome, null],
  ])('%j → notice %s', async (outcome, notice) => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.startExport();
    m.startExport();
    expect(w.calls).toEqual(['export']);
    w.pending.export.resolve(outcome);
    await flush();
    expect(m.state()).toMatchObject({ running: null, exportNotice: notice });
  });
});

describe('P9 rightsMachine · Delete and the age-consent withdrawal (QA-152: two taps each)', () => {
  it.each(['delete', 'ageConsent'] as const)('%s: confirm keeps the Dialog busy; deleted → ACCOUNT_DELETED', async (d) => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open(d);
    m.confirm();
    expect(m.state()).toMatchObject({ dialog: d, running: 'delete' });
    m.cancel(); // back is ignored while deleting
    expect(m.state().dialog).toBe(d);
    w.pending.delete.resolve({ kind: 'deleted' });
    await flush();
    expect(w.ended).toEqual(['accountDeleted']);
    expect(m.state()).toMatchObject({ dialog: null, running: null, ended: 'accountDeleted' });
    expect(w.calls).toEqual(['delete']);
  });

  it('failed → the Dialog shows the failure with Try again; Try again is one more explicit confirm', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('delete');
    m.confirm();
    w.pending.delete.resolve({ kind: 'failed' });
    await flush();
    expect(m.state()).toMatchObject({ dialog: 'delete', running: null, deleteFailed: true });
    expect(w.ended).toEqual([]);
    w.renew('delete');
    m.confirm();
    expect(w.calls).toEqual(['delete', 'delete']);
    expect(m.state()).toMatchObject({ running: 'delete', deleteFailed: false });
  });

  it('cancel after a failure closes the Dialog and keeps the session', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('ageConsent');
    m.confirm();
    w.pending.delete.resolve({ kind: 'failed' });
    await flush();
    m.cancel();
    expect(m.state()).toMatchObject({ dialog: null, deleteFailed: false });
    expect(w.ended).toEqual([]);
  });
});

describe('P9 rightsMachine · Log out (P9-I, RA-130)', () => {
  it('with nothing running: logout at once → LOGGED_OUT', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    await m.logout();
    expect(w.calls).toEqual(['logout']);
    expect(w.ended).toEqual(['loggedOut']);
  });

  it('a running export does not hold the logout', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.startExport();
    await m.logout();
    expect(w.calls).toEqual(['export', 'logout']);
  });

  it('a running withdrawal is awaited, then logout proceeds', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    const out = m.logout();
    await flush();
    expect(w.calls).toEqual(['withdraw']);
    expect(m.state().loggingOut).toBe(true);
    w.pending.withdraw.resolve({ kind: 'done' });
    await out;
    expect(w.calls).toEqual(['withdraw', 'logout']);
  });

  it('a running withdrawal past the bound: logout proceeds at T_timeout', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    const out = m.logout();
    await flush();
    jest.advanceTimersByTime(30_000);
    await out;
    expect(w.calls).toEqual(['withdraw', 'logout']);
  });

  it('a deletion that ends while logout waits: no second logout, ACCOUNT_DELETED only', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('delete');
    m.confirm();
    const out = m.logout();
    w.pending.delete.resolve({ kind: 'deleted' });
    await out;
    expect(w.calls).toEqual(['delete']);
    expect(w.ended).toEqual(['accountDeleted']);
  });

  it('(RA-130) a standing owed withdrawal is sent before POST /api/auth/logout', async () => {
    const w = fakeWorld();
    w.setOwed(true);
    const m = createRightsMachine(w.deps);
    const out = m.logout();
    await flush();
    expect(w.calls).toEqual(['settleOwed']);
    w.pending.settle.resolve('blocked'); // it failed: the marker stays, logout proceeds
    await out;
    expect(w.calls).toEqual(['settleOwed', 'logout']);
  });

  it('(RA-130) an owed send past the bound: logout proceeds', async () => {
    const w = fakeWorld();
    w.setOwed(true);
    const m = createRightsMachine(w.deps);
    const out = m.logout();
    await flush();
    jest.advanceTimersByTime(30_000);
    await out;
    expect(w.calls).toEqual(['settleOwed', 'logout']);
  });

  it('a second Log out press while one runs does nothing more', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    await Promise.all([m.logout(), m.logout()]);
    expect(w.calls).toEqual(['logout']);
  });
});

describe('P9 rightsMachine · notices and the account switch', () => {
  it('a notice is dismissed by its own Dismiss', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('withdraw');
    m.confirm();
    w.pending.withdraw.resolve({ kind: 'done' });
    await flush();
    m.dismiss('withdraw');
    expect(m.state().withdrawNotice).toBeNull();
  });

  it('reset (an account switch) drops everything, and a late answer draws nothing', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.startExport();
    m.reset();
    w.pending.export.resolve({ kind: 'saved' });
    await flush();
    expect(m.state()).toMatchObject({ running: null, exportNotice: null, dialog: null });
  });

  it('reset during a running deletion keeps it: its own teardown ends the session, and ACCOUNT_DELETED still follows', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    m.open('delete');
    m.confirm();
    m.reset(); // the deletion's teardown fires the session-ended event before the DELETE's answer resolves
    expect(m.state()).toMatchObject({ dialog: 'delete', running: 'delete' });
    w.pending.delete.resolve({ kind: 'deleted' });
    await flush();
    expect(w.ended).toEqual(['accountDeleted']);
  });

  it('reset during a logout keeps it, so LOGGED_OUT still follows', async () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    const out = m.logout();
    m.reset();
    await out;
    expect(w.ended).toEqual(['loggedOut']);
  });

  it('notifies subscribers on each change', () => {
    const w = fakeWorld();
    const m = createRightsMachine(w.deps);
    const seen = jest.fn();
    const off = m.subscribe(seen);
    m.open('withdraw');
    m.cancel();
    off();
    m.open('withdraw');
    expect(seen).toHaveBeenCalledTimes(2);
  });
});
