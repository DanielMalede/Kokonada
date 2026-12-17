// The production factory: no session → null (the v2 flow signs in); a session → the v3 socket opened with that
// token, and the existing grant flow mapped to its grantId (null when the server's answer carries none).
const mockSocket = { on: jest.fn(), off: jest.fn(), emit: jest.fn(), emitWithAck: jest.fn(), connect: jest.fn(), disconnect: jest.fn() };
const mockCreate = jest.fn((_token: string) => mockSocket);
let mockToken: string | null = null;
const mockGrant = jest.fn();

jest.mock('../../auth/session', () => ({ authSession: { getAccessToken: () => mockToken } }));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: string) => mockCreate(t) }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock('../../health/consentApi', () => ({ grantConsent: () => mockGrant() }));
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

  it('the grant maps the existing flow to its grantId, and to null when there is none or it failed', async () => {
    mockToken = 'tok';
    const s = productionServices()!;
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true, grantId: 'g1' } });
    expect(await s.grantConsent!()).toBe('g1');
    mockGrant.mockResolvedValueOnce({ ok: true, data: { granted: true } });
    expect(await s.grantConsent!()).toBeNull();
    mockGrant.mockResolvedValueOnce({ ok: false, error: 'x' });
    expect(await s.grantConsent!()).toBeNull();
  });
});
