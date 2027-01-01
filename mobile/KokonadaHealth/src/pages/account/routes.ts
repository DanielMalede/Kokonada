// The account route table track 2 mounts (docs/contracts/README.md § track 6). Route names only: the screens are
// built through /page. Email accounts ship behind EMAIL_ACCOUNTS_ENABLED, off, matching the server's flag of the
// same name (the email routes answer 404 there while it is off).

export const EMAIL_ACCOUNTS_ENABLED = false;

const EVERY_ACCOUNT = ['account.sessions', 'account.stepUp'] as const;
const EMAIL_ONLY = [
  'account.emailSignIn', 'account.signup', 'account.verifyCode', 'account.resetPassword',
  'account.changePassword', 'account.changeEmail',
] as const;

export type AccountRoute = typeof EVERY_ACCOUNT[number] | typeof EMAIL_ONLY[number];
export const ACCOUNT_ROUTES: readonly AccountRoute[] = [...EVERY_ACCOUNT, ...EMAIL_ONLY];

export function accountRoutes(opts: { emailAccounts: boolean } = { emailAccounts: EMAIL_ACCOUNTS_ENABLED }): AccountRoute[] {
  return opts.emailAccounts ? [...EVERY_ACCOUNT, ...EMAIL_ONLY] : [...EVERY_ACCOUNT];
}
