import { createAccountAdapter, PRIVACY_CONTACT, type AccountAdapterDeps, type ExportFileModule } from '../accountAdapter';

// The account adapter (P9 charter §2 "Pinned and unchanged", §4; P5 §0.4 one session epoch, §0.5 bounded calls) over a
// stateful fake of the real clients: a server that holds the account, the consent grant and a session, so each answer
// follows from what earlier calls did.

type Result<T> = { ok: true; data: T } | { ok: false; status?: number; error: string };

function fakeServer() {
  const s = {
    account: true,
    granted: true,
    session: true,
    epoch: 1,
    uid: 'u1' as string | null,
    calls: [] as string[],
    feedRunning: true,
    /** What the next call answers instead of acting: 'lost' (network), a status, or 'hang'. */
    next: {} as Record<string, 'lost' | number | 'hang'>,
    endedListeners: new Set<() => void>(),
  };
  const hang = <T>() => new Promise<T>(() => {});
  const outcome = <T>(name: string, act: () => Result<T>): Promise<Result<T>> => {
    s.calls.push(name);
    const n = s.next[name];
    delete s.next[name];
    if (n === 'hang') return hang();
    if (n === 'lost') return Promise.resolve({ ok: false, error: 'network error' });
    if (typeof n === 'number') return Promise.resolve({ ok: false, status: n, error: `request failed (${n})` });
    return Promise.resolve(act());
  };
  const endSession = () => {
    s.session = false;
    s.epoch += 1;
    s.uid = null;
    for (const l of [...s.endedListeners]) l();
  };
  const deps: AccountAdapterDeps = {
    getMe: () => outcome('GET /me', () => (s.account && s.session
      ? { ok: true, data: { id: 'u1', displayName: 'Dana', email: 'd@x.io' } }
      : { ok: false, status: 401, error: 'unauthorized' })),
    stopFeed: async () => { s.calls.push('stopFeed'); s.feedRunning = false; },
    withdraw: () => outcome('POST /consent/withdraw', () => { s.granted = false; return { ok: true, data: { granted: false, currentVersion: 1, staleVersion: false } }; }),
    consentStatus: () => outcome('GET /consent/status', () => ({ ok: true, data: { granted: s.granted, currentVersion: 1, staleVersion: false } })),
    deleteAccount: () => outcome('DELETE /account', () => { s.account = false; endSession(); return { ok: true, data: {} }; }),
    logout: async () => { s.calls.push('logout'); endSession(); },
    hasSession: () => s.session,
    sessionEpoch: () => s.epoch,
    uid: () => s.uid,
    accessToken: () => (s.session ? 'tok' : null),
    exportUrl: 'https://api.example/api/auth/account/export',
    exportFile: null,
    openURL: async (url) => { s.calls.push(`open ${url}`); },
    openLegalDoc: (doc) => { s.calls.push(`legal ${doc}`); },
    onSessionEnded: (l) => { s.endedListeners.add(l); return () => { s.endedListeners.delete(l); }; },
    boundMs: 30_000,
  };
  return { s, deps, endSession };
}

const flush = async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); };

afterEach(() => jest.useRealTimers());

describe('accountAdapter · nothing on creation', () => {
  it('creating the adapter calls no client', () => {
    const { s, deps } = fakeServer();
    createAccountAdapter(deps);
    expect(s.calls).toEqual([]);
  });
});

describe('accountAdapter · identity', () => {
  it('loads the name and email, and never the avatar URL', async () => {
    const { deps } = fakeServer();
    expect(await createAccountAdapter(deps).identity()).toEqual({ kind: 'loaded', identity: { displayName: 'Dana', email: 'd@x.io' } });
  });

  it('a network failure is unreachable; another refusal is failed', async () => {
    const { s, deps } = fakeServer();
    const a = createAccountAdapter(deps);
    s.next['GET /me'] = 'lost';
    expect(await a.identity()).toEqual({ kind: 'unreachable' });
    s.next['GET /me'] = 500;
    expect(await a.identity()).toEqual({ kind: 'failed' });
  });

  it('an answer after the session moved is abandoned', async () => {
    const { deps, endSession } = fakeServer();
    const a = createAccountAdapter({ ...deps, getMe: async () => { endSession(); return { ok: true, data: { id: 'u1', displayName: 'X', email: 'x' } }; } });
    expect(await a.identity()).toEqual({ kind: 'abandoned' });
  });
});

