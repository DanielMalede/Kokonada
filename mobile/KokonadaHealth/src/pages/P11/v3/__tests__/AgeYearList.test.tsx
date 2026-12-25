// LOOK-1 finding 7 (prototype :964 agem, :1394): after the month the year list opens at once, and it opens centred on the chosen
// year, or on 2000.
import React from 'react';
import { accountMount, act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { AgeScreen } from '../AgeScreen';
import { nearestYearIndex, yearScrollOffset } from '../ageYears';

describe('the year list', () => {
  it('centres on 2000 when no year is chosen, on the nearest year when 2000 is out of range, and on the chosen year', () => {
    const years = [2010, 2009, 2008, 2007, 2006, 2005, 2004, 2003, 2002, 2001, 2000, 1999, 1998];
    expect(years[nearestYearIndex(years, 2000)]).toBe(2000);
    expect(years[nearestYearIndex(years, 2007)]).toBe(2007);
    expect(nearestYearIndex([1999, 1998], 2000)).toBe(0);
    expect(nearestYearIndex([], 2000)).toBe(0);
  });
  it('the offset puts the row in the middle and never goes above the top', () => {
    const ROW = 48; const GAP = 8; const VIEW = 340;
    expect(yearScrollOffset(0, ROW, GAP, VIEW)).toBe(0);
    expect(yearScrollOffset(40, ROW, GAP, VIEW)).toBe(10 * (ROW + GAP) - (VIEW - ROW) / 2);
    expect(yearScrollOffset(3, ROW, GAP, VIEW)).toBe(0);
  });
});

describe('the age check', () => {
  it('choosing a month opens the year list at once', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    expect(byTestId(r.root, 'age-m-5')).toHaveLength(1);
    await act(() => byTestId(r.root, 'age-m-5')[0].props.onPress());
    expect(byTestId(r.root, 'age-m-5')).toHaveLength(0);
    expect(r.root.findAll((n) => typeof n.props.testID === 'string' && /^age-y-\d{4}$/.test(n.props.testID)).length).toBeGreaterThan(10);
    expect(texts(r.root)).toContain('מאי');
  });
});
