// What the v3 store holds belongs to one account and one session (#378 security review SEC-378-1, SEC-378-2;
// the spirit of v2's shadow.sessionEndBridge and shadow.socketReplaceFor): the session's services are closed when it
// ends; an owed consent withdrawal outlives a sign-out, a remote end and an app kill (the encrypted store) and is
// sent only under its own account; what one account left on the phone is never sent under another.
// Over the stateful fake server, account and on-phone store; a "new store" over the same FakeLocal is an app restart.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const withdrawals = (srv: FakeServer) => srv.log.filter((l) => l.event === 'POST /api/consent/withdraw');
const notes = (srv: FakeServer) => srv.log.filter((l) => l.event === 'POST /api/moments');

async function grantedA(local = new FakeLocal(), srv = new FakeServer()) {
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  expect(h.s().grantId).toBe('gA');
  return h;
}
const goOffline = (h: Awaited<ReturnType<typeof accountHarness>>) => { h.srv.online = false; h.s().setOnline(false); };

describe('SEC-378-2: an owed withdrawal is never dropped', () => {
  it('offline withdraw -> sign-out -> the same account back (a restart): the withdrawal is sent then', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    goOffline(a);
    expect(await a.s().withdrawConsent()).toBe('pending');
    await a.s().signOut();
    expect(a.s().withdrawPending).toBeNull(); // the screen holds nothing of it any more
    expect(withdrawals(a.srv)).toHaveLength(0); // offline: nothing could be sent
    // The app restarts and the same person signs in.
    a.srv.online = true;
    const again = await accountHarness({ srv: a.srv, local, signedIn: 'uA' });
    expect(again.s().grantId).toBeNull(); // the server still says gA; the phone keeps it withdrawn
    await flush();
    const sent = withdrawals(a.srv).filter((l) => l.payload.body?.grantId === 'gA');
    expect(sent).toHaveLength(1);
    expect(a.srv.consent.grantId).toBeNull();
    expect(again.s().withdrawPending).toBeNull();
    expect([...local.disk.keys()].filter((k) => k.startsWith('pebble.wd.'))).toEqual([]);
  });

  it('signed in and reachable at the sign-out: the owed withdrawal is sent under the session before it ends', async () => {
    const b = await grantedA();
    goOffline(b);
    await b.s().withdrawConsent();
    b.srv.online = true;
    b.store.setState({ online: true }); // the reconnection was missed: nothing flushed it yet
    let grantAtSignOut: string | null | undefined;
    const signOut = b.account.signOut.bind(b.account);
    b.account.signOut = async () => { grantAtSignOut = b.srv.consent.grantId; await signOut(); };
    await b.s().signOut();
    expect(withdrawals(b.srv)).toHaveLength(1);
    expect(grantAtSignOut).toBeNull();
    expect(b.account.signedOut).toBe(1);
  });

  it('a remote end keeps it, and the same account sends it after signing in again', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    goOffline(a);
    await a.s().withdrawConsent();
    a.s().endedRemotely('signed_out_everywhere');
    await flush();
    a.srv.online = true;
    await accountHarness({ srv: a.srv, local, signedIn: 'uA' });
    await flush();
    expect(a.srv.consent.grantId).toBeNull();
  });

  it('another account on the phone never sends it; it waits for its own account', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    goOffline(a);
    await a.s().withdrawConsent();
    await a.s().signOut();
    a.srv.online = true;
    const before = withdrawals(a.srv).length;
    const b = await accountHarness({ srv: a.srv, local, signedIn: 'uB' });
    await flush();
    expect(withdrawals(a.srv)).toHaveLength(before);
    expect(b.s().withdrawPending).toBeNull();
    expect(local.getItem('pebble.wd.uA')).toBe('gA');
  });
});

describe('SEC-378-1: the session\'s services and what it left behind', () => {
  it('a sign-out closes the session\'s services (the socket) once; a remote end closes them too', async () => {
    const a = await grantedA();
    await a.s().signOut();
    expect(a.closed.count).toBe(1);
    const b = await grantedA();
    b.s().endedRemotely('other_phone');
    expect(b.closed.count).toBe(1);
  });

  it('A\'s offline moments and deletions are never posted under B: a sign-in of another account wipes them first', async () => {
    const a = await grantedA();
    goOffline(a);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().saveMoment();
    await a.s().deleteMoment('m-old');
    expect(a.s().pendingMoments).toHaveLength(1);
    a.s().relogin(); // the sign-in expired: the moments are kept for the same person
    a.account.googleNext = { type: 'signedIn', session: { id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null } };
    a.srv.online = true;
    a.s().setOnline(true); // nobody is signed in: nothing is flushed
    await flush();
    expect(notes(a.srv)).toHaveLength(0);
    expect(await a.s().signInGoogle(true)).toBe('ok');
    await flush();
    expect(a.s().pendingMoments).toEqual([]);
    expect(a.s().pendingDeletes).toEqual([]);
    expect(notes(a.srv)).toHaveLength(0);
    expect(a.srv.log.filter((l) => l.event.startsWith('DELETE /api/moments'))).toHaveLength(0);
  });

  it('the same account signing in again after an expiry keeps and sends its own moments', async () => {
    const a = await grantedA();
    goOffline(a);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().saveMoment();
    a.s().relogin();
    a.account.googleNext = { type: 'signedIn', session: { id: 'uA', kind: 'google', email: 'g@example.com', newPhoneUntil: null } };
    a.srv.online = true;
    a.s().setOnline(true);
    expect(await a.s().signInGoogle(true)).toBe('ok');
    await flush();
    expect(notes(a.srv)).toHaveLength(1);
    expect(a.s().pendingMoments).toEqual([]);
  });
});

