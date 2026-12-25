// MB-787: one confirmation, never two: from Android 13 the phone shows its own, and a copy that failed says so (W-03: it used to say nothing).
import { accountHarness } from './__fixtures__/accountHarness';

it.each([[true, 'nomail.copiedInfo'], ['shown', undefined], [false, 'nomail.copyFailed']] as const)('the phone answers %s: the toast is %s', async (answer, key) => {
  const h = await accountHarness();
  h.phone.copyAnswer = answer;
  await h.s().copySupport('details');
  expect([h.phone.copied, h.s().toast?.key]).toEqual([[h.phone.supportDetails()], key]);
  h.s().dispose();
});

// MB-840, prototype :1124, :1125: each button says what it copied.
it('the address has its own words', async () => {
  const h = await accountHarness();
  h.phone.copyAnswer = true;
  await h.s().copySupport('address');
  expect(h.s().toast?.key).toBe('nomail.copiedAddr');
  h.s().dispose();
});
