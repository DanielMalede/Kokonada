// MB-825: Play services that never answer Google's sign-out: the session is cleared all the same, and the sign-out ends.
import { signOut } from '../auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { authSession } from '../session';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), signOut: jest.fn() }, statusCodes: {}, isErrorWithCode: () => false,
}));
jest.mock('../session', () => ({ authSession: { clear: jest.fn() } }));

const google = GoogleSignin.signOut as jest.Mock;
const clear = authSession.clear as jest.Mock;
const order: string[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  order.length = 0;
  clear.mockReset().mockImplementation(async () => { order.push('session'); });
  google.mockReset().mockImplementation(() => { order.push('google'); return new Promise(() => undefined); });
});
afterEach(() => { jest.useRealTimers(); });

it('the session is cleared at once, Google is still asked, and three seconds later the sign-out is over', async () => {
  let over = false;
  const out = signOut().then(() => { over = true; });
  await jest.advanceTimersByTimeAsync(2_999);
  expect([order, over]).toEqual([['session', 'google'], false]);
  await jest.advanceTimersByTimeAsync(1);
  await out;
  expect(over).toBe(true);
});

it('a keychain that refuses is still said, and Google is signed out all the same', async () => {
  clear.mockRejectedValueOnce(new Error('keychain'));
  google.mockImplementationOnce(async () => { order.push('google'); });
  await expect(signOut()).rejects.toThrow('keychain');
  expect(order).toEqual(['google']);
});