describe('accountAdapter · withdraw (MB-049, §4)', () => {
  it('stops the local feed before the POST, then reads done', async () => {
    const { s, deps } = fakeServer();
    expect(await createAccountAdapter(deps).revokeHealthConsent()).toEqual({ kind: 'done' });
    expect(s.calls).toEqual(['stopFeed', 'POST /consent/withdraw']);
  });

  it('a lost answer re-reads the status: withdrawn → done', async () => {
    const { s, deps } = fakeServer();
    const a = createAccountAdapter({ ...deps, withdraw: async () => { s.calls.push('POST /consent/withdraw'); s.granted = false; return { ok: false, error: 'network error' }; } });
    expect(await a.revokeHealthConsent()).toEqual({ kind: 'done' });
    expect(s.calls).toEqual(['stopFeed', 'POST /consent/withdraw', 'GET /consent/status']);
  });

  it('a refused POST whose re-read still finds a grant → failed', async () => {
    const { s, deps } = fakeServer();
    s.next['POST /consent/withdraw'] = 500;
    expect(await createAccountAdapter(deps).revokeHealthConsent()).toEqual({ kind: 'failed' });
    expect(s.granted).toBe(true);
  });

  it('a POST past the bound re-reads the status at T_timeout', async () => {
    jest.useFakeTimers();
    const { s, deps } = fakeServer();
    s.next['POST /consent/withdraw'] = 'hang';
    const p = createAccountAdapter(deps).revokeHealthConsent();
    await flush();
    jest.advanceTimersByTime(30_000);
    await flush();
    expect(await p).toEqual({ kind: 'failed' });
    expect(s.calls).toEqual(['stopFeed', 'POST /consent/withdraw', 'GET /consent/status']);
  });
});

describe('accountAdapter · delete (server-first, RA-117)', () => {
  it('a confirmed DELETE reads deleted', async () => {
    const { s, deps } = fakeServer();
    expect(await createAccountAdapter(deps).deleteAccount()).toEqual({ kind: 'deleted' });
    expect(s.calls).toEqual(['DELETE /account']);
  });

  it('a refused DELETE with the account present → failed, the session kept, no teardown', async () => {
    const { s, deps } = fakeServer();
    s.next['DELETE /account'] = 500;
    expect(await createAccountAdapter(deps).deleteAccount()).toEqual({ kind: 'failed' });
    expect(s.session).toBe(true);
    expect(s.calls).toEqual(['DELETE /account', 'GET /me']);
  });

  it('a lost answer after the server deleted: the session is dead → the teardown runs, deleted', async () => {
    const { s, deps } = fakeServer();
    const a = createAccountAdapter({
      ...deps,
      deleteAccount: async () => { s.calls.push('DELETE /account'); s.account = false; s.session = false; return { ok: false, error: 'network error' }; },
    });
    expect(await a.deleteAccount()).toEqual({ kind: 'deleted' });
    expect(s.calls).toEqual(['DELETE /account', 'logout']);
  });

  it('a lost answer with the account still there → failed', async () => {
    const { s, deps } = fakeServer();
    s.next['DELETE /account'] = 'lost';
    expect(await createAccountAdapter(deps).deleteAccount()).toEqual({ kind: 'failed' });
    expect(s.account).toBe(true);
  });
});

