// The connection under the store (phone review of 25 Dec 2026: RA-A1, RA-A3, RA-A5, RA-A8). An end the server never got
// is owed and sent again; a build whose connection blinked is made again; a connect that is already over says nothing;
// "open Spotify" never pulls back a person who left. Over the stateful fake server, player and on-phone store.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { endKey, setKey } from '../accountKeys';
import { GEN_OFF_GRACE_MS } from '../../../app/params';
import type { HttpMethod } from '../../../app/ports/http';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const POINT = { x: 0.2, y: 0.3 };
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const drop = (srv: FakeServer) => srv.push('disconnect' as never, 'transport close');
const connect = (srv: FakeServer) => srv.push('connect' as never, undefined);
const sent = (srv: FakeServer, event: string) => srv.log.filter((l) => l.event === event).map((l) => l.payload);

async function playing(local = new FakeLocal(), srv = new FakeServer()) {
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  h.s().tapPlate(POINT);
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, local, setId: h.s().set.setId! };
}

/** backend/app/sockets/index.js: the first packet after the token's end is swallowed and the socket is closed. */
function expireToken(srv: FakeServer) {
  const real = srv.socket.emitWithAck;
  srv.socket.emitWithAck = async (event: string) => {
    srv.socket.emitWithAck = real;
    srv.log.push({ event: `lost ${event}`, payload: null });
    drop(srv);
    throw new Error('socket has been disconnected');
  };
}

/** Another set, as the person asks for one from the end screen. */
async function anotherSet(h: Harness) {
  h.s().newSet();
  h.s().tapPlate(POINT);
  await h.s().makeSet();
  await flush();
}

describe('RA-A1: an end the server never got', () => {
  it('lost with the expired token: after the reconnect the set is ended there, the fit question comes, and the next set plays', async () => {
    const h = await playing();
    expireToken(h.srv);
    await h.s().endSet('user_stopped');
    expect([h.s().set.phase, h.s().set.end?.fitAsk, h.srv.sets.get(h.setId)!.status]).toEqual(['ended', false, 'playing']);
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_end')).toEqual([{ v: 3, setId: h.setId, reason: 'user_stopped', at: new Date(h.account.clock).toISOString() }]);
    expect(h.srv.sets.get(h.setId)!.status).toBe('ended');
    expect(h.s().set.end?.fitAsk).toBe(true);
    expect([h.local.getItem(endKey('uA')), h.local.getItem(setKey('uA'))]).toEqual([null, null]);
    await anotherSet(h);
    expect(h.s().set.phase).toBe('playing');
  });

  it('the app was killed before the line came back: the next start sends it, with nothing for the person to press', async () => {
    const h = await playing();
    h.srv.online = false;
    drop(h.srv);
    await h.s().endSet('completed');
    h.s().dispose();
    h.srv.online = true;
    const next = await accountHarness({ srv: h.srv, local: h.local, signedIn: 'uA' });
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_end').pop()).toEqual({ v: 3, setId: h.setId, reason: 'completed', at: new Date(h.account.clock).toISOString() });
    expect(h.srv.sets.get(h.setId)!.status).toBe('ended');
    expect([next.s().orphanSet, h.local.getItem(endKey('uA')), h.local.getItem(setKey('uA'))]).toEqual([null, null, null]);
  });

  it('refused by a busy server on a line that stays up: the next build ends it first, then starts', async () => {
    const h = await playing();
    h.srv.endRefuse = 'SERVER_ERROR';
    await h.s().endSet('user_stopped');
    expect(h.local.getItem(endKey('uA'))).toContain(h.setId);
    h.srv.endRefuse = null;
    await anotherSet(h);
    expect(h.s().set.phase).toBe('playing');
    expect(h.srv.sets.get(h.setId)!.status).toBe('ended');
  });

  it('an end the server took is not sent again, and one it has no set for is not owed', async () => {
    const h = await playing();
    await h.s().endSet('user_stopped');
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_end')).toHaveLength(1);
    await anotherSet(h);
    h.srv.sets.delete(h.s().set.setId!);
    await h.s().endSet('user_stopped');
    expect(h.local.getItem(endKey('uA'))).toBeNull();
  });

  it('belongs to its account: another person on this phone never sends it', async () => {
    const h = await playing();
    h.srv.online = false;
    await h.s().endSet('user_stopped');
    h.s().dispose();
    h.srv.online = true;
    const ends = sent(h.srv, 'set_end').length;
    await accountHarness({ srv: h.srv, local: h.local, signedIn: 'uB' });
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_end')).toHaveLength(ends);
    expect(h.local.getItem(endKey('uA'))).toContain(h.setId);
  });

  it('no room on the phone: it is still owed for this run', async () => {
    const h = await playing();
    h.local.full = true;
    expireToken(h.srv);
    await h.s().endSet('user_stopped');
    connect(h.srv);
    await flush();
    expect(h.srv.sets.get(h.setId)!.status).toBe('ended');
  });
});

