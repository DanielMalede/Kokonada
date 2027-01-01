// RA-A1 through the production services: the socket renews its token while nothing waits on it, a build's result is never
// cut off by the renewal, and the store is not told that the server is gone for a reconnect of the phone's own making,
// unless the new connection does not come. Over the stateful socket fake; the session mints tokens with real times.
import { FakeSocketServer, type FakeSocket } from '../../testing/socket';

const mockWorld: { make: (t: () => string | null) => unknown; refresh: () => Promise<string | null>; token: string } = {
  make: () => null, refresh: async () => null, token: '',
};
jest.mock('../../auth/session', () => ({
  authSession: {
    getAccessToken: () => mockWorld.token, getSessionUid: () => 'u-a', refresh: () => mockWorld.refresh(),
    hasSession: () => true, refreshHold: () => null, sessionEpoch: () => 1,
  },
}));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: () => string | null) => mockWorld.make(t) }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(async () => ({ ok: false })), post: jest.fn(), delete: jest.fn(), send: jest.fn() } }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: {
    configure: jest.fn(), isSpotifyInstalled: jest.fn(async () => true), isConnected: jest.fn(async () => true), authorize: jest.fn(),
    connect: jest.fn(async () => undefined), playUri: jest.fn(async () => undefined), getPlayerState: jest.fn(async () => ({ trackUri: null, isPaused: true })),
    pause: jest.fn(async () => undefined), resume: jest.fn(async () => undefined), onPlayerStateChanged: jest.fn(() => () => undefined),
  },
}));

import { productionServices } from '../productionServices';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const LEAD_S = 780; // 15 minutes less V3_RENEW_LEAD_MS

function world() {
  jest.useFakeTimers({ now: 1_800_000_000_000 });
  const srv = new FakeSocketServer();
  let n = 0;
  const mint = () => {
    n += 1;
    const iat = Math.floor(Date.now() / 1000);
    const t = `h${n}.${b64({ iat, exp: iat + 900 })}.s`;
    srv.accept(t);
    return t;
  };
  const acks: Array<(a: unknown) => void> = [];
  mockWorld.token = mint();
  mockWorld.refresh = async () => { mockWorld.token = mint(); return mockWorld.token; };
  let sock!: FakeSocket;
  mockWorld.make = (t) => {
    sock = srv.createV3Socket(() => t() ?? '');
    return Object.assign(sock, { emitWithAck: (e: string, p: unknown) => { sock.emit(e, p); return new Promise((r) => { acks.push(r); }); } });
  };
  const s = productionServices()!;
  const line: string[] = [];
  s.set.subscribe({ connected: () => line.push('up'), disconnected: () => line.push('down') });
  srv.flush();
  const pass = async (sec: number, answer = true) => {
    for (let i = 0; i < sec; i++) { await jest.advanceTimersByTimeAsync(1_000); if (answer) srv.flush(); }
  };
  return { srv, s, line, acks, pass };
}

describe('RA-A1: the production socket renews its token', () => {
  let close = () => {};
  afterEach(() => { close(); jest.useRealTimers(); });
  const open = () => { const w = world(); close = () => w.s.close(); return w; };

  it('waits for a build\'s result, then reconnects, and the store hears no drop', async () => {
    const w = open();
    await w.pass(LEAD_S - 10);
    const started = w.s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    await w.pass(1);
    w.acks[0]({ ok: true, setId: 's1' });
    await started;
    await w.pass(30);
    expect(w.srv.handshakes).toHaveLength(1);
    w.srv.send('playlist_ready', { reqId: 1, setId: 's1', plan: {}, tracks: [] });
    await w.pass(5);
    expect(w.srv.handshakes).toHaveLength(2);
    expect(w.srv.refused).toEqual([]);
    expect(w.line).toEqual(['up', 'up']);
  });

  it('a build that is still warming up after 90 s is not cut off either (MB-790)', async () => {
    const w = open();
    await w.pass(LEAD_S - 60);
    const started = w.s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    await w.pass(1);
    w.acks[0]({ ok: true, setId: 's1' });
    await started;
    for (let i = 0; i < 4; i++) { await w.pass(30); w.srv.send('playlist_building', { reqId: 1, code: 'WARMING_UP' }); w.srv.flush(); }
    expect(w.srv.handshakes).toHaveLength(1);
    w.srv.send('playlist_ready', { reqId: 1, setId: 's1', plan: {}, tracks: [] });
    await w.pass(5);
    expect(w.srv.handshakes).toHaveLength(2);
  });

  it('the new connection does not come: the store is told after all', async () => {
    const w = open();
    await w.pass(LEAD_S - 1);
    await w.pass(4, false);
    expect(w.line).toEqual(['up']);
    await w.pass(6, false);
    expect(w.line).toEqual(['up', 'down']);
    await w.pass(1);
    expect(w.line).toEqual(['up', 'down', 'up']);
  });

  it('a real drop is told at once', async () => {
    const w = open();
    w.srv.drop();
    expect(w.line).toEqual(['up', 'down']);
  });
});
