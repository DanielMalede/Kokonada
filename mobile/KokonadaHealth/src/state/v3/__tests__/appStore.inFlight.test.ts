// What is on its way when something else happens: the line drops during the start (MB-705), the session closes under a toast
// (UI-978), a moment is deleted while it is being sent and the app is killed (MB-737), or one press arrives twice.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { hold } from './__fixtures__/hold';
import { pendingKey } from '../accountKeys';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
const account = (over: Parameters<typeof accountHarness>[0] = {}) => accountHarness({ signedIn: 'uA', local: new FakeLocal(), ...over });
const drop = (h: H) => h.srv.push('disconnect' as never, 'transport close');
const connect = (h: H) => h.srv.push('connect' as never, undefined);
const sent = (srv: FakeServer, event: string) => srv.log.filter((l) => l.event === event);

describe('MB-705: the line drops while the start is reading', () => {
  it('the plan\'s late answer does not call the dead line alive; the next connect does', async () => {
    const h = await account({ boot: false });
    const plan = hold(h.svc.plan, 'get', 'after');
    const boot = h.s().boot();
    connect(h);
    await tick();
    drop(h);
    plan.release();
    await boot;
    expect([h.s().ready, h.s().serverDown]).toEqual([true, true]);
    connect(h);
    await tick();
    expect(h.s().serverDown).toBe(false);
  });

  it('a line that came up and holds: the server is not down', async () => {
    const h = await account({ boot: false });
    const plan = hold(h.svc.plan, 'get', 'after');
    const boot = h.s().boot();
    connect(h);
    plan.release();
    await boot;
    expect(h.s().serverDown).toBe(false);
  });
});

describe('UI-978: a toast of the session that closed', () => {
  it.each([
    ['a sign-out', (h: H) => h.s().signOut()],
    ['an end on another phone', async (h: H) => { h.s().endedRemotely('other_phone'); await tick(); }],
    ['a session that ended by itself', (h: H) => h.s().sessionEnded()],
  ])('%s takes it away', async (_name, end) => {
    const h = await account();
    h.s().showToast('plan.notSaved');
    await end(h);
    expect([h.s().session, h.s().toast]).toEqual([null, null]);
  });

  it('what the end itself says stays', async () => {
    const h = await account();
    h.s().showToast('plan.notSaved');
    h.s().relogin();
    expect(h.s().toast?.key).toBe('expired.note');
  });
});

describe('MB-737: a moment deleted while it is on its way', () => {
  const POINT = { x: 0.3, y: -0.7 };
  const stored = (local: FakeLocal) => local.disk.get(pendingKey('uA')) ?? '';

  it.each([['before the server got it', 'before'], ['after the server saved it', 'after']] as const)('and the app is killed %s: the next start deletes it there', async (_name, when) => {
    const local = new FakeLocal();
    const h = await account({ local });
    hold(h.svc.moments, 'saveNote', when); // the answer never comes: the app is killed
    h.s().tapPlate(POINT);
    void h.s().saveMoment();
    await tick();
    const [{ clientId }] = h.s().pendingMoments;
    h.s().deletePending(clientId);
    expect(stored(local)).toContain(clientId);
    expect(stored(local)).not.toContain('taps'); // the deletion is kept, the moment is not
    const next = await account({ local, srv: h.srv });
    await tick();
    expect([h.srv.moments, next.s().pendingMoments, next.s().pendingDeletes]).toEqual([[], [], []]);
    // MB-780: by its client id (H-61); nothing of the deleted moment, and no empty one in its place, is ever sent.
    const door = `DELETE /api/moments/by-client/${clientId}?forget=true`;
    expect([sent(h.srv, door).length, sent(h.srv, 'POST /api/moments').length]).toEqual([1, when === 'after' ? 1 : 0]);
    // H-61 leaves no tombstone and the save was never answered: once it can no longer land, the deletion is sent once more.
    await next.s().flushPending();
    expect(sent(h.srv, door)).toHaveLength(1);
    next.account.clock += 61_000;
    await next.s().flushPending();
    expect([sent(h.srv, door).length, local.disk.has(pendingKey('uA'))]).toEqual([2, false]);
  });

  it('after a send whose answer was lost', async () => {
    const h = await account();
    const real = h.svc.moments.saveNote.bind(h.svc.moments);
    h.svc.moments.saveNote = async (m) => { h.svc.moments.saveNote = real; await real(m); return { ok: false, error: 'network error' }; };
    h.s().tapPlate(POINT);
    await h.s().saveMoment();
    expect([h.srv.moments.length, h.s().pendingMoments.length]).toEqual([1, 1]);
    h.s().deletePending(h.s().pendingMoments[0].clientId);
    await h.s().flushPending();
    expect([h.srv.moments, h.s().pendingDeletes]).toEqual([[], []]);
  });

  it('a save that lands after the deletion did is deleted by the second one, in the next run too', async () => {
    const local = new FakeLocal();
    const h = await account({ local });
    let late: unknown;
    h.svc.moments.saveNote = async (m) => { late = m; return { ok: false, error: 'network error' }; };
    h.s().tapPlate(POINT);
    await h.s().saveMoment();
    h.s().deletePending(h.s().pendingMoments[0].clientId);
    await h.s().flushPending();
    expect(h.s().pendingDeletes).toEqual([]);
    await h.srv.http.request('POST', '/api/moments', late);
    expect(h.srv.moments).toHaveLength(1);
    h.s().dispose();
    const next = await account({ local, srv: h.srv, boot: false });
    next.account.clock += 61_000;
    await next.s().boot();
    await tick();
    expect(h.srv.moments).toEqual([]);
  });

  it('one that never left the phone: nothing is sent about it', async () => {
    const h = await account();
    h.srv.online = false; h.s().setOnline(false);
    h.s().tapPlate(POINT);
    await h.s().saveMoment();
    h.s().deletePending(h.s().pendingMoments[0].clientId);
    h.srv.online = true; h.s().setOnline(true);
    await h.s().flushPending();
    expect([h.s().pendingDeletes, sent(h.srv, 'POST /api/moments')]).toEqual([[], []]);
  });
});