describe('RA-A1: a boundary and a playback report lost the same way', () => {
  it('after the reconnect the server is told the song and the pause it missed, and a boundary it has is not repeated', async () => {
    const h = await playing();
    expireToken(h.srv);
    await h.s().next();
    await flush();
    expect(h.srv.sets.get(h.setId)!.trackIndex).toBe(0);
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_boundary')).toEqual([{ v: 3, setId: h.setId, toIndex: 1, cause: 'natural', trackId: 't2' }]);
    expect(h.srv.sets.get(h.setId)!.trackIndex).toBe(1);
    expect(sent(h.srv, 'set_playback').pop()).toMatchObject({ setId: h.setId, state: 'playing' });
    await h.s().pause();
    drop(h.srv);
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_boundary')).toHaveLength(1);
    expect(sent(h.srv, 'set_playback').pop()).toMatchObject({ setId: h.setId, state: 'paused' });
    h.s().dispose();
  });
});

describe('RA-A3: a set that became ready during a short drop', () => {
  it('the build is made again once the line is back, and the set plays by itself', async () => {
    const h = await accountHarness({ signedIn: 'uA' });
    h.srv.dropResult = true; // playlist_ready goes to a socket that is gone
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    drop(h.srv);
    expect(h.s().set.phase).toBe('building');
    h.srv.dropResult = false;
    connect(h.srv);
    await flush();
    expect(sent(h.srv, 'set_start')).toHaveLength(2);
    expect([h.s().set.phase, h.s().screen, h.s().genReady]).toEqual(['playing', 'playing', false]);
  });

  it('a drop that lasts is said: the build failed as offline after the grace, and is made again on the reconnect', async () => {
    jest.useFakeTimers();
    try {
      const h = await accountHarness({ signedIn: 'uA' });
      h.srv.dropResult = true;
      h.s().tapPlate(POINT);
      await h.s().makeSet();
      drop(h.srv);
      await jest.advanceTimersByTimeAsync(GEN_OFF_GRACE_MS - 1_000);
      expect(h.s().set.phase).toBe('building');
      await jest.advanceTimersByTimeAsync(2_000);
      expect([h.s().set.phase, h.s().set.failure]).toEqual(['failed', 'offline']);
      h.srv.dropResult = false;
      connect(h.srv);
      await jest.advanceTimersByTimeAsync(100);
      expect([h.s().set.phase, h.s().genReady]).toEqual(['ready', true]); // it waits for the press, as it said it would
      h.s().dispose();
    } finally { jest.useRealTimers(); }
  });

  it('a build the server took on this very line is left alone', async () => {
    const h = await accountHarness({ signedIn: 'uA' });
    let release!: () => void;
    h.srv.holdAck.set('set_start', new Promise<void>((r) => { release = r; }));
    h.srv.dropResult = true;
    h.s().tapPlate(POINT);
    const made = h.s().makeSet(); // held by socket.io until the first connect, then acked on it
    connect(h.srv);
    release();
    await made;
    await flush();
    expect(sent(h.srv, 'set_start')).toHaveLength(1);
    expect(h.s().set.phase).toBe('building');
    h.s().dispose();
  });
});

describe('RA-A5: a connect that is already over', () => {
  it('the line drops again while the set is being read: the server is still down, until a connect that holds', async () => {
    const h = await playing();
    const real = h.srv.http.request.bind(h.srv.http);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    h.srv.http.request = (async (method: HttpMethod, path: string, body?: unknown, hd?: Record<string, string>) => {
      if (path.startsWith('/api/sets/')) await gate;
      return real(method, path, body, hd);
    }) as typeof h.srv.http.request;
    drop(h.srv);
    connect(h.srv);
    drop(h.srv);
    release();
    await flush();
    expect(h.s().serverDown).toBe(true);
    connect(h.srv);
    await flush();
    expect(h.s().serverDown).toBe(false);
  });
});

describe('RA-A8: "open Spotify" after the person left', () => {
  async function waking() {
    const h = await accountHarness({ signedIn: 'uA' });
    h.player.link = 'needs_sign_in';
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    expect(h.s().set.failure).toBe('no_provider');
    let open!: () => void;
    h.player.connectGate = new Promise<void>((r) => { open = r; });
    const woke = h.s().spotifyWake();
    return { ...h, open, woke, starts: sent(h.srv, 'set_start').length };
  }

  it('back to the board while Spotify wakes: nothing starts and nobody is moved', async () => {
    const h = await waking();
    h.s().backToBoard();
    h.open();
    await h.woke;
    await flush();
    expect(sent(h.srv, 'set_start')).toHaveLength(h.starts);
    expect([h.s().screen, h.s().set.phase, h.s().spotifyWaking]).toEqual(['session', 'idle', false]);
  });

  it('still on the failed set: it is made again and plays', async () => {
    const h = await waking();
    h.open();
    await h.woke;
    await flush();
    expect(h.s().set.phase).toBe('playing');
  });
});
