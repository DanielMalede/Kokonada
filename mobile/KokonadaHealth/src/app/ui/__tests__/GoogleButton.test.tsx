// Google's own image is the button wherever a person confirms with Google: sign-in, the export on a phone with no lock, and the link.
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { ExpAuthDialog } from '../../../pages/P9/v3/ExportSheets';
import { t } from '../../../i18n/v3/t';
import { ACCOUNT_STRINGS } from '../../../i18n/v3/strings.account';
import { SignInScreen } from '../../../pages/P11/v3/SignInScreen';
import { GLinkSheet } from '../../../pages/P9/v3/GoogleLinkSheets';
import { GOOGLE_WORDS, GoogleButton } from '../GoogleButton';
import { PrimaryButton, UiProvider } from '../primitives';
import { accountMount } from './__fixtures__/accountMount';
import { act, byTestId, flat, render, texts, type Node } from './__fixtures__/rt';

const image = (root: Node) => root.findAll((n) => n.props.testID === 'google-image' && typeof n.type === 'string');
const never = () => new Promise<never>(() => undefined);

it('is the image at its own size in a target of 48, and while busy takes no press', async () => {
  const onPress = jest.fn();
  const r = await render(<UiProvider theme="night" lang="he"><GoogleButton hint="H" busy={false} onPress={onPress} /></UiProvider>);
  const own = flat(image(r.root)[0]);
  expect(flat(byTestId(r.root, 'primary')[0])).toMatchObject({ minHeight: 48, minWidth: own.width, alignSelf: 'center' });
  await act(() => byTestId(r.root, 'primary')[0].props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  const busy = await render(<UiProvider theme="day" lang="he"><GoogleButton hint="H" busy onPress={onPress} testID="g" /></UiProvider>);
  expect(byTestId(busy.root, 'g')[0].props).toMatchObject({ onPress: undefined, accessibilityState: { busy: true } });
});

it('the Google variant of the export confirmation has it beside cancel, and one press asks once', async () => {
  const h = await accountMount();
  h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
  const asked = jest.spyOn(h.s(), 'exportAll') as unknown as jest.SpyInstance;
  asked.mockImplementation(never);
  const r = await h.mount(<ExpAuthDialog />);
  expect(image(r.root)).toHaveLength(1);
  expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
  const google = () => byTestId(r.root, 'expauth-google')[0];
  await act(() => google().props.onPress());
  expect(asked.mock.calls).toEqual([[{ reauth: true }]]);
  expect(google().props.onPress).toBeUndefined();
  expect(texts(r.root)).toContain(t('si.google.busy', 'he'));
});

// UI-1138, WCAG 2.5.3 (label in name): a person who says or hears the button's name finds the words that are drawn on it.
describe('its name', () => {
  it('is the words Google drew on the picture, as they were read from it', () => {
    const readme = fs.readFileSync(path.resolve(__dirname, '../../../../assets/brand/google/README.md'), 'utf8');
    expect(GOOGLE_WORDS).toBe(/\*\*Words drawn:\*\* "([^"]+)"/.exec(readme)?.[1]);
  });

  const USES = [
    ['sign-in', 'primary', 'si.google', <SignInScreen key="s" />],
    ['the export', 'expauth-google', 'expauth.title', <ExpAuthDialog key="e" />],
    ['the link', 'glink-go', 'glink.title', <GLinkSheet key="l" />],
  ] as const;
  describe.each(['he', 'en'] as const)('%s', (lang) => {
    it.each(USES)('%s: the name is those words, and what a press does here is the hint', async (_use, id, hint, el) => {
      const h = await accountMount();
      h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
      h.store.setState({ lang });
      const r = await h.mount(el);
      expect(byTestId(r.root, id)[0].props).toMatchObject({ accessibilityLabel: 'Sign in with Google', accessibilityHint: t(hint, lang) });
    });
  });

  it.each([['the export', <ExpAuthDialog key="e" />], ['the link', <GLinkSheet key="l" />]] as const)('%s also says on the screen that Google is what confirms it', async (_use, el) => {
    const h = await accountMount();
    h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
    expect(texts((await h.mount(el)).root)).toContain('Google');
  });
});

// UI-1142: the confirmation is the export's alone; a deletion has its own dialog (DelDialog), so no other variant or word of it stays.
it('has no deletion variant: no word of it, and the dialog asks for the export whatever its caller says', async () => {
  expect(Object.keys(ACCOUNT_STRINGS)).not.toContain('expauth.deleteTitle');
  const h = await accountMount();
  h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
  const exp = jest.spyOn(h.s(), 'exportAll') as unknown as jest.SpyInstance;
  const del = jest.spyOn(h.s(), 'deleteAccount') as unknown as jest.SpyInstance;
  exp.mockImplementation(never);
  const r = await h.mount(<ExpAuthDialog {...({ then: 'delete' } as object)} />);
  await act(() => byTestId(r.root, 'expauth-google')[0].props.onPress());
  expect([exp.mock.calls.length, del.mock.calls.length]).toEqual([1, 0]);
});
