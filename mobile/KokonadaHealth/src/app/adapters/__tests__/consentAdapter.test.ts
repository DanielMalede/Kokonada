// The consent adapter (B3X-1 C, B3X-3 B; charter §0.4, §0.5) over a stateful fake server: the fake keeps grant
// records and answers the compensating call by the four branches C-P5-6 names, so the adapter is pinned on real
// semantics, never on canned replies.

import { createConsentAdapter, type ConsentApi, type OwedStore } from '../consentAdapter';

type Rec = { kind: 'grant' | 'withdraw'; requestId?: string; version: number };

/** A server with consent records, the current version and the compensating branches (C-P5-6). */
function fakeServer(o: { version?: number; records?: Rec[] } = {}) {
  const s = { version: o.version ?? 1, records: [...(o.records ?? [])], down: false, hang: false, calls: { get: 0, grant: 0, compensate: 0 } };
  const latest = () => s.records[s.records.length - 1];
  const status = () => {
    const l = latest();
    const granted = l?.kind === 'grant';
    return { granted, currentVersion: s.version, staleVersion: granted && l!.version < s.version };
  };
  const gate = async <T>(f: () => T) => {
    if (s.hang) return new Promise<never>(() => {});
    if (s.down) return { ok: false as const, error: 'network' };
    return f();
  };
  const api: ConsentApi = {
    fetchStatus: () => gate(() => { s.calls.get++; return { ok: true as const, data: status() }; }),
    grant: (body) => gate(() => {
      s.calls.grant++;
      if (body.clientVersion !== s.version) return { ok: false as const, status: 409, error: 'stale_client' };
      s.records.push({ kind: 'grant', requestId: body.requestId, version: s.version });
      return { ok: true as const, data: status() };
    }),
    compensate: (requestId) => gate(() => {
      s.calls.compensate++;
      const l = latest();
      if (l?.kind === 'grant' && l.requestId === requestId) { s.records.push({ kind: 'withdraw', version: s.version }); return { ok: true as const, answer: 'compensated' as const }; }
      if (!s.records.some((r) => r.requestId === requestId)) return { ok: true as const, answer: 'notRecorded' as const };
      if (l?.kind === 'withdraw') return { ok: true as const, answer: 'alreadyWithdrawn' as const };
      return { ok: true as const, answer: 'superseded' as const };
    }),
  };
  return { s, api };
}

function memStore(): OwedStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, get: (uid) => map.get(uid) ?? null, set: (uid, id) => void map.set(uid, id), remove: (uid) => void map.delete(uid) };
}

function setup(o: { server?: ReturnType<typeof fakeServer>; captureApproved?: boolean; owed?: OwedStore; uid?: string | null; timeoutMs?: number } = {}) {
  const server = o.server ?? fakeServer();
  const ui = { presented: 0, dismissed: 0 };
  let epoch = 1;
  let n = 0;
  const adapter = createConsentAdapter({
    api: server.api,
    clientVersion: 1,
    categories: ['heart_rate', 'sleep'],
    captureApproved: o.captureApproved ?? false,
    present: () => void ui.presented++,
    dismiss: () => void ui.dismissed++,
    session: { epoch: () => epoch, uid: () => (o.uid === undefined ? 'u1' : o.uid) },
    owed: o.owed,
    timeoutMs: o.timeoutMs ?? 30_000,
    newRequestId: () => `req-${++n}`,
  });
  return { adapter, server, ui, bumpEpoch: () => void epoch++ };
}

const flush = () => new Promise<void>((r) => setImmediate(r));

describe('consentAdapter: request (B3X-1)', () => {
  it('rule 1: a current grant settles proceed with one fresh GET and never presents', async () => {
    const { adapter, server, ui } = setup({ server: fakeServer({ records: [{ kind: 'grant', version: 1 }] }) });
    await expect(adapter.port.request({ intent: 'connectHealth', origin: 'person' })).resolves.toBe('proceed');
    await expect(adapter.port.request({ intent: 'connectHealth', origin: 'person' })).resolves.toBe('proceed');
    expect(server.s.calls.get).toBe(2); // never a cache
    expect(ui.presented).toBe(0);
  });

  it('no grant: presents with the pre-read handed to the modal, and the modal settle resolves the request', async () => {
    const { adapter, ui } = setup();
    const p = adapter.port.request({ intent: 'pairStrap', origin: 'person' });
    await flush();
    expect(ui.presented).toBe(1);
    const cur = adapter.modal.current()!;
    expect(cur).toMatchObject({ intent: 'pairStrap', initial: { ok: true, granted: false, stale: false, currentVersion: 1 } });
    adapter.modal.settle(cur.requestId, 'unavailable');
    await expect(p).resolves.toBe('unavailable');
    expect(ui.dismissed).toBe(1);
    expect(adapter.modal.current()).toBeNull();
  });

  it('rule 3: a second request while one is open settles unknown and presents nothing', async () => {
    const { adapter, ui } = setup();
    void adapter.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    await expect(adapter.port.request({ intent: 'connectHealth', origin: 'person' })).resolves.toBe('unknown');
    expect(ui.presented).toBe(1);
  });

  it('rule 4 / RA-134: auto after a real declined settles declined unpresented; after unavailable it still presents', async () => {
    const { adapter, ui } = setup();
    let p = adapter.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    adapter.modal.settle(adapter.modal.current()!.requestId, 'unavailable');
    await p;
    p = adapter.port.request({ intent: 'connectHealth', origin: 'auto' });
    await flush();
    expect(ui.presented).toBe(2);
    adapter.modal.settle(adapter.modal.current()!.requestId, 'declined');
    await p;
    await expect(adapter.port.request({ intent: 'connectHealth', origin: 'auto' })).resolves.toBe('declined');
    expect(ui.presented).toBe(2);
  });

  it('rule 2: a settle with a stale request id is dropped; an epoch move settles unknown', async () => {
    const { adapter, bumpEpoch } = setup();
    const p = adapter.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    adapter.modal.settle('not-this-one', 'proceed');
    expect(adapter.modal.current()).not.toBeNull();
    bumpEpoch();
    adapter.modal.settle(adapter.modal.current()!.requestId, 'proceed');
    await expect(p).resolves.toBe('unknown');
  });

  it('a failed pre-read presents check_error (initial ok:false)', async () => {
    const server = fakeServer();
    server.s.down = true;
    const { adapter } = setup({ server });
    void adapter.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    expect(adapter.modal.current()!.initial).toEqual({ ok: false });
  });
});

