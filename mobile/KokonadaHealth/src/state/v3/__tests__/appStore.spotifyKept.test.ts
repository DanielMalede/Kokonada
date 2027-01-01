// MB-811, MB-823 (BE-865, BE-888): a disconnect pressed with no connection says how long ago that was, so a link another phone made
// after it stays, whatever this phone's clock says; and "revoked" is the server's word, which a failed build never turns into another one.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { hold } from './__fixtures__/hold';
import { pendingKey } from '../accountKeys';

const tick = async (n = 12) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function start() {
  const srv = new FakeServer();
  const device = new FakeDevice();
  const local = new FakeLocal();
  const h = await accountHarness({ srv, device, local, signedIn: 'uA' });
  await tick();
  device.spServerNow = () => h.account.clock;
  const line = (on: boolean) => { srv.online = on; device.online = on; h.s().setOnline(on); };
  return { h, srv, device, local, line };
}
/** Pressed with no connection; an hour later another phone links, and the line comes back. */
async function keptElsewhere() {
  const e = await start();
  e.line(false);
  await e.h.s().spotifyDisconnect();
  e.h.s().clearToast(e.h.s().toast!.id);
  e.h.account.clock += 3_600_000;
  e.device.spLinkedAt = e.h.account.clock;
  e.h.account.clock += 60_000;
  return e;
}

it('the owed disconnect says how long ago it was pressed', async () => {
  const e = await start();
  e.line(false);
  await e.h.s().spotifyDisconnect();
  e.h.account.clock += 3_600_000;
  e.line(true); await tick();
  expect(e.device.spDisconnectAgo).toEqual([3_600_000]);
  expect([e.h.s().device.spotify, e.h.s().toast?.key]).toEqual(['not_connected', 'back.spotifyDone']);
});

it('a link another phone made after the press stays: the status is asked again, "connected" is shown, and nobody is told of a disconnect', async () => {
  const e = await keptElsewhere();
  const said: string[] = [];
  e.h.store.subscribe((s) => { if (s.toast) said.push(s.toast.key); });
  e.device.spCalls = [];
  e.line(true); await tick();
  expect(e.device.spDisconnectAgo).toEqual([3_660_000]);
  expect(e.device.spCalls.lastIndexOf('status')).toBeGreaterThan(e.device.spCalls.indexOf('disconnect'));
  const s = e.h.s();
  expect([s.device.spotify, s.device.spotifyRecent, s.spotifyOwed, e.device.sp.status]).toEqual(['connected', false, null, 'connected']);
  expect(e.local.disk.has(pendingKey('uA'))).toBe(false);
  expect(said.filter((k) => k === 'back.spotifyDone' || k.startsWith('spoff.'))).toEqual([]);
  await e.h.s().flushPending();
  expect(e.device.spDisconnectAgo).toHaveLength(1);
});

it('the link was kept and the status cannot be read: the server just said a link stands, so it is "connected"', async () => {
  const e = await keptElsewhere();
  e.device.statusFails = true;
  e.line(true); await tick();
  expect([e.h.s().device.spotify, e.h.s().spotifyOwed]).toEqual(['connected', null]);
});

it('kept, and Spotify refused that link since: the status says revoked, and so does the phone', async () => {
  const e = await keptElsewhere();
  e.device.sp.status = 'revoked';
  e.device.sp.recentlyDisconnected = true;
  e.line(true); await tick();
  expect([e.h.s().device.spotify, e.h.s().device.spotifyRecent]).toEqual(['revoked', true]);
});

it('pressing connect while it waits: the kept link is the connection, and Spotify is not asked to approve a second one', async () => {
  const e = await start();
  e.device.sp.disconnectResult = 'queued';
  await e.h.s().spotifyDisconnect();
  e.h.account.clock += 60_000;
  e.device.spLinkedAt = e.h.account.clock;
  e.device.sp.disconnectResult = 'done';
  e.h.s().spotifyReconnect();
  await e.h.s().spotifyGo(); await tick();
  const s = e.h.s();
  expect(e.device.spCalls).not.toContain('connect');
  expect([s.device.spotify, s.device.spotifyFlow, s.sheet, s.toast?.key]).toEqual(['connected', 'idle', null, 'spotify.ok']);
});

