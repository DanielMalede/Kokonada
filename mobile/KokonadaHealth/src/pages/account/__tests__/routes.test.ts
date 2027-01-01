// The account route table that track 2 mounts (docs/contracts/README.md § track 6). Email accounts ship behind
// EMAIL_ACCOUNTS_ENABLED, off: while it is off, the table offers none of the email screens, so the Google
// sign-in stays the only way in. The sessions screen (sign out every other phone) works for every account.

import { ACCOUNT_ROUTES, EMAIL_ACCOUNTS_ENABLED, accountRoutes } from '../routes';

describe('account routes', () => {
  it('email accounts are off by default', () => expect(EMAIL_ACCOUNTS_ENABLED).toBe(false));

  it('off: only the screens every account uses', () => {
    expect(accountRoutes({ emailAccounts: false })).toEqual(['account.sessions', 'account.stepUp']);
  });

  it('on: the email screens join', () => {
    expect(accountRoutes({ emailAccounts: true })).toEqual([
      'account.sessions', 'account.stepUp',
      'account.emailSignIn', 'account.signup', 'account.verifyCode', 'account.resetPassword',
      'account.changePassword', 'account.changeEmail',
    ]);
  });

  it('the default follows the flag', () => {
    expect(accountRoutes()).toEqual(accountRoutes({ emailAccounts: EMAIL_ACCOUNTS_ENABLED }));
  });

  it('every route name is listed once', () => {
    expect(new Set(ACCOUNT_ROUTES).size).toBe(ACCOUNT_ROUTES.length);
  });
});
