// MB-718, MB-719: a sign-out or a deletion in which something throws still ends in a state the screens know: the age check,
// or "the deletion was not done"; never a dialog that stays busy or a person half signed out.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

const boom = (): never => { throw new Error('keystore'); };
const signedIn = async () => {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  return { h, local };
};
type Made = Awaited<ReturnType<typeof signedIn>>;

describe('MB-718: signOut never rejects and always ends on the age check', () => {
  it.each<[string, (m: Made) => void]>([
    ['the account port throws at once', ({ h }) => { h.account.signOut = boom; }],
    ['the account port rejects', ({ h }) => { h.account.signOut = async () => boom(); }],
    ['the player throws at once', ({ h }) => { h.player.stop = boom; }],
    ['the encrypted store throws on a write or a removal', ({ local }) => { local.setItem = boom; local.removeItem = boom; }],
  ])('%s', async (_l, breakIt) => {
    const m = await signedIn();
    m.h.s().tapPlate({ x: 0.2, y: 0.3 });
    breakIt(m);
    await expect(m.h.s().signOut()).resolves.toBeUndefined();
    const s = m.h.s();
    expect([s.screen, s.session, s.endNote, s.taps]).toEqual(['age', null, { kind: 'out' }, []]);
  });
});

describe('MB-719: deleteAccount never stays busy', () => {
  it('the request throws: said as not done, and it can be tried again', async () => {
    const { h } = await signedIn();
    const real = h.account.deleteAccount.bind(h.account);
    h.account.deleteAccount = async () => boom();
    expect(await h.s().deleteAccount()).toBe('failed');
    expect(h.s().deletion.phase).toBe('failed');
    h.account.deleteAccount = real;
    expect(await h.s().deleteAccount()).toBe('done');
  });

  it('one that waits in the outbox still waits after a "try now" that throws', async () => {
    const { h } = await signedIn();
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('queued');
    h.s().setOnline(true);
    h.account.deleteAccount = async () => boom();
    expect(await h.s().retryDeletion()).toBe('failed');
    expect([h.s().screen, h.s().deletion.phase]).toEqual(['delpend', 'queued']);
  });

  it('the server accepted it and the question about its state throws: it waits on its screen, with the receipt', async () => {
    const { h } = await signedIn();
    h.account.deletionStatus = async () => boom();
    expect(await h.s().deleteAccount()).toBe('sent');
    expect([h.s().screen, h.s().deletion.phase, h.s().deletion.receipt]).toEqual(['delpend', 'sent', 'rcpt-1']);
    await h.s().checkDeletion();
    expect(h.s().deletion.check).toBe('unknown');
  });

  it('the server finished it and the cleaning of the phone throws: it still ends as deleted', async () => {
    const { h } = await signedIn();
    Object.assign(h.account, { ended: async () => boom() }); // the production port has it, the fake has not
    h.player.stop = boom;
    expect(await h.s().deleteAccount()).toBe('done');
    expect([h.s().screen, h.s().session, h.s().endNote?.kind]).toEqual(['age', null, 'deleted']);
  });
});
