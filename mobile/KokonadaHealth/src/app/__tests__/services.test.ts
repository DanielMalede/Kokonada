// The production composition of the v3 services: one v3 socket for the set and the offers, the REST client for
// HTTP, App Remote for the player, and the existing consent grant for H-23. Driven over the stateful fake server
// (its socket stands in for the v3 socket) so the wiring is exercised, not asserted.
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { createAppStore } from '../../state/v3/appStore';
import { composeServices, restHttpPort } from '../services';
import { ApiClient } from '../../net/apiClient';

type Sent = { method: string; path: string; headers: Record<string, string>; body: unknown };

/** The app's real REST client, its fetch answered by the stateful fake server's routes (headers and all). */
function realRest(srv: FakeServer) {
  const sent: Sent[] = [];
  const fetchImpl = (async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const path = url.replace('http://test', '');
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    sent.push({ method: init.method, path, headers: init.headers, body });
    const r = await srv.http.request<unknown>(init.method as never, path, body, init.headers);
    const status = r.status ?? (r.ok ? 200 : 500);
    const payload = r.ok ? r.data : { code: r.code };
    return { status, ok: status >= 200 && status < 300, json: async () => payload } as unknown as Response;
  }) as unknown as typeof fetch;
  const rest = new ApiClient({ baseUrl: 'http://test', getAccessToken: () => 'tok', refresh: async () => null, fetchImpl });
  return { rest, sent };
}

class Remote {
  played: string[] = [];
  private cb: ((s: any) => void) | null = null;
  async playUri(u: string) { this.played.push(u); this.cb?.({ trackUri: u, isPaused: false, positionMs: 0, durationMs: 1000 }); }
  async pause() {}
  async resume() {}
  onPlayerStateChanged(cb: (s: any) => void) { this.cb = cb; return () => { this.cb = null; }; }
}

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };

describe('composeServices', () => {
  it('a set built over the composed services plays through App Remote and is acknowledged on the socket', async () => {
    const srv = new FakeServer();
    const remote = new Remote();
    const rest = {
      get: async (p: string) => { const r = await srv.http.request<any>('GET', p); return r.ok ? { ok: true as const, data: r.data } : { ok: false as const, error: 'x' }; },
      post: async (p: string, b?: unknown) => { const r = await srv.http.request<any>('POST', p, b); return r.ok ? { ok: true as const, data: r.data } : { ok: false as const, error: 'x' }; },
      delete: async (p: string) => { const r = await srv.http.request<any>('DELETE', p); return r.ok ? { ok: true as const, data: r.data } : { ok: false as const, error: 'x' }; },
      send: async (m: 'GET' | 'POST' | 'PUT' | 'DELETE', p: string, o: { body?: unknown; headers?: Record<string, string> }) => {
        const r = await srv.http.request<any>(m, p, o.body, o.headers);
        return r.ok ? { ok: true as const, data: r.data } : { ok: false as const, error: 'x' };
      },
    };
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
