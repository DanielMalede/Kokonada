// D-8 and D-9 of the account review, and A11Y-06 (prototype :211). The age choices and the terms tick outlive a read of the policy
// (kept above the screen, in memory only), and a tick never survives a change of the words it was given under.
import React from 'react';
import { accountMount, act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { SignInScreen } from '../SignInScreen';
import { AgeScreen } from '../AgeScreen';
import { entryDraft } from '../../../P12/v3/entryDraft';

const he = (k: StrKey) => t(k, 'he');
type Mounted = { root: Node; unmount: () => void };
const pick = async (r: Mounted, month: number, year: number) => {
  await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
  await press(r.root, he(`month.${month}` as StrKey));
  await press(r.root, String(year));
};
const ticked = (r: Mounted) => byTestId(r.root, 'age-consent')[0].props.accessibilityState.checked as boolean;

beforeEach(() => entryDraft.clear());

describe('D-8: a tick is not an agreement to other words', () => {
  it('ticking as an adult and then choosing a year that makes the person 17 clears the tick, because the words now also keep the month they turn 18', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await pick(r, 3, 1990);
    await act(() => byTestId(r.root, 'age-consent')[0].props.onPress());
    expect(ticked(r)).toBe(true);
    await act(() => byTestId(r.root, 'age-year')[0].props.onPress());
    await press(r.root, String(h.s().ageBounds().max - 16));
    expect(texts(r.root)).toContain(he('age.consent18'));
    expect(ticked(r)).toBe(false);
  });
  it('a change that leaves the words as they were keeps the tick', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await pick(r, 3, 1990);
    await act(() => byTestId(r.root, 'age-consent')[0].props.onPress());
    await act(() => byTestId(r.root, 'age-year')[0].props.onPress());
    await press(r.root, '1985');
    expect(ticked(r)).toBe(true);
  });
});

describe('D-9: reading the policy keeps what was entered', () => {
  it('month, year and tick are still there after the policy and back (the screen is gone and drawn again)', async () => {
    const h = await accountMount();
    const first = await h.mount(<AgeScreen />);
    await pick(first, 3, 1990);
    await act(() => byTestId(first.root, 'age-consent')[0].props.onPress());
    await press(first.root, he('age.privacy'));
    expect(h.s().screen).toBe('doc');
    await act(() => first.unmount());
    const again = await h.mount(<AgeScreen />);
    expect(texts(again.root)).toContain(he('month.3' as StrKey));
    expect(texts(again.root)).toContain('1990');
    expect(ticked(again)).toBe(true);
  });
  it('nothing is kept once the check has been passed, or when the person is signed in', async () => {
    const h = await accountMount();
    const first = await h.mount(<AgeScreen />);
    await pick(first, 3, 1990);
    await act(() => byTestId(first.root, 'age-consent')[0].props.onPress());
    await press(first.root, he('common.continue'));
    expect(h.s().screen).toBe('signin');
    await act(() => first.unmount());
    const again = await h.mount(<AgeScreen />);
    expect(texts(again.root)).not.toContain('1990');
    expect(ticked(again)).toBe(false);
  });
  it('the terms tick on sign-in survives the policy; a signed-in account drops it', async () => {
    const h = await accountMount();
    const first = await h.mount(<SignInScreen />);
    await press(first.root, he('si.terms.check'));
    await act(() => byTestId(first.root, 'terms-link')[0].props.onPress());
    await act(() => first.unmount());
    const again = await h.mount(<SignInScreen />);
    expect(byTestId(again.root, 'terms-box')[0].props.accessibilityState.checked).toBe(true);
    await act(() => h.store.setState({ session: { id: 'someone' } } as never));
    await act(() => again.unmount());
    const last = await h.mount(<SignInScreen />);
    expect(byTestId(last.root, 'terms-box')[0].props.accessibilityState.checked).toBe(false);
  });
});

describe('A11Y-06: the pickers reflow from large text (prototype :211)', () => {
  it.each([[1, 'chip-grid-3'], [1.3, 'chip-grid-2'], [2, 'chip-grid-2']] as const)('at %s the months stand in a grid of the testID %s', async (scale, grid) => {
    const h = await accountMount();
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={scale}><AgeScreen /></PGProvider>);
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    expect(r.root.findAll((n) => n.props.testID === grid && typeof n.type === 'string')).toHaveLength(1);
  });
  it('the years go from four columns to two', async () => {
    const h = await accountMount();
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={2}><AgeScreen /></PGProvider>);
    await act(() => byTestId(r.root, 'age-year')[0].props.onPress());
    expect(r.root.findAll((n) => n.props.testID === 'chip-grid-2' && typeof n.type === 'string')).toHaveLength(1);
    expect(r.root.findAll((n) => n.props.testID === 'chip-grid-4' && typeof n.type === 'string')).toHaveLength(0);
  });
});
