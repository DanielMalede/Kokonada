// The production composition of the v3 services: one v3 socket for the set and the offers, the REST client for
// HTTP, App Remote for the player, and the existing consent grant for H-23. Driven over the stateful fake server
// (its socket stands in for the v3 socket) so the wiring is exercised, not asserted.
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakeAccount } from '../../state/v3/__tests__/__fixtures__/fakeAccount';
import { FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { setKey } from '../../state/v3/accountKeys';
import { createAppStore } from '../../state/v3/appStore';
import { composeServices, restHttpPort } from '../services';
import { ApiClient } from '../../net/apiClient';

type Sent = { method: string; path: string; headers: Record<string, string>; body: unknown };

/**
 * The app's real REST client, its fetch answered by the stateful fake server's routes (headers and all). As the network does:
 * no connection is a fetch that rejects, and a 204 has no body, so its json() rejects (the server sends status(204).end()).
 */
function realRest(srv: FakeServer) {
  const sent: Sent[] = [];
  const fetchImpl = (async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const path = url.replace('http://test', '');
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    sent.push({ method: init.method, path, headers: init.headers, body });
    const r = await srv.http.request<unknown>(init.method as never, path, body, init.headers);
    if (!r.ok && r.status === undefined) throw new TypeError('Network request failed');
    const status = r.status ?? 200;
    const text = status === 204 ? '' : JSON.stringify(r.ok ? r.data : { code: r.code });
    return { status, ok: status >= 200 && status < 300, json: async () => JSON.parse(text) } as unknown as Response;
  }) as unknown as typeof fetch;
  const rest = new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl });
  return { rest, sent };
}

class Remote {
  played: string[] = [];
  private cb: ((s: any) => void) | null = null;
  async playUri(u: string) { this.played.push(u); this.cb?.({ trackUri: u, isPaused: false, positionMs: 0, durationMs: 1000 }); }
  pauses = 0;
  async pause() { this.pauses += 1; }
  async resume() {}
  onPlayerStateChanged(cb: (s: any) => void) { this.cb = cb; return () => { this.cb = null; }; }
}

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };

describe('composeServices', () => {
  it('a set built over the composed services plays through App Remote and is acknowledged on the socket', async () => {
    const srv = new FakeServer();
    const remote = new Remote();
    const { rest } = realRest(srv);
    const services = composeServices({ socket: srv.socket, rest, remote, deviceId: () => 'd1', grant: async () => 'g9' });
    const store = createAppStore(services);
    await store.getState().boot();
    store.getState().tapPlate({ x: 0.2, y: 0.2 });
    await store.getState().makeSet();
    await flush();
    expect(remote.played).toEqual(['spotify:track:t1']);
    expect(store.getState().set.phase).toBe('playing');
    expect(srv.log.filter((l) => l.event === 'set_playing')).toHaveLength(1);
    expect(await services.grantConsent!()).toBe('g9');
  });

  it('the next-set draft is saved with If-Match through the REST client (H-02), and a stale version is a conflict', async () => {
    const srv = new FakeServer();
    const { rest, sent } = realRest(srv);
    const store = createAppStore(composeServices({ socket: srv.socket, rest, remote: new Remote(), deviceId: () => 'd1', grant: async () => null }));
    await store.getState().boot();
    expect(await store.getState().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 20 } }))).toBe('ok');
    expect(srv.nextPlan.persistent.setLenMin).toBe(20);
    const put = sent.find((r) => r.method === 'PUT' && r.path === '/api/plan/next')!;
    expect(put.headers['If-Match']).toBe('1');
    expect(put.headers.Authorization).toBe('Bearer tok');
    srv.nextPlan = { ...srv.nextPlan, planVersion: srv.nextPlan.planVersion + 5 };
    expect(await store.getState().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 60 } }))).toBe('conflict');
  });
});

