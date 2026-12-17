// The production composition of the v3 services: one v3 socket for the set and the offers, the REST client for
// HTTP, App Remote for the player, and the existing consent grant for H-23. Driven over the stateful fake server
// (its socket stands in for the v3 socket) so the wiring is exercised, not asserted.
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { createAppStore } from '../../state/v3/appStore';
import { composeServices } from '../services';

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

  it('the next-set draft cannot be saved until the REST client sends If-Match (track 6): the edit reports an error', async () => {
    const srv = new FakeServer();
    const fail = async <T,>(): Promise<{ ok: true; data: T } | { ok: false; error: string }> => ({ ok: false, error: 'x' });
    const rest = { get: async <T,>() => ({ ok: true as const, data: srv.nextPlan as unknown as T }), post: fail, delete: fail };
    const store = createAppStore(composeServices({ socket: srv.socket, rest, remote: new Remote(), deviceId: () => 'd1', grant: async () => null }));
    await store.getState().boot();
    expect(await store.getState().editPlan((p) => ({ ...p, persistent: { ...p.persistent, setLenMin: 20 } }))).toBe('error');
    expect(srv.nextPlan.persistent.setLenMin).toBe(40);
  });
});
