// RA-A6, RA-A10: the end of a session waits for neither Spotify nor the network past a limit; what is owed stays owed.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { owedKey, pendingKey } from '../accountKeys';

const NEVER = new Promise<never>(() => undefined);
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const events = (srv: FakeServer, e: string) => srv.log.filter((l) => l.event.startsWith(e));

async function playing() {
  const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  void h.s().makeSet();
  await run(100);
  expect(h.s().set.phase).toBe('playing');
  const told = { stop: 0 };
  h.player.stop = () => { told.stop += 1; return NEVER; };
  return { h, told };
}

describe('RA-A6: Spotify never answers the stop', () => {
  it('a sign-out tells it to stop, erases the phone and ends on the age check', async () => {
    const { h, told } = await playing();
    void h.s().signOut();
    await run(3_000);
    expect([h.s().screen, h.s().endNote, h.s().session, h.s().taps, h.s().set.phase]).toEqual(['age', { kind: 'out' }, null, [], 'idle']);
    expect(told.stop).toBeGreaterThan(0);
  });

  it('an account deletion ends on the age check too', async () => {
    const { h } = await playing();
    h.lock.can = 'ok';
    void h.s().deleteAccount();
    await run(3_000);
    expect([h.s().screen, h.s().endNote?.kind, h.s().session]).toEqual(['age', 'deleted', null]);
  });

  it('a remote end erases what the phone held', async () => {
    const { h, told } = await playing();
    h.s().endedRemotely('signed_out_everywhere');
    await run(3_000);
    expect([h.s().screen, h.s().player.playing, told.stop > 0]).toEqual(['remote', false, true]);
  });
});

/** An account with a withdrawal, a moment and two deletions waiting; the connection is back but nothing answers. */
async function owing(local: FakeLocal, withdrawal: boolean) {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  srv.online = false;
  h.s().setOnline(false);
  if (withdrawal) await h.s().withdrawConsent();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().saveMoment();
  await h.s().deleteMoment('m-1');
  await h.s().deleteMoment('m-2');
  srv.log.length = 0;
  h.store.setState({ online: true });
  return { srv, h };
}
const hang = (srv: FakeServer) => {
  const real = srv.http.request;
  const held: Array<() => void> = [];
  srv.http.request = (async (...a: Parameters<typeof real>) => { await new Promise<void>((r) => { held.push(r); }); return real(...a); }) as typeof real;
  return { held, answer: () => { srv.http.request = real; srv.online = true; held.splice(0).forEach((f) => f()); } };
};

describe('RA-A10: a network that never answers', () => {
  it('the sign-out ends within its limit, and the owed withdrawal and the queue stay for that account', async () => {
    const local = new FakeLocal();
    const { srv, h } = await owing(local, true);
    hang(srv);
    void h.s().signOut();
    await run(6_000);
    expect([h.s().screen, h.account.signedOut]).toEqual(['age', 1]);
    expect(local.getItem(owedKey('uA'))).toBe('gA');
    expect(JSON.parse(local.getItem(pendingKey('uA'))!)).toMatchObject({ moments: [{}], deletes: [{ momentId: 'm-1' }, { momentId: 'm-2' }] });
  });

  it('the pass that was cut off sends nothing and rewrites nothing once another account is in', async () => {
    const local = new FakeLocal();
    const { srv, h } = await owing(local, false);
    const net = hang(srv);
    void h.s().signOut();
    await run(6_000);
    const kept = local.getItem(pendingKey('uA'));
    local.setItem(pendingKey('uB'), JSON.stringify({ moments: [], deletes: [], forgets: [] }));
    h.signIn({ id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null });
    expect(net.held).toHaveLength(1); // the first deletion, sent under A
    net.answer();
    await run(100);
    expect(events(srv, 'DELETE /api/moments').map((l) => l.event)).toEqual(['DELETE /api/moments/m-1?forget=true']);
    expect(events(srv, 'POST /api/moments')).toEqual([]);
    expect([local.getItem(pendingKey('uA')), local.getItem(pendingKey('uB'))]).toEqual([kept, '{"moments":[],"deletes":[],"forgets":[]}']);
  });

  it('no network: the pass stops at the first item, instead of waiting for each one', async () => {
    const { srv, h } = await owing(new FakeLocal(), false);
    await h.s().flushPending();
    expect(srv.log).toHaveLength(1);
    expect([h.s().pendingDeletes.length, h.s().pendingMoments.length]).toEqual([2, 1]);
  });
});