describe('restHttpPort over the real ApiClient', () => {
  it('H-07 (PUT answers), H-11 (learned reset) and H-25 (withdraw) carry their Idempotency-Key; a plain GET carries none', async () => {
    const srv = new FakeServer();
    srv.consent.grantId = 'g1';
    const { rest, sent } = realRest(srv);
    const http = restHttpPort(rest);
    const services = composeServices({ socket: srv.socket, rest, remote: new Remote(), deviceId: () => 'd1' });
    await srv.http.request('POST', '/api/moments', { clientAt: '2026-12-01T10:00:00Z', taps: [], contextKey: null });
    const m = srv.moments[0];
    expect((await services.moments.putAnswers(m.momentId, { mode: 'asked', fit: 'yes', reasons: [], howNow: null } as never)).ok).toBe(true);
    expect((await services.learned.reset()).ok).toBe(true);
    expect((await services.consent.withdraw('g1')).ok).toBe(true);
    expect((await http.request('GET', '/api/features')).ok).toBe(true);
    const key = (method: string, path: string) => sent.find((r) => r.method === method && r.path.startsWith(path))!.headers['Idempotency-Key'];
    expect(key('PUT', `/api/moments/${m.momentId}/answers`)).toMatch(/^[0-9a-f-]{36}$/);
    expect(key('POST', '/api/learned/reset')).toMatch(/^[0-9a-f-]{36}$/);
    expect(key('POST', '/api/consent/withdraw')).toMatch(/^[0-9a-f-]{36}$/);
    expect(key('GET', '/api/features')).toBeUndefined();
    expect(srv.consent.grantId).toBeNull();
  });

  it('an error answer to a headed call keeps its typed code (http.md § Conventions)', async () => {
    const srv = new FakeServer();
    const { rest } = realRest(srv);
    const r = await restHttpPort(rest).request('PUT', '/api/plan/next', { persistent: srv.nextPlan.persistent, oneShot: srv.nextPlan.oneShot }, { 'If-Match': '99' });
    expect(r).toMatchObject({ ok: false, status: 409, code: 'PLAN_VERSION_CONFLICT' });
  });
});