describe('accountAdapter · export (C-P9-2)', () => {
  it('without the file module this build reads unavailable and calls nothing', async () => {
    const { s, deps } = fakeServer();
    expect(await createAccountAdapter(deps).exportData()).toEqual({ kind: 'unavailable' });
    expect(s.calls).toEqual([]);
  });

  function fakeModule() {
    const m = {
      requests: [] as Array<Record<string, unknown>>,
      cancels: 0,
      resolve: null as null | ((r: Awaited<ReturnType<ExportFileModule['save']>>) => void),
      module: null as unknown as ExportFileModule,
    };
    m.module = {
      save: (req) => { m.requests.push({ ...req }); return new Promise((r) => { m.resolve = r; }); },
      cancel: () => { m.cancels += 1; },
    };
    return m;
  }

  it('hands the module the URL with no token in it and the Bearer header apart (T2, QA-154)', async () => {
    const { deps } = fakeServer();
    const m = fakeModule();
    const p = createAccountAdapter({ ...deps, exportFile: m.module }).exportData();
    await flush();
    expect(m.requests).toHaveLength(1);
    expect(m.requests[0].url).toBe('https://api.example/api/auth/account/export');
    expect(String(m.requests[0].url)).not.toContain('tok');
    expect(m.requests[0].authorization).toBe('Bearer tok');
    m.resolve!({ kind: 'saved' });
    expect(await p).toEqual({ kind: 'saved' });
  });

  it.each([
    [{ kind: 'failed', status: 429 }, { kind: 'failed', reason: 'busy' }],
    [{ kind: 'failed', status: 503 }, { kind: 'failed', reason: 'network' }],
    [{ kind: 'failed', status: null }, { kind: 'failed', reason: 'network' }],
    [{ kind: 'writeFailed' }, { kind: 'failed', reason: 'write' }],
    [{ kind: 'tooLarge' }, { kind: 'failed', reason: 'tooLarge' }],
    [{ kind: 'cancelled' }, { kind: 'cancelled' }],
  ] as const)('maps %j to %j', async (native, outcome) => {
    const { deps } = fakeServer();
    const m = fakeModule();
    const p = createAccountAdapter({ ...deps, exportFile: m.module }).exportData();
    await flush();
    m.resolve!(native);
    expect(await p).toEqual(outcome);
  });

  it('(RA-93) the session ending mid-export cancels natively once and settles abandoned; a late saved changes nothing', async () => {
    const { deps, endSession } = fakeServer();
    const m = fakeModule();
    const p = createAccountAdapter({ ...deps, exportFile: m.module }).exportData();
    await flush();
    endSession();
    expect(m.cancels).toBe(1);
    m.resolve!({ kind: 'saved' });
    expect(await p).toEqual({ kind: 'abandoned' });
  });

  it('with no session, no request', async () => {
    const { s, deps } = fakeServer();
    s.session = false;
    const m = fakeModule();
    expect(await createAccountAdapter({ ...deps, exportFile: m.module }).exportData()).toEqual({ kind: 'failed', reason: 'network' });
    expect(m.requests).toEqual([]);
  });
});

describe('accountAdapter · logout, the contact and the reader', () => {
  it('logout never rejects', async () => {
    const { deps } = fakeServer();
    const a = createAccountAdapter({ ...deps, logout: async () => { throw new Error('x'); } });
    await expect(a.logout()).resolves.toBeUndefined();
  });

  it('opens exactly mailto:<the bound contact>, nothing appended; a rejection is false', async () => {
    const { s, deps } = fakeServer();
    const a = createAccountAdapter(deps);
    expect(a.privacyContact).toBe(PRIVACY_CONTACT);
    expect(await a.openPrivacyContact()).toBe(true);
    expect(s.calls).toEqual([`open mailto:${PRIVACY_CONTACT}`]);
    const b = createAccountAdapter({ ...deps, openURL: async () => { throw new Error('no app'); } });
    expect(await b.openPrivacyContact()).toBe(false);
  });

  it('opens the in-app reader', () => {
    const { s, deps } = fakeServer();
    createAccountAdapter(deps).openLegalDoc('privacy');
    expect(s.calls).toEqual(['legal privacy']);
  });
});
