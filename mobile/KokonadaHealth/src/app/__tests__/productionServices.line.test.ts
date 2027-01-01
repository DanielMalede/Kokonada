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

describe('what ends the holding (RA-5)', () => {
  const setup = async () => {
    mockKept.length = 0;
    const srv = new FakeSocketServer();
    srv.accept('tok');
    const w = { answer: (async () => ({ ok: true, setId: 's1' })) as () => Promise<unknown> };
    mockWorld.make = (t) => { const sock: FakeSocket = srv.createV3Socket(() => t() ?? ''); return Object.assign(sock, { emitWithAck: () => w.answer() }); };
    const s = productionServices()!;
    srv.flush();
    const start = () => s.set.start({ source: { kind: 'next' }, planVersion: 1, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' });
    await start();
    const holds = () => mockKept[0].world.holdsSet() as boolean;
    expect(holds()).toBe(true);
    return { s, w, start, holds };
  };

  it('an end the server refused for now is still owed', async () => {
    const { s, w, holds } = await setup();
    w.answer = async () => ({ ok: false, code: 'RATE_LIMITED' });
    await s.set.end('s1', 'user_stopped');
    expect(holds()).toBe(true);
    w.answer = async () => ({ ok: true, momentId: 'm', fitAsk: false });
    await s.set.end('s1', 'user_stopped');
    expect(holds()).toBe(false);
  });

  it('the late answer to an older set\'s end does not let go of the new one', async () => {
    const { s, w, start, holds } = await setup();
    let late!: (a: unknown) => void;
    w.answer = () => new Promise((r) => { late = r; });
    const end = s.set.end('s1', 'user_stopped');
    w.answer = async () => ({ ok: true, setId: 's2' });
    await start();
    late({ ok: true, momentId: 'm', fitAsk: false });
    await end;
    expect(holds()).toBe(true);
  });

  it('its music did not start: there is no set to reach for; the answer of a play that a newer one replaced says nothing', async () => {
    const { s, start, holds } = await setup();
    await s.player.play([]);
    expect(holds()).toBe(false);
    await start();
    const older = s.player.play([]);
    const newer = s.player.play(['spotify:track:a']);
    await older;
    expect(holds()).toBe(true);
    expect([await newer, holds()]).toEqual([false, false]);
    s.player.release!({ now: true }); // or its closing would still be waiting when the test is over
    await new Promise((r) => setTimeout(r, 50));
    s.close();
  });
});
