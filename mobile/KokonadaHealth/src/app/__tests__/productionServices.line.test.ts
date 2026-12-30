// MB-1010: the production socket is told of the front, the network and the set, and stops being kept at close().
const mockKept: any[] = [];
const mockStop = jest.fn();
jest.mock('../../net/lineKeeper', () => ({ keepLine: (socket: unknown, world: unknown) => { mockKept.push({ socket, world }); return mockStop; } }));
import { FakeSocketServer, type FakeSocket } from '../../testing/socket';

const mockWorld: { make: (t: () => string | null) => unknown } = { make: () => null };
jest.mock('../../auth/session', () => ({
  authSession: { getAccessToken: () => 'tok', getSessionUid: () => 'u-a', refresh: async () => 'tok', hasSession: () => true, refreshHold: () => null, sessionEpoch: () => 1 },
}));
jest.mock('../../net/socketFactory', () => ({ createV3Socket: (t: () => string | null) => mockWorld.make(t) }));
jest.mock('../../net/apiClient', () => ({ apiClient: { get: jest.fn(async () => ({ ok: false })), post: jest.fn(), delete: jest.fn(), send: jest.fn() } }));
jest.mock('../../../modules/spotify-remote/src', () => ({
  SpotifyRemote: { configure: jest.fn(), isSpotifyInstalled: jest.fn(async () => true), isConnected: jest.fn(async () => true), onPlayerStateChanged: jest.fn(() => () => undefined), getPlayerState: jest.fn(async () => ({ trackUri: null, isPaused: true })) },
}));
import { productionServices } from '../productionServices';

it('a set is held from its request until the server took its end; a lost end is still held, a lost start is not', async () => {
  const srv = new FakeSocketServer();
  srv.accept('tok');
  let answer: () => Promise<unknown> = async () => ({ ok: true, setId: 's1' });
  mockWorld.make = (t) => { const sock: FakeSocket = srv.createV3Socket(() => t() ?? ''); return Object.assign(sock, { emitWithAck: () => answer() }); };
  const s = productionServices()!;
  const holds = () => mockKept[0].world.holdsSet() as boolean;
  const start = () => s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
  const lost = async () => { throw new Error('closed'); };
  srv.flush();
  expect(holds()).toBe(false);
  await start();
  expect(holds()).toBe(true);
  answer = lost;
  await s.set.end('s1', 'user_stopped');
  expect(holds()).toBe(true);
  answer = async () => ({ ok: false, code: 'SET_NOT_PLAYING' });
  await s.set.end('s1', 'user_stopped');
  expect(holds()).toBe(false);
  answer = lost;
  await start();
  expect(holds()).toBe(false);
  s.close();
  expect(mockStop).toHaveBeenCalledTimes(1);
});
