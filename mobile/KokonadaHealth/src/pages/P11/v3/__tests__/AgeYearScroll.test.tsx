// The year list really scrolls to its centre (prototype :1394, :964): AgeYearList.test.tsx pins the arithmetic alone, so the call
// that uses it could go and nothing would say so. React Native's jest ScrollView records scrollTo on its instance.
import React from 'react';
import { accountMount, act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { space } from '../../../../app/theme/pebble';
import { AgeScreen } from '../AgeScreen';
import { nearestYearIndex, yearScrollOffset } from '../ageYears';

const ROW = 48;
const VIEW = 160; // low, so the centre is below the top whatever the current year is

async function open() {
  const h = await accountMount();
  const r = await h.mount(<AgeScreen />);
  const press = (id: string) => act(() => byTestId(r.root, id)[0].props.onPress());
  await press('age-month');
  await press('age-m-5'); // leads to the year
  const list = () => r.root.findAll((n) => n.props.testID === 'age-year-list' && typeof (n.instance as { scrollTo?: unknown } | null)?.scrollTo === 'function')[0];
  const scrollTo = () => (list().instance as unknown as { scrollTo: jest.Mock }).scrollTo;
  const years = [...new Set(r.root.findAll((n) => /^age-y-\d{4}$/.test(String(n.props.testID))).map((n) => Number(String(n.props.testID).slice(6))))];
  const layOut = () => act(() => {
    const h48 = (height: number) => ({ nativeEvent: { layout: { height } } });
    list().props.onLayout(h48(VIEW));
    list().findAll((n) => typeof n.props.onLayout === 'function' && n.props.testID !== 'age-year-list')[0].props.onLayout(h48(ROW));
  });
  const offsetOf = (year: number) => yearScrollOffset(nearestYearIndex(years, year), ROW, space.s8, VIEW);
  return { press, scrollTo, layOut, offsetOf };
}

it('once laid out it stands on 2000; opened again it stands on the chosen year', async () => {
  const { press, scrollTo, layOut, offsetOf } = await open();
  scrollTo().mockClear();
  await layOut();
  expect(offsetOf(2000)).toBeGreaterThan(0);
  expect(scrollTo()).toHaveBeenLastCalledWith({ y: offsetOf(2000), animated: false });

  await press('age-y-1980'); // ends the choice and closes the list
  await press('age-year');
  expect(offsetOf(1980)).toBeGreaterThan(offsetOf(2000));
  expect(scrollTo()).toHaveBeenLastCalledWith({ y: offsetOf(1980), animated: false });
});
