// What the vault says about a withdrawal that waited (prototype L601-603: bgNote, wdPend with srvFail, wdPend with authExp),
// when a set began, the Body screen's port, and what the store does on the server's typed refusals.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { createAppStore } from '../appStore';
import { withdrawInfoKey } from '../accountKeys';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
const notes = (h: H) => { const s = h.s(); return { tries: s.withdrawTries, since: s.withdrawSince, login: s.withdrawNeedsLogin, done: s.bgNote }; };
const NOTHING = { tries: 0, since: null, login: false, done: null };

async function granted(local = new FakeLocal()) {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  await tick();
  return { h, local, srv };
}
const online = (h: H, on: boolean) => { h.srv.online = on; h.s().setOnline(on); };

describe('a withdrawal that waits', () => {
  it('it is dated by the press, also offline and after a restart; every send that did not get through is counted; the end leaves its instant', async () => {
    const { h, local, srv } = await granted();
    online(h, false);
    h.account.clock = Date.parse('2026-12-19T10:00:00.000Z');
    await h.s().withdrawConsent();
    expect(notes(h)).toEqual({ ...NOTHING, since: '2026-12-19T10:00:00.000Z' });
    const closed = await accountHarness({ srv, local, signedIn: 'uA' }); await tick();
    expect([closed.s().withdrawPending, notes(closed).since]).toEqual(['gA', '2026-12-19T10:00:00.000Z']);
    closed.s().dispose();
    srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    h.account.clock = Date.parse('2026-12-20T10:00:00.000Z');
    online(h, true); await tick();
    expect(notes(h)).toEqual({ ...NOTHING, tries: 1, since: '2026-12-19T10:00:00.000Z' });
    h.account.clock = Date.parse('2026-12-21T10:00:00.000Z');
    await h.s().withdrawConsent(); // "try now"
    expect(notes(h)).toEqual({ ...NOTHING, tries: 2, since: '2026-12-19T10:00:00.000Z' });
    // The app is opened again: the same count, and one more try.
    const again = await accountHarness({ srv, local, signedIn: 'uA' }); await tick();
    expect(notes(again)).toMatchObject({ tries: 3, since: '2026-12-19T10:00:00.000Z' });
    srv.withdrawFails = null;
    again.account.clock = Date.parse('2026-12-22T10:00:00.000Z');
    await again.s().withdrawConsent();
    expect(again.s().withdrawPending).toBeNull();
    expect(notes(again)).toEqual({ ...NOTHING, done: '2026-12-22T10:00:00.000Z' });
    // It is still there after a restart, until a consent is given again.
    const third = await accountHarness({ srv, local, signedIn: 'uA' }); await tick();
    expect(notes(third)).toEqual({ ...NOTHING, done: '2026-12-22T10:00:00.000Z' });
    third.svc.grantConsent = async () => 'gB';
    expect(await third.s().giveConsent()).toBe('ok');
    expect(notes(third)).toEqual(NOTHING);
    expect(local.disk.has(withdrawInfoKey('uA'))).toBe(false);
  });

  it('a withdrawal the server takes at once leaves no note', async () => {
    const { h } = await granted();
    expect(await h.s().withdrawConsent()).toBe('done');
    expect(notes(h)).toEqual(NOTHING);
  });

  it('never says the readings were deleted when the server still owes the erasure, or knew of no such grant', async () => {
    for (const how of ['owes', 'unknown'] as const) {
      const { h, srv } = await granted();
      online(h, false);
      await h.s().withdrawConsent();
      if (how === 'owes') srv.erasurePending = true; else srv.withdrawGrantNotFound = true;
      online(h, true); await tick();
      expect(h.s().withdrawPending).toBeNull();
      expect(notes(h)).toEqual(NOTHING);
    }
  });

  it('a 401 says it waits for a new sign-in; the next answer clears it', async () => {
    const { h, srv } = await granted();
    srv.withdrawFails = { status: 401, code: 'UNAUTHORIZED' };
    await h.s().withdrawConsent();
    expect(h.s().withdrawNeedsLogin).toBe(true);
    srv.withdrawFails = null;
    await h.s().withdrawConsent();
    expect(h.s().withdrawNeedsLogin).toBe(false);
  });

  it('a sign-in that ended while a withdrawal waits says so; without one it does not', async () => {
    const { h } = await granted();
    h.s().sessionExpired();
    expect(h.s().withdrawNeedsLogin).toBe(false);
    const b = (await granted()).h;
    online(b, false);
    await b.s().withdrawConsent();
    b.s().sessionExpired();
    expect(b.s().withdrawNeedsLogin).toBe(true);
  });

  it('belongs to its account: a sign-out clears the screen and keeps the count for that account alone', async () => {
    const { h, local, srv } = await granted();
    srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    await h.s().withdrawConsent();
    await h.s().signOut(); await tick();
    expect(notes(h)).toEqual(NOTHING);
    const other = await accountHarness({ srv, local, signedIn: 'uB' }); await tick();
    expect(notes(other)).toEqual(NOTHING);
    const back = await accountHarness({ srv, local, signedIn: 'uA' }); await tick();
    expect(back.s().withdrawTries).toBeGreaterThanOrEqual(2);
  });
});

