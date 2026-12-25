// The production adapters behind the v3 ports. The socket is the REAL socket.io-client (autoConnect off, so
// nothing touches the network): the handshake declares wire 3 (socket.md), and an ack with no answer settles as
// CLIENT_TIMEOUT through socket.io's own timeout. Every call of the HTTP adapter goes through the
// app's REST client's send(): the one that carries If-Match and Idempotency-Key and keeps the server's typed code.
const mockBuilt: any[] = [];
jest.mock('socket.io-client', () => {
  const actual = jest.requireActual('socket.io-client');
  return { ...actual, io: (...args: any[]) => { const s = actual.io(...args); mockBuilt.push(s); return s; } };
});

import { createV3Socket } from '../../../net/socketFactory';
import { sendAcked } from '../../../net/setClient';
import { restHttpPort } from '../../../app/services';

describe('createV3Socket', () => {
  afterEach(() => { for (const s of mockBuilt.splice(0)) s.disconnect(); });

  it('declares wire 3 with the token in the handshake and does not connect by itself', () => {
    createV3Socket(() => 'tok');
    const raw = mockBuilt[0];
    let handshake: unknown;
    raw.auth((a: unknown) => { handshake = a; }); // read at every handshake (RA-6)
    expect(handshake).toEqual({ token: 'tok', wire: 3 });
    expect(raw.connected).toBe(false);
  });

  it('an ack the server never answers settles as CLIENT_TIMEOUT', async () => {
    jest.useFakeTimers();
    try {
      const sock = createV3Socket(() => 'tok');
      const p = sendAcked(sock, 'set_end', { v: 3, setId: 's1', reason: 'user_stopped' }, 50);
      await jest.advanceTimersByTimeAsync(60);
      await expect(p).resolves.toEqual({ ok: false, code: 'CLIENT_TIMEOUT' });
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('restHttpPort', () => {
  const client = () => {
    const calls: string[] = [];
    const untyped = (m: string) => async (path: string) => { calls.push(`UNTYPED ${m} ${path}`); return { ok: false as const, error: 'the code is lost here' }; };
    const send = async (m: string, path: string, o: { body?: unknown; headers?: Record<string, string> }) => {
      calls.push(`send ${m} ${path} ${JSON.stringify(o.headers ?? {})}${o.body === undefined ? '' : ` ${JSON.stringify(o.body)}`}`);
      return { ok: true as const, data: { m } };
    };
    return { calls, api: { get: untyped('GET'), post: untyped('POST'), delete: untyped('DELETE'), send } };
  };

  it('a plain GET, POST and DELETE go through send() too, so an error keeps its typed code', async () => {
    const c = client();
    const port = restHttpPort(c.api as any);
    expect(await port.request('GET', '/api/plan/next')).toEqual({ ok: true, data: { m: 'GET' } });
    await port.request('POST', '/api/moments', { a: 1 });
    await port.request('DELETE', '/api/moments/m1?forget=true');
    expect(c.calls).toEqual(['send GET /api/plan/next {}', 'send POST /api/moments {} {"a":1}', 'send DELETE /api/moments/m1?forget=true {}']);
  });

  it('a PUT or a call that needs a header goes through send() with its headers, never without them', async () => {
    const c = client();
    const port = restHttpPort(c.api as any);
    expect(await port.request('PUT', '/api/plan/next', {}, { 'If-Match': '3' })).toEqual({ ok: true, data: { m: 'PUT' } });
    expect(await port.request('POST', '/api/learned/reset', {}, { 'Idempotency-Key': 'k' })).toEqual({ ok: true, data: { m: 'POST' } });
    expect(c.calls).toEqual(['send PUT /api/plan/next {"If-Match":"3"} {}', 'send POST /api/learned/reset {"Idempotency-Key":"k"} {}']);
  });

  it('a REST failure keeps its status, its code and the wait the server asked for', async () => {
    const port = restHttpPort({ send: async () => ({ ok: false, status: 503, code: 'X', retryAfterSec: 30, error: 'x' }) } as any);
    expect(await port.request('GET', '/api/x')).toEqual({ ok: false, status: 503, code: 'X', retryAfterSec: 30, error: 'x' });
  });
});
