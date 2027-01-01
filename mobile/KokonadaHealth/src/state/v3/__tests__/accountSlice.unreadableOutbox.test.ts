// MB-428: the phone's outbox could not be read. A deletion that waits in it is queued again, once, under its own account only
// (MB-432); one that cannot be queued is said; a withdrawal that is owed is sent by the store itself.
import { NativeModules, Platform } from 'react-native';
import { emit, fakeOutbox } from '../../../native/__tests__/__fixtures__/fakes';
import { accountServices } from '../../../app/accountServices';
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { createAppStore } from '../appStore';
import { deletionKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function queued(local = new FakeLocal()) {
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  h.s().setOnline(false);
  expect(await h.s().deleteAccount()).toBe('queued');
  return { h, local, item: h.outbox.items[0] };
}

it.each([['its own id', ['uA']], ['every account', ['*']]])('reported as %s: the same request is in the new queue, once', async (_l, ids) => {
  const { h, item } = await queued();
  h.outbox.loseQueue(ids);
  h.outbox.loseQueue(ids); // heard twice (the live event and the kept report)
  await tick();
  expect(h.outbox.items).toEqual([item]);
  expect([h.s().screen, h.s().deletion.phase, h.s().deletion.check]).toEqual(['delpend', 'queued', 'idle']);
});

it('the token it is sent with was lost too: a new one is asked for, then it is queued', async () => {
  const { h, item } = await queued();
  h.outbox.loseQueue(['uA'], true);
  await tick();
  expect([h.outbox.renewed, h.outbox.items]).toEqual([['uA'], [item]]);
});

it('it cannot be queued again: the screen says it is not known, and the next start tries again', async () => {
  const { h, local, item } = await queued();
  h.outbox.tokenComes = false;
  h.outbox.loseQueue(['uA'], true);
  await tick();
  expect([h.outbox.items, h.s().deletion.phase, h.s().deletion.check]).toEqual([[], 'queued', 'unknown']);
  h.store.getState().dispose();
  const again = await accountHarness({ signedIn: 'uA', local });
  await tick();
  expect([again.outbox.items, again.s().deletion.check]).toEqual([[item], 'idle']);
});

it('the report comes while another account is signed in: nothing goes out under it, and the first one\'s next start queues it', async () => {
  const { h, local, item } = await queued();
  h.store.getState().dispose();
  expect(h.outbox.listening()).toBe(0);
  const b = await accountHarness({ signedIn: 'uB', local });
  b.outbox.loseQueue(['uA', '*']);
  await tick();
  expect([b.outbox.items, b.s().deletion.phase]).toEqual([[], 'idle']);
  expect(local.getItem(deletionKey('uA'))).not.toBeNull();
  const a = await accountHarness({ signedIn: 'uA', local });
  await tick();
  expect(a.outbox.items).toEqual([item]);
});

it('the sign-in expired and another person signs in on the same screen: the first one\'s deletion is not theirs', async () => {
  const { h } = await queued();
  h.s().relogin();
  h.s().setOnline(true);
  h.account.googleNext = { type: 'signedIn', session: { id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null } };
  expect(await h.s().signInGoogle(true)).toBe('ok');
  h.outbox.loseQueue(['*']);
  await tick();
  expect([h.outbox.items, h.s().deletion.phase]).toEqual([[], 'idle']);
});

it('an owed withdrawal is sent again under its own session', async () => {
  const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
  h.srv.consent.grantId = 'gA';
  h.store.setState({ grantId: 'gA' });
  h.s().setOnline(false);
  expect(await h.s().withdrawConsent()).toBe('pending');
  h.store.setState({ online: true });
  h.outbox.loseQueue(['uA']);
  await tick();
  expect([h.s().withdrawPending, h.srv.consent.grantId]).toEqual([null, null]);
});

describe('over the native module', () => {
  const modules = NativeModules as Record<string, unknown>;
  beforeEach(() => { (Platform as any).OS = 'android'; });
  afterEach(() => { delete modules.KokonadaOutbox; delete modules.KokonadaInstallation; (Platform as any).OS = 'ios'; });

  async function phone() {
    const { mod, s } = fakeOutbox();
    modules.KokonadaOutbox = mod;
    modules.KokonadaInstallation = { installationId: async () => 'inst-1' };
    s.tokens.set('uA', 't'); s.expiries.set('uA', '2099-01-01T00:00:00.000Z'); s.signedIn = 'uA';
    const local = new FakeLocal();
    const h = await accountHarness({ signedIn: 'uA', local, boot: false });
    h.lock.can = 'ok';
    const open = async () => { const st = createAppStore({ ...h.svc, outbox: accountServices().outbox }); await st.getState().boot(); await tick(); return st; };
    const store = await open();
    store.getState().setOnline(false);
    expect(await store.getState().deleteAccount()).toBe('queued');
    return { mod, s, open, store, item: s.items[0] };
  }

  it('the live event: the report is taken and the deletion is in the new queue, once', async () => {
    const { s, store, item } = await phone();
    s.items = []; s.unreadable = ['uA'];
    emit('outboxUnreadable', { accountId: 'uA' });
    await tick();
    // The lost queue may have sent it already, so the one made again can no longer be cancelled (MB-716: tried).
    expect([s.items, s.unreadable]).toEqual([[{ ...item, tried: true }], []]);
    store.getState().dispose();
    s.items = [];
    emit('outboxUnreadable', { accountId: 'uA' });
    await tick();
    expect(s.items).toEqual([]); // a store that is gone acts no more
  });

  it('the app was closed when it was found: the next start takes the report and queues it, once', async () => {
    const { s, store, open, item } = await phone();
    store.getState().dispose();
    s.items = []; s.unreadable = ['uA'];
    const next = await open();
    expect([s.items, s.unreadable, next.getState().screen]).toEqual([[{ ...item, tried: true }], [], 'delpend']);
    next.getState().dispose();
  });
});