const play = async (h: H) => {
  h.s().go('session');
  h.s().tapPlate({ x: 0.4, y: -0.2 });
  await h.s().makeSet(); await tick();
  expect(h.s().set.phase).toBe('playing');
};

describe('when the set began (SC-session-55)', () => {
  it('set.startedAt is the time the server was told, kept after the end, gone with a new build', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    h.account.clock = Date.parse('2026-12-24T12:05:00.000Z');
    expect(h.s().set.startedAt).toBeNull();
    await play(h);
    expect(h.s().set.startedAt).toBe('2026-12-24T12:05:00.000Z');
    expect(h.srv.log.find((l) => l.event === 'set_playing')!.payload.startedAt).toBe('2026-12-24T12:05:00.000Z');
    h.account.clock = Date.parse('2026-12-24T12:45:00.000Z');
    await h.s().endSet('user_stopped');
    expect([h.s().set.phase, h.s().set.startedAt]).toEqual(['ended', '2026-12-24T12:05:00.000Z']);
    h.s().newSet();
    expect(h.s().set.startedAt).toBeNull();
  });
});

describe('the Body screen\'s port (MB-629)', () => {
  const withPort = async (dispose = false) => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    const calls: boolean[] = [];
    const store = createAppStore({ ...h.svc, bodyScreen: (open) => { calls.push(open); } });
    await store.getState().boot();
    expect(calls).toEqual([]);
    store.getState().go('body');
    store.getState().showToast('wd.done'); // another change on the same screen says nothing
    expect(calls).toEqual([true]);
    if (dispose) store.getState().dispose();
    return { store, calls };
  };
  it('says true when the screen opens and false when it is left', async () => {
    const { store, calls } = await withPort();
    store.getState().go('you');
    expect(calls).toEqual([true, false]);
  });
  it('says false when the session ends, and when the store goes away', async () => {
    const a = await withPort();
    await a.store.getState().signOut();
    expect(a.calls).toEqual([true, false]);
    expect((await withPort(true)).calls).toEqual([true, false]);
  });
});

describe('the server\'s typed refusals', () => {
  /** A playing set with an offer on the screen: the server's flag is on and a consent is held, without which none is drawn. */
  const offered = async () => {
    const srv = new FakeServer({ hrOffers: true });
    srv.consent.grantId = 'gA';
    const h = await accountHarness({ srv, local: new FakeLocal(), signedIn: true });
    await play(h);
    srv.issueOffer(h.s().set.setId!, 'softer');
    return h;
  };
  it.each(['OFFER_EXPIRED', 'OFFER_UNKNOWN', 'FEATURE_OFF', 'SET_NOT_PLAYING'])('an offer refused with %s when shown leaves the screen', async (code) => {
    const h = await offered();
    expect(h.s().set.offer).not.toBeNull();
    h.srv.shownRefuse = code;
    await h.s().offerShown();
    expect(h.s().set.offer).toBeNull();
  });
  it('a busy server keeps the offer: it can still be answered', async () => {
    const h = await offered();
    h.srv.shownRefuse = 'RATE_LIMITED';
    await h.s().offerShown();
    expect(h.s().set.offer).not.toBeNull();
  });
  it('the last set\'s moment is gone (NOT_FOUND): back to the board, in the prototype\'s words, and it is not offered again', async () => {
    const h = await accountHarness({ local: new FakeLocal(), signedIn: true });
    await play(h);
    await h.s().endSet('user_stopped');
    h.srv.moments = [];
    h.store.setState({ moments: { state: 'empty', items: [] } });
    await h.s().playLastSet(); await tick();
    expect([h.s().set.phase, h.s().screen, h.s().toast?.key, h.s().lastSetMomentId]).toEqual(['idle', 'session', 'share.gone', null]);
  });
});
