// MB-1010: what the v3 socket does while the server is away. Over the REAL socket.io-client (its Manager, its backoff, its timers on
// the stepped clock); only the transport is the test's: it refuses every connection, as a server that is being deployed does.
const mockBuilt: any[] = [];
const mockOpens: number[] = [];
jest.mock('socket.io-client', () => {
  const actual = jest.requireActual('socket.io-client');
  const { Transport } = jest.requireActual('engine.io-client');
  class Dead extends Transport {
    get name() { return 'polling'; }
    doOpen() { mockOpens.push(Date.now()); setTimeout(() => (this as any).onError('refused', new Error('ECONNREFUSED')), 5); }
    doClose() {}
    write() {}
  }
  return { ...actual, io: (url: string, opts: object) => { const s = actual.io(url, { ...opts, transports: [Dead], forceNew: true }); mockBuilt.push(s); return s; } };
});

import { createV3Socket } from '../socketFactory';
import { keepLine } from '../lineKeeper';

const SEC = 1_000;
const tick = (ms: number) => jest.advanceTimersByTimeAsync(ms);
let stop = () => {};

function world(set = false) {
  const w = { front: (_: boolean) => {}, net: (_: boolean) => {}, set };
  const socket = createV3Socket(() => 'tok');
  stop = keepLine(socket, {
    foreground: (cb) => { w.front = cb; return () => { w.front = () => {}; }; },
    connectivity: (cb) => { w.net = cb; return () => { w.net = () => {}; }; },
    holdsSet: () => w.set,
  });
  socket.connect();
  return { ...w, w, socket };
}
// The jitter's source, the same in every run.
beforeEach(() => {
  jest.useFakeTimers({ now: 0 });
  mockOpens.length = 0;
  let seed = 7;
  jest.spyOn(Math, 'random').mockImplementation(() => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
});
afterEach(() => { jest.restoreAllMocks(); stop(); for (const s of mockBuilt.splice(0)) s.disconnect(); jest.useRealTimers(); });

it('in front it never gives up: the waits grow, with jitter, and none is longer than 30 s', async () => {
  world();
  await tick(20 * 60 * SEC);
  const waits = mockOpens.slice(1).map((t, i) => t - mockOpens[i]);
  expect(waits.length).toBeGreaterThan(35);
  expect(Math.max(...waits)).toBeLessThanOrEqual(30 * SEC + 50);
  expect(waits[0]).toBeLessThan(2 * SEC);
  expect(Math.min(...waits.slice(8))).toBeGreaterThan(10 * SEC); // calm by then
});

it.each(['the app comes to the front', 'the network returns'])('%s: one try at once, not at the end of the wait', async (how) => {
  const { w } = world();
  if (how === 'the network returns') w.net(false);
  await tick(5 * 60 * SEC);
  await tick(1);
  const before = mockOpens.length;
  if (how === 'the network returns') w.net(true); else w.front(true);
  await tick(2);
  expect(mockOpens.length).toBe(before + 1);
  // A second word of the same return does not start another while that one is out.
  w.front(true);
  await tick(2);
  expect(mockOpens.length).toBe(before + 1);
});

it('behind another app with no set: nothing is tried; back in front it is', async () => {
  const { w } = world();
  await tick(60 * SEC);
  w.front(false);
  await tick(10);
  const before = mockOpens.length;
  await tick(30 * 60 * SEC);
  w.net(false);
  w.net(true);
  await tick(60 * SEC);
  expect(mockOpens.length).toBe(before);
  w.front(true);
  await tick(2);
  expect(mockOpens.length).toBe(before + 1);
  await tick(5 * 60 * SEC);
  expect(mockOpens.length).toBeGreaterThan(before + 5);
});

it('behind another app with a set: it goes on, and rests once the set is over', async () => {
  const { w } = world(true);
  w.front(false);
  await tick(5 * 60 * SEC);
  const before = mockOpens.length;
  expect(before).toBeGreaterThan(8);
  w.set = false;
  await tick(31 * SEC);
  const rested = mockOpens.length;
  await tick(30 * 60 * SEC);
  expect(mockOpens.length).toBe(rested);
});

it('stopped, it touches the socket no more', async () => {
  const { w, socket } = world();
  await tick(60 * SEC);
  stop();
  socket.disconnect();
  const before = mockOpens.length;
  w.front(true);
  w.net(false);
  w.net(true);
  await tick(5 * 60 * SEC);
  expect(mockOpens.length).toBe(before);
});

it('stopped by an earlier listener of the same return to the front: a line at rest is not opened once more', async () => {
  const fronts: Array<(active: boolean) => void> = [];
  const socket = createV3Socket(() => 'tok');
  fronts.push((active) => { if (active) { stop(); socket.disconnect(); } });
  stop = keepLine(socket, {
    foreground: (cb) => { fronts.push(cb); return () => undefined; }, // the event is already on its way to every listener
    connectivity: () => () => undefined,
    holdsSet: () => false,
  });
  socket.connect();
  await tick(60 * SEC);
  fronts.forEach((cb) => cb(false));
  await tick(10);
  const before = mockOpens.length;
  fronts.forEach((cb) => cb(true));
  await tick(60 * SEC);
  expect([mockOpens.length, socket.active]).toEqual([before, false]);
});
