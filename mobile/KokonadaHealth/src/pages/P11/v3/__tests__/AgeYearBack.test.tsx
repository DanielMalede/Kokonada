// RA-10: the year ends the choice and its sheet falls. Android's back in that fall stepped back to the month: its grid flashed on a
// sheet on its way out. Before the choice, back on the year steps to the month as ever (L986).
import { Animated, BackHandler } from 'react-native';
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { AgeScreen } from '../AgeScreen';

afterEach(() => { jest.restoreAllMocks(); });

it('back while the year\'s sheet falls changes nothing; the next time the picker opens, back steps to the month again', async () => {
  const ends: (() => void)[] = [];
  jest.spyOn(Animated, 'timing').mockImplementation((value, c) => ({
    start: (done?: (r: { finished: boolean }) => void) => { ends.push(() => { (value as Animated.Value).setValue(c.toValue as number); done?.({ finished: true }); }); },
    stop: () => undefined, reset: () => undefined,
  }) as never);
  const hardware: (() => unknown)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => { const press = () => fn({} as never); hardware.push(press); return { remove: () => { hardware.splice(hardware.indexOf(press), 1); } } as never; });
  const h = await accountMount();
  h.store.setState({ ageBounds: () => ({ min: 1988, max: 1991 }) });
  const { root } = await h.mount(<AgeScreen />);
  const settle = async () => { while (ends.length) await act(() => ends.splice(0).forEach((end) => end())); };
  const press = (id: string) => act(() => byTestId(root, id)[0].props.onPress());
  const back = () => act(() => hardware[hardware.length - 1]?.());
  const shown = (id: string) => byTestId(root, id).length > 0;
  const year = async () => {
    await press('age-year');
    await act(() => root.findAll((n) => n.props.testID === 'sheet-body' && typeof n.type === 'string')[0].props.onLayout({ nativeEvent: { layout: { height: 300 } } }));
    await flushAll();
    await settle();
  };
  await year();
  await press('age-y-1990');
  expect([shown('age-y-1990'), ends.length > 0]).toEqual([true, true]); // it falls as it stands
  await back();
  expect([shown('age-y-1990'), shown('age-m-1')]).toEqual([true, false]);
  await settle();
  expect([shown('age-y-1990'), shown('age-m-1')]).toEqual([false, false]);
  await year();
  await back();
  expect([shown('age-y-1990'), shown('age-m-1')]).toEqual([false, true]);
});
