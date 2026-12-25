// UI-886: a newer version of the terms or of the privacy policy than the ones this account knows (prototype L674, L946, L958,
// L959, L1006). The versions come with the account's details; what was agreed to and shown is kept on this phone per account.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { termsKey } from '../accountKeys';
import { legalVersionsOf, type LegalVersions } from '../legalVersions';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const v = (terms: number | null, policy: number | null = null, termsAccepted: number | null = null): LegalVersions => ({ terms, policy, termsAccepted });

/** The app open on the board, the account's details (GET /me) naming these versions. */
async function open(local: FakeLocal, legal: LegalVersions | undefined, id = 'u1') {
  const h = await accountHarness({ signedIn: id, local });
  const say = (next: LegalVersions | undefined) => { h.account.current = { ...h.account.current!, legal: next }; h.s().refreshSession(); };
  if (legal) say(legal);
  return { ...h, local, say };
}
const board = (h: { s: () => { go(to: 'session'): void } }) => h.s().go('session');

it('a server that names no version asks for nothing; the first one named is taken as the one agreed to', async () => {
  const h = await open(new FakeLocal(), undefined);
  board(h);
  expect(h.s().sheet).toBeNull();
  h.say(v(1, 1));
  expect([h.s().sheet, h.s().termsDue, h.s().policyDue]).toEqual([null, null, null]);
  expect(JSON.parse(h.local.getItem(termsKey('u1'))!)).toEqual({ terms: 1, policy: 1 });
});

it('newer terms rise on the board, not on the way in, and stay until they are answered', async () => {
  const local = new FakeLocal();
  (await open(local, v(1))).s().dispose();
  const h = await open(local, v(2));
  expect([h.s().screen, h.s().sheet]).toEqual(['splash', null]);
  board(h);
  expect(h.s().sheet).toEqual({ kind: 'termschg' });
  h.s().back();
  expect(h.s().sheet).toEqual({ kind: 'termschg' });
  h.s().openDoc('terms');
  expect([h.s().screen, h.s().sheet]).toEqual(['doc', null]);
  h.s().go(h.s().doc.back);
  expect(h.s().sheet).toEqual({ kind: 'termschg' });
  h.s().termsAccept();
  expect([h.s().sheet, h.s().toast?.key, h.s().screen]).toEqual([null, 'termschg.done', 'session']);
  h.s().dispose();
  const again = await open(local, v(2));
  board(again);
  expect(again.s().sheet).toBeNull();
});

it('refused: the refusal screen, a set that plays ends, the next start asks again, and agreeing there opens the app', async () => {
  const local = new FakeLocal();
  (await open(local, v(1))).s().dispose();
  const h = await open(local, undefined);
  board(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet(); await tick();
  expect(h.s().set.phase).toBe('playing');
  h.say(v(2));
  h.s().termsDecline(); await tick();
  expect([h.s().screen, h.s().sheet, h.s().set.phase]).toEqual(['termsno', null, 'ended']);
  h.s().dispose();
  const next = await open(local, v(2));
  board(next);
  expect(next.s().sheet).toEqual({ kind: 'termschg' });
  next.s().termsDecline();
  next.s().openSheet({ kind: 'termschg' });
  next.s().termsAccept();
  expect([next.s().screen, next.s().sheet]).toEqual(['session', null]);
});

it('the policy notice comes once for a version, after the terms', async () => {
  const local = new FakeLocal();
  (await open(local, v(1, 1))).s().dispose();
  const h = await open(local, v(2, 2));
  board(h);
  h.s().termsAccept();
  expect(h.s().sheet).toEqual({ kind: 'polchg' });
  h.s().closeSheet();
  expect(h.s().sheet).toBeNull();
  h.s().dispose();
  const again = await open(local, v(2, 2));
  board(again);
  expect(again.s().sheet).toBeNull();
});

it('the server\'s own record of the agreement counts, both ways', async () => {
  const given = new FakeLocal();
  (await open(given, v(1))).s().dispose();
  const elsewhere = await open(given, v(2, null, 2));
  board(elsewhere);
  expect(elsewhere.s().sheet).toBeNull(); // agreed on another phone
  const older = await open(new FakeLocal(), v(2, null, 1));
  board(older);
  expect(older.s().sheet).toEqual({ kind: 'termschg' }); // this phone knows nothing, the server knows it was the older one
});

it('nothing rises over another sheet or behind the lock, another account has its own answer, and the deletion forgets it', async () => {
  const local = new FakeLocal();
  (await open(local, v(1))).s().dispose();
  const h = await open(local, undefined);
  board(h);
  h.s().openSheet({ kind: 'rights' });
  h.store.setState({ locked: true });
  h.say(v(2));
  h.store.setState({ sheet: null });
  expect(h.s().sheet).toBeNull();
  h.store.setState({ locked: false });
  expect(h.s().sheet).toEqual({ kind: 'termschg' });
  const other = await open(local, v(2), 'u2');
  board(other);
  expect(other.s().sheet).toBeNull();
  h.lock.can = 'ok';
  expect(await h.s().deleteAccount()).toBe('done');
  expect([local.getItem(termsKey('u1')), h.s().termsDue]).toEqual([null, null]);
});

it('a phone with no room keeps the answer for this run', async () => {
  const local = new FakeLocal();
  (await open(local, v(1))).s().dispose();
  const h = await open(local, v(2));
  board(h);
  local.full = true;
  h.s().termsAccept();
  h.say(v(2, 5));
  expect(h.s().sheet).toBeNull();
});

it.each([
  [{ terms: { version: 3, accepted: 2 }, policy: { version: 4 } }, v(3, 4, 2)],
  [{ policy: { version: 4 } }, v(null, 4)],
  [{ terms: { version: '3' }, policy: { version: 0 } }, null],
  [{ terms: null }, null], [{}, null], [null, null],
])('the versions in %j', (user, out) => { expect(legalVersionsOf(user)).toEqual(out); });