describe('the store over the composed services and the real ApiClient', () => {
  const MOMENT = {
    momentId: 'm-old', kind: 'set' as const, createdAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:40:00Z', taps: [{ x: 0.1, y: 0.1 }], contextKey: null,
    plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: [{ id: 'T000000000000000000001' }], tracksExpired: false, learnRows: 0,
  };
  const FACET = (facetKey: string) => ({ facetKey, copyKey: 'k', fromMoments: 4, fromAnswers: 0, fromHeart: false });

  async function app(over: { srv?: FakeServer; account?: FakeAccount; local?: FakeLocal } = {}) {
    const srv = over.srv ?? new FakeServer();
    const remote = new Remote();
    const { rest, sent } = realRest(srv);
    const svc = composeServices({ socket: srv.socket, rest, remote, deviceId: () => 'd1' });
    const store = createAppStore({ ...svc, ...(over.account ? { account: over.account } : {}), ...(over.local ? { local: over.local } : {}) });
    await store.getState().boot();
    await flush();
    return { srv, remote, sent, store, s: () => store.getState() };
  }
  async function playing(over: Parameters<typeof app>[0] = {}) {
    const a = await app(over);
    a.s().tapPlate({ x: 0.2, y: 0.2 });
    await a.s().makeSet();
    await flush();
    expect(a.s().set.phase).toBe('playing');
    return { ...a, setId: a.s().set.setId!, momentId: a.s().set.momentId! };
  }

  it('H-08: the empty 204 is a deletion done: the moment leaves the list and nothing is said to have failed', async () => {
    const srv = new FakeServer();
    srv.moments.push({ ...MOMENT });
    const { s } = await app({ srv });
    await s().loadMoments();
    expect(s().moments.items).toHaveLength(1);
    expect(await s().deleteMoment('m-old')).toBe('done');
    expect([srv.moments, s().moments.items]).toEqual([[], []]);
  });

  it('H-08: deleting the moment of the playing set stops the set and its music', async () => {
    const { s, remote, momentId } = await playing();
    expect(await s().deleteMoment(momentId)).toBe('done');
    await flush();
    expect(s().set.phase).not.toBe('playing');
    expect(remote.pauses).toBeGreaterThan(0);
  });

  it('H-08: a deletion asked for offline is sent once after the connection returns, and leaves the queue', async () => {
    const srv = new FakeServer();
    srv.moments.push({ ...MOMENT });
    const { s, sent } = await app({ srv });
    const deletes = () => sent.filter((r) => r.method === 'DELETE').length;
    s().setOnline(false);
    expect(await s().deleteMoment('m-old')).toBe('queued');
    expect([s().pendingDeletes.length, deletes()]).toEqual([1, 0]);
    s().setOnline(true);
    await flush();
    expect([s().pendingDeletes, srv.moments, deletes()]).toEqual([[], [], 1]);
    s().setOnline(false);
    s().setOnline(true);
    await flush();
    expect(deletes()).toBe(1);
  });

  it('H-10 and H-11: a learned row forgotten, then all of it reset, are seen as done', async () => {
    const srv = new FakeServer();
    srv.learned = { facets: [FACET('ctx.walking.tempo'), FACET('ctx.resting.tempo')], resetAt: null };
    const { s } = await app({ srv });
    await s().loadLearned();
    await s().forgetFacet('ctx.walking.tempo');
    expect([s().toast?.key, s().learned.facets.map((f) => f.facetKey)]).toEqual(['learned.forgotten', ['ctx.resting.tempo']]);
    await s().resetLearned();
    expect([s().toast?.key, s().learned.state, srv.learned.facets]).toEqual(['lrnreset.done', 'empty', []]);
  });

  it('H-12: a 409 RECONNECT_REQUIRED reaches the store as itself, not as a general failure', async () => {
    const srv = new FakeServer();
    srv.moments.push({ ...MOMENT });
    srv.titlesFail = { status: 409, code: 'RECONNECT_REQUIRED' };
    const { s } = await app({ srv });
    await s().openMoment('m-old');
    await flush();
    expect(s().momentTitles).toMatchObject({ state: 'failed', failure: 'RECONNECT_REQUIRED' });
  });

  it('H-03: after a reconnect, the typed 404 of a set the server lost ends it here and stops the music (RA-22)', async () => {
    const { s, srv, remote, setId } = await playing();
    srv.sets.delete(setId);
    srv.push('connect' as never, undefined); // socket.io's own event
    await flush();
    expect(s().set.phase).not.toBe('playing');
    expect(remote.pauses).toBeGreaterThan(0);
  });

  it('H-03: ending a set left playing that the server lost clears its mark, whatever set_end answered (RA-38)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const srv = new FakeServer();
      const local = new FakeLocal();
      const account = new FakeAccount();
      account.current = { id: 'uA', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
      const { setId } = await playing({ srv, local, account });
      const next = await app({ srv, local, account });
      expect(next.s().orphanSet).toBe(setId);
      srv.sets.delete(setId);
      srv.endRefuse = 'RATE_LIMITED';
      await next.s().endOrphan();
      expect([next.s().orphanSet, next.s().toast?.key, local.getItem(setKey('uA'))]).toEqual([null, 'play.endedOther', null]);
    } finally { warn.mockRestore(); }
  });
});

it('MB-608: a 200 that is not JSON (a captive portal) is told apart from no connection', async () => {
  const at = (fetchImpl: unknown) => restHttpPort(new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl: fetchImpl as typeof fetch }));
  const portal = at(async () => ({ status: 200, ok: true, json: async () => JSON.parse('<html>') }));
  expect(await portal.request('GET', '/api/learned')).toMatchObject({ ok: false, malformed: true });
  const dead = await at(async () => { throw new TypeError('Network request failed'); }).request('GET', '/api/learned');
  expect([dead.ok, 'malformed' in dead]).toEqual([false, false]);
});
