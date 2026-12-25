// Google's own image is the button wherever a person confirms with Google: sign-in, and the export or deletion on a phone with no lock.
import React from 'react';
import { ExpAuthDialog } from '../../../pages/P9/v3/ExportSheets';
import { t } from '../../../i18n/v3/t';
import { GoogleButton } from '../GoogleButton';
import { PrimaryButton, UiProvider } from '../primitives';
import { accountMount } from './__fixtures__/accountMount';
import { act, byTestId, flat, render, texts, type Node } from './__fixtures__/rt';

const image = (root: Node) => root.findAll((n) => n.props.testID === 'google-image' && typeof n.type === 'string');
const never = () => new Promise<never>(() => undefined);

it('is the image at its own size in a target of 48, and while busy takes no press', async () => {
  const onPress = jest.fn();
  const r = await render(<UiProvider theme="night" lang="he"><GoogleButton label="G" busy={false} onPress={onPress} /></UiProvider>);
  const own = flat(image(r.root)[0]);
  expect(flat(byTestId(r.root, 'primary')[0])).toMatchObject({ minHeight: 48, minWidth: own.width, alignSelf: 'center' });
  await act(() => byTestId(r.root, 'primary')[0].props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  const busy = await render(<UiProvider theme="day" lang="he"><GoogleButton label="G" busy onPress={onPress} testID="g" /></UiProvider>);
  expect(byTestId(busy.root, 'g')[0].props).toMatchObject({ onPress: undefined, accessibilityState: { busy: true } });
});

it.each(['export', 'delete'] as const)('the Google variant of the %s confirmation has it beside cancel, and one press asks once', async (then) => {
  const h = await accountMount();
  h.signIn({ id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null });
  const asked = (then === 'export' ? jest.spyOn(h.s(), 'exportAll') : jest.spyOn(h.s(), 'deleteAccount')) as unknown as jest.SpyInstance;
  asked.mockImplementation(never);
  const r = await h.mount(<ExpAuthDialog then={then} />);
  expect(image(r.root)).toHaveLength(1);
  expect(r.root.findAllByType(PrimaryButton)).toHaveLength(0);
  const google = () => byTestId(r.root, 'expauth-google')[0];
  expect(google().props.accessibilityLabel).toBe(t('expauth.google.go', 'he'));
  await act(() => google().props.onPress());
  expect(asked.mock.calls).toEqual([[{ reauth: true }]]);
  expect(google().props.onPress).toBeUndefined();
  expect(texts(r.root)).toContain(t('si.google.busy', 'he'));
});
