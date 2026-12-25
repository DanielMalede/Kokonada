// BE-792 (http.md H-42): "sign out the others" is signed by this phone. A session bound to no phone is told what helps, a
// new sign-in; any other refusal keeps the words the sheet had. Nothing of the session changes on either.
import { accountHarness } from './__fixtures__/accountHarness';

it.each([
  ['CONFLICT', 'expired.title'],
  ['BAD_REQUEST', 'notme.failed'],
  ['CANNOT_SIGN', 'notme.failed'],
  ['UNAVAILABLE', 'notme.failed'], // RA-317: 503, the server could not check just now
])('%s says %s, and the person stays signed in', async (code, key) => {
  const h = await accountHarness({ signedIn: true });
  h.s().go('vault');
  const before = h.s().session;
  h.account.revokeRefusal = code;
  expect(await h.s().notMe()).toBe('failed');
  expect([h.s().toast?.key, h.s().screen, h.account.revoked]).toEqual([key, 'vault', []]);
  expect(h.s().session).toEqual(before);
});
