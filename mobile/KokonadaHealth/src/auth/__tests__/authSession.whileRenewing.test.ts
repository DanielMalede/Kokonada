// BE-856 (W-3): "sign out every other phone" revokes this phone's own pair before its answer arrives, and the socket the server
// closes meanwhile makes the phone refresh with that pair. The 401 it gets is no verdict while the new pair is on its way.
import { AuthSession, type RefreshOutcome, type SessionEvent } from '../authSession';

const UID = 'a'.repeat(24);
const NEW_PAIR = { access: 'acc-1', refresh: 'ref-1' };
const gate = () => { let open!: () => void; const wait = new Promise<void>((r) => { open = r; }); return { wait, open }; };

async function held() {
  const revoked = new Set<string>();
  const asked: string[] = [];
  const session = new AuthSession({
    loadTokens: async () => null, saveTokens: async () => undefined, clearTokens: async () => undefined,
    refreshEndpoint: async (r): Promise<RefreshOutcome> => { asked.push(r); return revoked.has(r) ? { kind: 'dead' } : { kind: 'ok', tokens: { access: 'acc-r', refresh: `${r}+` } }; },
  });
  await session.setSession({ v: 2, access: 'acc-0', refresh: 'ref-0', uid: UID });
  const events: SessionEvent[] = [];
  session.subscribe((e) => events.push(e));
  return { session, revoked, asked, events, epoch: session.sessionEpoch() };
}

it('a refresh refused while the call is out ends nothing, is asked once, and the new pair stands', async () => {
  const h = await held();
  const answer = gate();
  const going = h.session.whileRenewing(async () => { h.revoked.add('ref-0'); await answer.wait; return h.session.renewSession(NEW_PAIR, { onlyIfEpoch: h.epoch }); });
  expect(await h.session.refresh()).toBeNull();
  expect(await h.session.refresh()).toBeNull();
  expect([h.session.hasSession(), h.asked]).toEqual([true, ['ref-0']]);
  answer.open();
  expect(await going).toBe(true);
  expect([h.session.getAccessToken(), h.session.sessionEpoch(), h.events]).toEqual(['acc-1', h.epoch, []]);
  expect(await h.session.refresh()).toBe('acc-r'); // the new pair refreshes as any other
});

it.each([
  ['answers a failure', async () => false],
  ['throws', async () => { throw new Error('x'); }],
])('a call that %s leaves the refusal standing: the session is dead, said once', async (_l, end) => {
  const h = await held();
  h.revoked.add('ref-0');
  let during: unknown[] = [];
  await h.session.whileRenewing(async () => { await h.session.refresh(); during = [h.session.hasSession(), ...h.events]; return end(); }).catch(() => undefined);
  expect(during).toEqual([true]); // read out here: the catch above would swallow a failed expect
  expect([h.session.hasSession(), h.events]).toEqual([false, [{ type: 'ended', reason: 'dead', epoch: h.epoch }]]);
});

it('a just-rotated token the server refuses (another request\'s second 401) waits for the call too', async () => {
  const h = await held();
  await h.session.whileRenewing(async () => {
    expect(await h.session.endAsDead({ onlyIfEpoch: h.epoch })).toBe(false);
    return h.session.renewSession(NEW_PAIR, { onlyIfEpoch: h.epoch });
  });
  expect([h.session.getAccessToken(), h.events]).toEqual(['acc-1', []]);
});

it('a refresh of its own inside the call that is refused does not hang', async () => {
  const h = await held();
  h.revoked.add('ref-0');
  expect(await h.session.whileRenewing(() => h.session.refresh())).toBeNull();
  expect(h.session.hasSession()).toBe(false);
});

it('a revoke said by the server, and a sign-out, end it at once; a sign-in meanwhile is not touched', async () => {
  const h = await held();
  h.revoked.add('ref-0');
  await h.session.whileRenewing(async () => { await h.session.endAsRevoked('other_phone'); expect(h.session.hasSession()).toBe(false); });
  const k = await held();
  k.revoked.add('ref-0');
  await k.session.whileRenewing(async () => { await k.session.refresh(); await k.session.setSession({ v: 2, access: 'b', refresh: 'ref-b', uid: 'b'.repeat(24) }); });
  expect(k.session.getAccessToken()).toBe('b');
});

it('outside such a call a refused refresh ends the session as before', async () => {
  const h = await held();
  h.revoked.add('ref-0');
  await h.session.refresh();
  expect(h.session.hasSession()).toBe(false);
});