it('pressed with a connection: sent at once with nothing about its time; unanswered, what is kept is the time of the press, not of the giving up', async () => {
  const e = await start();
  const pressed = e.h.account.clock;
  e.device.sp.disconnectResult = 'queued';
  e.device.onDisconnect = () => { e.h.account.clock += 30_000; }; // the wait for an answer that never came
  await e.h.s().spotifyDisconnect();
  expect(e.device.spDisconnectAgo).toEqual([undefined]);
  expect(Date.parse(e.h.s().spotifyOwed!)).toBe(pressed);
});

it('MB-823: a phone clock five minutes behind does not undo a disconnect pressed after the link', async () => {
  const e = await start();
  e.device.spServerNow = () => e.h.account.clock + 300_000;
  e.device.spLinkedAt = e.device.spServerNow();
  e.h.account.clock += 10_000;
  e.line(false);
  await e.h.s().spotifyDisconnect();
  e.h.account.clock += 60_000;
  e.line(true); await tick();
  expect([e.h.s().device.spotify, e.device.sp.status, e.h.s().spotifyOwed]).toEqual(['not_connected', 'not_connected', null]);
});

it('MB-823: a phone clock moved back meanwhile never says the press is still to come', async () => {
  const e = await start();
  e.line(false);
  await e.h.s().spotifyDisconnect();
  e.h.account.clock -= 500;
  e.line(true); await tick();
  await e.h.s().flushPending();
  expect(e.device.spDisconnectAgo).toEqual([0]);
});

describe('MB-822: a disconnect on its way when the app is closed', () => {
  it('is on the phone before it is sent, and the next start sends it', async () => {
    const e = await start();
    hold(e.device.spotify, 'disconnect'); // it never reached the server
    void e.h.s().spotifyDisconnect(); await tick();
    expect(e.h.s().spotifyOwed).toBeNull(); // nothing is said as done, and the page does not call it waiting
    expect(e.local.disk.get(pendingKey('uA'))).toContain('spotifyOwed');
    e.h.s().dispose();
    const device = new FakeDevice(); // the same account at the server, still linked
    const next = await accountHarness({ srv: e.srv, device, local: e.local, signedIn: 'uA' });
    await tick();
    expect(device.spCalls).toContain('disconnect');
    expect([device.sp.status, next.s().device.spotify, next.s().spotifyOwed]).toEqual(['not_connected', 'not_connected', null]);
  });

  it.each(['done', 'failed'] as const)('answered "%s", nothing of it stays', async (answer) => {
    const e = await start();
    e.device.sp.disconnectResult = answer;
    expect(await e.h.s().spotifyDisconnect()).toBe(answer);
    expect([e.local.disk.has(pendingKey('uA')), e.h.s().spotifyOwed]).toEqual([false, null]);
  });
});

describe('revoked', () => {
  const failing = async (e: Awaited<ReturnType<typeof start>>, reason: string) => {
    e.srv.dropResult = true;
    e.h.s().tapPlate({ x: 0.3, y: 0.2 });
    void e.h.s().makeSet(); await tick();
    e.srv.push('playlist_error', { reqId: e.h.s().set.reqId, reason });
    await tick();
  };

  it.each(['TOKEN_REFRESH_FAILED', 'NO_PLAYABLE_PROVIDER'])('a build that failed with %s because Spotify refused the grant: the status is asked, and it is "revoked"', async (reason) => {
    const e = await start();
    e.device.sp.status = 'revoked';
    e.device.sp.recentlyDisconnected = true;
    await failing(e, reason);
    expect([e.h.s().set.failure, e.h.s().device.spotify, e.h.s().device.spotifyRecent]).toEqual(['no_provider', 'revoked', true]);
    await e.h.s().spotifyWake();
    expect([e.h.s().sheet, e.h.player.connects]).toEqual([{ kind: 'spreconn' }, []]);
  });

  it('an expired token stays "expired": the server\'s "connected" does not hide what the build found', async () => {
    const e = await start();
    await failing(e, 'TOKEN_REFRESH_FAILED');
    expect(e.h.s().device.spotify).toBe('expired');
  });

  it('the first run and a start lead to connecting, and a new link ends it', async () => {
    const e = await start();
    e.device.sp.status = 'revoked';
    await e.h.s().loadDevice();
    e.h.s().onbFinish();
    expect(e.h.s().screen).toBe('connect');
    e.h.s().spotifyOpen();
    expect(e.h.s().sheet).toEqual({ kind: 'spotify' }); // already erased: nothing left to say before the link
    await e.h.s().spotifyGo(); await tick();
    expect([e.h.s().device.spotify, e.h.s().sheet]).toEqual(['connected', null]);
  });
});
