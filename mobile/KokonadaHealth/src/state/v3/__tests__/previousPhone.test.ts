// BE-850: what the phone reads of the server's "phone before this one", and whose it is on a phone two people use.
import { AuthSession } from '../../../auth/authSession';
import { createCurrentUserStore } from '../../../auth/currentUser';
import { signedInOf } from '../../../app/sessionWatch';
import { phoneAgo, previousPhoneOf } from '../previousPhone';

const SENT = { model: 'Pixel 6', platform: 'android', signedOutAt: '2026-12-20T08:00:00.000Z', how: 'replaced' };

it('reads the four fields and nothing else', () => {
  expect(previousPhoneOf({ previousPhone: { ...SENT, installationId: 'x', ip: 'y' } })).toEqual(SENT);
  expect(previousPhoneOf({ previousPhone: { ...SENT, how: 'something_new' } })?.how).toBe('signed_out');
  expect(previousPhoneOf({ previousPhone: { ...SENT, model: ' Pi\u202exel\n6 ' } })?.model).toBe('Pixel6');
});

it.each([
  undefined, null, 'Pixel 6', { ...SENT, model: ' ' }, { ...SENT, model: 6 }, { ...SENT, platform: 'ios' }, { ...SENT, signedOutAt: 'x' }, { ...SENT, signedOutAt: undefined },
])('%p is no phone', (previousPhone) => {
  expect(previousPhoneOf({ previousPhone })).toBeNull();
});
it('no details at all are no phone', () => { expect(previousPhoneOf(null)).toBeNull(); });

it('counts calendar days on this phone\'s clock, and drops it after 30', () => {
  const p = previousPhoneOf({ previousPhone: { ...SENT, signedOutAt: new Date(2026, 11, 20, 23, 50).toISOString() } })!;
  expect(phoneAgo(p, new Date(2026, 11, 20, 23, 55))).toBe(0);
  expect(phoneAgo(p, new Date(2026, 11, 21, 0, 5))).toBe(1);
  expect(phoneAgo(p, new Date(2026, 11, 23, 12, 0))).toBe(3);
  expect(phoneAgo(p, new Date(2026, 11, 20, 12, 0))).toBe(0); // this phone's clock runs behind
  expect(phoneAgo(p, new Date(2027, 0, 19, 23, 50))).toBeNull();
});

it('two accounts on one phone: the second never sees the first one\'s earlier phone', async () => {
  const [A, B] = ['a'.repeat(24), 'b'.repeat(24)];
  const session = new AuthSession({ loadTokens: async () => null, saveTokens: async () => undefined, clearTokens: async () => undefined, refreshEndpoint: async () => ({ kind: 'dead' }) });
  const users = createCurrentUserStore();
  const who = (id: string) => ({ id, displayName: 'D', email: `${id[0]}@example.com` });
  await session.setSession({ v: 2, access: 'a', refresh: 'ra', uid: A });
  users.getState().setUser({ ...who(A), previousPhone: SENT });
  expect(signedInOf(session, users)?.previousPhone).toEqual(SENT);
  await session.setSession({ v: 2, access: 'b', refresh: 'rb', uid: B });
  expect(signedInOf(session, users)).toBeNull(); // the first one's details are still held: they are nobody's
  users.getState().setUser(who(B));
  expect(signedInOf(session, users)).toMatchObject({ accountId: B });
  expect(signedInOf(session, users)).not.toHaveProperty('previousPhone');
});
