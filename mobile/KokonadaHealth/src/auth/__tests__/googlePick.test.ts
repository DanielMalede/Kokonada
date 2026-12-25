// MB-788: the Google account to link is picked in Google's own window. The SDK answers without one while it is signed in, so it is
// signed out first; the stand-in below keeps that rule.
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { googlePick } from '../auth';

const mockSdk = { signedIn: true, windows: 0 };
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(), hasPlayServices: jest.fn(async () => true),
    signOut: jest.fn(async () => { mockSdk.signedIn = false; }),
    signIn: jest.fn(async () => { if (!mockSdk.signedIn) mockSdk.windows += 1; mockSdk.signedIn = true; return { type: 'success', data: { idToken: 'tok' } }; }),
  },
}));
jest.mock('../session', () => ({ authSession: { clear: jest.fn() } }));

beforeEach(() => Object.assign(mockSdk, { signedIn: true, windows: 0 }));

it('the window is shown although Google remembers an account here', async () => {
  expect(await googlePick()).toEqual({ type: 'idToken', stage: 'google', idToken: 'tok' });
  expect(mockSdk.windows).toBe(1);
});

it('a window that was closed is a cancel', async () => {
  (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
  expect(await googlePick()).toEqual({ type: 'cancelled', stage: 'google' });
});