describe('consentAdapter: the bound (§0.5)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  it('a read that never answers fails at the bound', async () => {
    const server = fakeServer();
    server.s.hang = true;
    const { adapter } = setup({ server, timeoutMs: 1000 });
    const r = adapter.modal.read();
    await jest.advanceTimersByTimeAsync(1000);
    await expect(r).resolves.toEqual({ ok: false });
  });
});

describe('consentAdapter: capture not approved (DEC-192 ruling 8)', () => {
  it('grant sends no POST and answers conflict (nothing recorded)', async () => {
    const { adapter, server } = setup({ captureApproved: false });
    await expect(adapter.modal.grant({ requestId: 'r1', intent: 'connectHealth', locale: 'en' })).resolves.toBe('conflict');
    expect(server.s.calls.grant).toBe(0);
    expect(adapter.modal.captureApproved).toBe(false);
  });
});

describe('consentAdapter: grant and the compensating call (C-P5-6, B3X-3)', () => {
  it('a recorded grant answers granted; a version mismatch answers conflict', async () => {
    const { adapter } = setup({ captureApproved: true });
    await expect(adapter.modal.grant({ requestId: 'r1', intent: 'connectHealth', locale: 'en' })).resolves.toBe('granted');
    const moved = setup({ captureApproved: true, server: fakeServer({ version: 2 }) });
    await expect(moved.adapter.modal.grant({ requestId: 'r1', intent: 'connectHealth', locale: 'en' })).resolves.toBe('conflict');
  });

  it('the flag is written before the send and cleared on a confirmation', async () => {
    const owed = memStore();
    const server = fakeServer({ records: [{ kind: 'grant', requestId: 'r1', version: 1 }] });
    const seen: (string | null)[] = [];
    const compensate = server.api.compensate!;
    server.api.compensate = (id) => { seen.push(owed.get('u1')); return compensate(id); };
    const { adapter } = setup({ server, owed, captureApproved: true });
    await expect(adapter.modal.compensate('r1')).resolves.toBe('compensated');
    expect(seen).toEqual(['r1']);
    expect(owed.map.size).toBe(0);
  });

  it('a failed send keeps the flag; settleOwed later clears it on any confirmation', async () => {
    const owed = memStore();
    const server = fakeServer({ records: [{ kind: 'grant', requestId: 'r1', version: 1 }] });
    const { adapter } = setup({ server, owed, captureApproved: true });
    server.s.down = true;
    await expect(adapter.modal.compensate('r1')).resolves.toBe('failed');
    expect(owed.get('u1')).toBe('r1');
    await expect(adapter.port.settleOwed()).resolves.toBe('blocked');
    server.s.down = false;
    await expect(adapter.port.settleOwed()).resolves.toBe('clear');
    expect(owed.get('u1')).toBeNull();
    expect(server.s.records[server.s.records.length - 1]!.kind).toBe('withdraw');
  });

  it('superseded: a newer grant from another request stands, the flag clears, and the check reads ready', async () => {
    const owed = memStore();
    owed.set('u1', 'r1');
    const server = fakeServer({ records: [{ kind: 'grant', requestId: 'r1', version: 1 }, { kind: 'grant', requestId: 'other', version: 1 }] });
    const { adapter, ui } = setup({ server, owed });
    await expect(adapter.port.request({ intent: 'connectHealth', origin: 'person' })).resolves.toBe('proceed');
    expect(owed.get('u1')).toBeNull();
    expect(ui.presented).toBe(0);
  });

  it('rule 6: a standing flag with the network down presents check_error with 0 grant POSTs', async () => {
    const owed = memStore();
    owed.set('u1', 'r1');
    const server = fakeServer();
    server.s.down = true;
    const { adapter } = setup({ server, owed, captureApproved: true });
    void adapter.port.request({ intent: 'connectHealth', origin: 'person' });
    await flush();
    expect(adapter.modal.current()!.initial).toEqual({ ok: false });
    expect(server.s.calls.grant).toBe(0);
  });
});

describe('consentAdapter: status (P9)', () => {
  it.each([
    [[], 'none'],
    [[{ kind: 'grant', version: 1 }], 'current'],
    [[{ kind: 'grant', version: 0 }], 'stale'],
  ] as const)('maps the server status %j to %s', async (records, grant) => {
    const { adapter } = setup({ server: fakeServer({ records: [...records] }) });
    await expect(adapter.port.status()).resolves.toEqual({ grant, owed: false, currentVersion: 1 });
  });
  it('a failed read is unknown, and a standing flag reads owed', async () => {
    const owed = memStore();
    owed.set('u1', 'r1');
    const server = fakeServer();
    server.s.down = true;
    const { adapter } = setup({ server, owed });
    await expect(adapter.port.status()).resolves.toEqual({ grant: 'unknown', owed: true, currentVersion: null });
  });
});
