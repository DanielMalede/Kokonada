// The production factory: no session → null (the v2 flow signs in); a session → the v3 socket opened with that
// token, and the grant the mount site passes in mapped to its grantId (null when the server's answer carries none).
// The mount site owns the consentApi import, as grantConsent(grantProvenance()) (MB-062's guard).
const mockSocket = { on: jest.fn(), off: jest.fn(), emit: jest.fn(), emitWithAck: jest.fn(), connect: jest.fn(), disconnect: jest.fn() };
const mockCreate = jest.fn((_token: string) => mockSocket);
let mockToken: string | null = null;
let mockUid: string | null = null;
let mockReader: (() => string | null) | null = null;
const mockGrant = jest.fn();

jest.mock('../../auth/session', () => ({ authSession: { getAccessToken: () => mockToken, getSessionUid: () => mockUid } }));
// The socket reads its token at every handshake (RA-6): the mock records what the first handshake would carry.
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: () => string | null) => { mockReader = t; return mockCreate(t() as string); } }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: { playUri: jest.fn(), pause: jest.fn(), resume: jest.fn(), onPlayerStateChanged: jest.fn(() => () => undefined) },
}));

import { productionServices } from '../productionServices';

describe('productionServices', () => {
  beforeEach(() => { mockCreate.mockClear(); mockSocket.connect.mockClear(); mockGrant.mockReset(); });

  it('no session: null, and no socket is opened', () => {
    mockToken = null;
    expect(productionServices()).toBeNull();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('a session: the v3 socket is built with its token and connected', () => {
    mockToken = 'tok';
    const s = productionServices();
    expect(s).not.toBeNull();
    expect(mockCreate).toHaveBeenCalledWith('tok');
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);
  });

  it('close() disconnects the socket it opened (the mount closes the old services when the sign-in changes)', () => {
    mockToken = 'tok';
    mockSocket.disconnect.mockClear();
    const s = productionServices()!;
    expect(mockSocket.disconnect).not.toHaveBeenCalled();
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('SEC-378-1: after close() nothing more reaches that socket (a set_start is refused locally) and close is once', async () => {
    mockToken = 'tok';
    mockSocket.disconnect.mockClear();
    mockSocket.emit.mockClear();
    mockSocket.emitWithAck.mockClear();
    const s = productionServices()!;
    s.close();
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    const r = await s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    expect(r.ack).toEqual({ ok: false, code: 'DISCONNECTED' });
    s.set.playback('s1', 'paused', 't');
    expect(mockSocket.emitWithAck).not.toHaveBeenCalled();
    expect(mockSocket.emit).not.toHaveBeenCalled();
  });

  it('SEC-378-5: the settings and the local store go to the encrypted store it is given, else memory only', () => {
    mockToken = 'tok';
    const kept = new Map<string, string>();
    const secure = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); return true; }, removeItem: (k: string) => { kept.delete(k); } };
    const s = productionServices(undefined, { secure: () => secure })!;
    s.local!.setItem('pebble.onb.seen', '1');
    expect(kept.get('pebble.onb.seen')).toBe('1');
    expect(productionServices()!.local!.getItem('pebble.onb.seen')).toBeNull();
  });

  // SEC-378-10: the handshake token belongs to the account the socket was opened for.
  it("SEC-378-10: opened as A, a session of B is never authenticated on A's socket, and the socket closes", async () => {
    mockToken = 'tokA'; mockUid = 'uA';
    mockSocket.disconnect.mockClear();
    const s = productionServices()!;
    expect(mockReader!()).toBe('tokA'); // A's own refreshed token is still read at every handshake
    mockToken = 'tokA2';
    expect(mockReader!()).toBe('tokA2');
    mockToken = 'tokB'; mockUid = 'uB'; // the account switched
    expect(mockReader!()).not.toBe('tokB');
    expect(mockReader!()).toBeNull();
    await Promise.resolve();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    s.close();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1); // closed once
  });

  it('SEC-378-10: after the session is cleared the socket carries no token (no fallback to the first one) and closes', async () => {
    mockToken = 'tokA'; mockUid = 'uA';
    mockSocket.disconnect.mockClear();
    productionServices();
    mockToken = null; mockUid = null;
    expect(mockReader!()).toBeNull();
    await Promise.resolve();
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('the grant passed in maps to its grantId, and to null when there is none or it failed', async () => {
    mockToken = 'tok';
    const s = productionServices(() => mockGrant())!;
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true, grantId: 'g1' } });
    expect(await s.grantConsent!()).toBe('g1');
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true } });
    expect(await s.grantConsent!()).toBeNull();
    mockGrant.mockResolvedValueOnce({ ok: false, error: 'x' });
    expect(await s.grantConsent!()).toBeNull();
    expect(mockGrant).toHaveBeenCalledTimes(3);
  });

  it('no grant passed in: the services carry no grant, so consent is never given without its provenance', () => {
    mockToken = 'tok';
    expect(productionServices()!.grantConsent).toBeUndefined();
  });

  it('does not import the consent API itself (the mount site wraps it with its provenance)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../productionServices.ts'), 'utf8') as string;
    expect(src).not.toMatch(/from\s*['"][^'"]*consentApi['"]/);
  });
});