describe('RA-5: what waits for the connection is driven by the socket and outlives the store', () => {
  it('the socket drops: building is off; it comes back: the board can build and the queue is sent', async () => {
    const a = await grantedA();
    a.srv.push('disconnect' as never, 'transport close');
    expect(a.s().serverDown).toBe(true);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    expect(a.s().canBuild()).toBe(false);
    await a.s().saveMoment();
    expect(a.s().pendingMoments).toHaveLength(1);
    a.srv.push('connect' as never, undefined);
    await flush();
    expect(a.s().serverDown).toBe(false);
    expect(notes(a.srv)).toHaveLength(1);
    expect(a.s().pendingMoments).toEqual([]);
  });

  it('a boot during a blip does not leave the server "down" for the whole run: the next connect clears it and reads the plan', async () => {
    const srv = new FakeServer();
    srv.online = false;
    const a = await accountHarness({ srv, local: new FakeLocal(), signedIn: 'uA' });
    expect(a.s().serverDown).toBe(true);
    expect(a.s().nextPlan).toBeNull();
    srv.online = true;
    srv.push('connect' as never, undefined);
    await flush();
    expect(a.s().serverDown).toBe(false);
    expect(a.s().nextPlan?.planVersion).toBe(1);
  });

  it('offline notes and deletions survive a sign-out and a restart, and are sent under the same account only', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    goOffline(a);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().saveMoment();
    await a.s().deleteMoment('m-old', { forget: true });
    await a.s().signOut();
    a.srv.online = true;
    await accountHarness({ srv: a.srv, local, signedIn: 'uB' });
    await flush();
    expect(notes(a.srv)).toHaveLength(0);
    await accountHarness({ srv: a.srv, local, signedIn: 'uA' });
    await flush();
    expect(notes(a.srv)).toHaveLength(1);
    expect(a.srv.log.filter((l) => l.event === 'DELETE /api/moments/m-old?forget=true')).toHaveLength(1);
    expect(local.getItem('pebble.pending.uA')).toBeNull();
  });
});

describe('RA-6: after a reconnect the live set is read again (H-03) before anything is sent for it', () => {
  it('a set the server ended while the socket was down ends here and the music stops', async () => {
    const a = await grantedA();
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().makeSet();
    await flush();
    expect(a.s().set.phase).toBe('playing');
    const setId = a.s().set.setId!;
    a.srv.push('disconnect' as never, 'transport close');
    a.srv.sets.get(setId)!.status = 'ended';
    a.srv.push('connect' as never, undefined);
    await flush();
    expect(a.srv.log.some((l) => l.event === `GET /api/sets/${setId}`)).toBe(true);
    expect(a.s().set.phase).toBe('ended');
    expect(a.player.playing).toBe(false);
  });
});

describe('RA-3: a set left playing (an app kill mid-set) is never a dead end', () => {
  it('the playing set is remembered; after a restart the server still has it playing: the phone offers to end it, and ending it frees the next build', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().makeSet();
    await flush();
    const setId = a.s().set.setId!;
    expect(local.getItem('pebble.set.uA')).toBe(setId);
    // The app is killed; a new store on the same phone and account.
    const b = await accountHarness({ srv: a.srv, local, signedIn: 'uA' });
    await flush();
    expect(b.s().orphanSet).toBe(setId);
    b.s().tapPlate({ x: 0.2, y: 0.3 });
    await b.s().makeSet();
    await flush();
    expect(b.s().set.failure).toBe('already_playing');
    await b.s().endOrphan();
    await flush();
    expect(a.srv.sets.get(setId)!.status).toBe('ended');
    expect(b.s().orphanSet).toBeNull();
    expect(local.getItem('pebble.set.uA')).toBeNull();
    await b.s().retryBuild();
    await flush();
    expect(b.s().set.phase).toBe('playing');
  });

  it('a set the person ended is forgotten; one the server already ended is not offered', async () => {
    const local = new FakeLocal();
    const a = await grantedA(local);
    a.s().tapPlate({ x: 0.2, y: 0.3 });
    await a.s().makeSet();
    await flush();
    await a.s().endSet('user_stopped');
    expect(local.getItem('pebble.set.uA')).toBeNull();
    local.setItem('pebble.set.uA', a.s().set.setId!); // as if the end had not been recorded
    const b = await accountHarness({ srv: a.srv, local, signedIn: 'uA' });
    await flush();
    expect(b.s().orphanSet).toBeNull();
    expect(local.getItem('pebble.set.uA')).toBeNull();
  });
});
