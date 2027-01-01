// UI-820: the services the mount builds carry the version gate, signed in or not, over the phone's encrypted store: a build
// the server no longer accepts shows its screen at the sign-in too, and what the phone remembers is read from that store.
import { UPDATE_KEY } from '../versionGate';

const mockSocket = { on: jest.fn(), off: jest.fn(), emit: jest.fn(), emitWithAck: jest.fn(), connect: jest.fn(), disconnect: jest.fn() };
jest.mock('../../auth/session', () => ({
  authSession: { getAccessToken: () => 'tok', getSessionUid: () => 'u1', refresh: async () => 'tok', hasSession: () => true, refreshHold: () => null, sessionEpoch: () => 1 },
}));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: () => mockSocket }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: {
    configure: jest.fn(), isSpotifyInstalled: jest.fn(async () => true), isConnected: jest.fn(async () => false), authorize: jest.fn(), connect: jest.fn(),
    playUri: jest.fn(), getPlayerState: jest.fn(), pause: jest.fn(), resume: jest.fn(), onPlayerStateChanged: jest.fn(() => () => undefined),
  },
}));

import { productionServices, signedOutServices } from '../productionServices';

const kept = new Map<string, string>([[UPDATE_KEY, JSON.stringify({ b: 9, n: '1.9.0' })]]);
const secure = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); return true; }, removeItem: (k: string) => { kept.delete(k); } };

describe('the version gate is part of the phone side', () => {
  it('a signed-in build has it, reading the encrypted store', () => {
    const s = productionServices(undefined, { secure: () => secure })!;
    expect(s.version).toBeDefined();
    expect(s.version!.remembered()).toEqual({ need: '1.9.0', have: '1.0' });
  });

  it('a signed-out build has it too', () => {
    const s = signedOutServices({ secure: () => secure });
    expect(s.version).toBeDefined();
    expect(s.version!.remembered()).toEqual({ need: '1.9.0', have: '1.0' });
  });

  it('before the encrypted store is open it is the in-memory one: nothing is remembered, nothing blocks', () => {
    jest.isolateModules(() => {
      const out = (require('../productionServices') as typeof import('../productionServices')).signedOutServices({ secure: () => null });
      expect(out.version!.remembered()).toBeNull();
    });
  });
});