describe('two calls in the same frame', () => {
  const granted = () => { const srv = new FakeServer(); srv.consent.grantId = 'gA'; return account({ srv }); };
  const withdrawn = (h: H) => sent(h.srv, 'POST /api/consent/withdraw').map((l) => l.payload.body.grantId);

  it('giveConsent: one consent is sent, both hear of it', async () => {
    const h = await account();
    let asked = 0;
    h.svc.grantConsent = async () => { asked += 1; await tick(1); return `g${asked}`; };
    expect(await Promise.all([h.s().giveConsent(), h.s().giveConsent()])).toEqual(['ok', 'ok']);
    expect([asked, h.s().grantId]).toEqual([1, 'g1']);
  });

  it('withdrawConsent: one withdrawal is sent, both hear of it', async () => {
    const h = await granted();
    expect(await Promise.all([h.s().withdrawConsent(), h.s().withdrawConsent()])).toEqual(['done', 'done']);
    expect(withdrawn(h)).toEqual(['gA']);
  });

  it('withdrawConsent: a newer consent is withdrawn too, while the older one is still on its way', async () => {
    const h = await granted();
    const first = hold(h.svc.consent, 'withdraw', 'after');
    const older = h.s().withdrawConsent();
    await tick();
    h.srv.consent.grantId = 'gB';
    h.s().setGrant('gB');
    const newer = h.s().withdrawConsent();
    first.release();
    await Promise.all([older, newer]);
    expect(withdrawn(h)).toEqual(['gA', 'gB']);
    expect(h.s().grantId).toBeNull();
  });

  it('withdrawConsent: the older one\'s answer does not settle the newer one, which the server refused', async () => {
    const h = await granted();
    const first = hold(h.svc.consent, 'withdraw', 'after');
    const older = h.s().withdrawConsent();
    await tick();
    h.srv.consent.grantId = 'gB';
    h.s().setGrant('gB');
    h.srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    expect(await h.s().withdrawConsent()).toBe('pending');
    first.release();
    await older;
    expect(h.s().withdrawPending).toBe('gB');
  });

  it('ntfAnswer: the phone is asked once; a later answer is a new one', async () => {
    const device = new FakeDevice();
    const h = await account({ device });
    h.s().openSheet({ kind: 'ntfsys', after: 'remind' });
    await Promise.all([h.s().ntfAnswer('allow'), h.s().ntfAnswer('allow')]);
    expect(device.ntf.asked).toBe(1);
    await h.s().ntfAnswer('allow');
    expect(device.ntf.asked).toBe(2);
  });
});
