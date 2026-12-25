import { accountHarness, FakeLocal } from '../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../state/v3/__tests__/__fixtures__/fakeServer';

it('signed out by another phone with a withdrawal owed: the outbox gets it', async () => {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, local: new FakeLocal(), signedIn: 'uA' });
  srv.online = false;
  h.s().setOnline(false);
  await h.s().withdrawConsent();
  h.s().endedRemotely('other_phone');
  for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0));
  expect(h.outbox.items).toEqual([expect.objectContaining({ kind: 'consent_withdraw', id: 'wd-gA', accountId: 'uA', grantId: 'gA' })]);
});
