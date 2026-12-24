// MG-330, MG-331, MG-412 (prototype .code, L102): the six-digit field draws six 28 dp dashes on a 40 step under 240 dp of tabular digits.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { EntryField } from '../entryKit';
import { M } from '../entryMetrics';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('the code field', () => {
  it('six dashes of 28 on a 40 step, 240 wide, tabular digits', async () => {
    const h = await harness();
    const r = await h.mount(<EntryField label="קוד" value="12" onChangeText={() => {}} testID="code-field" code />);
    const dashes = host(r.root, 'code-dash');
    expect(dashes).toHaveLength(6);
    expect(StyleSheet.flatten(dashes[0].props.style)).toMatchObject({ width: M.dashLen, height: M.dashH });
    expect(StyleSheet.flatten(host(r.root, 'code-dashes')[0].props.style).width).toBe(M.dashStep * 6);
    expect(StyleSheet.flatten(host(r.root, 'code-field')[0].props.style).fontVariant).toEqual(['tabular-nums']);
  });
  it('a plain field has no dashes', async () => {
    const h = await harness();
    const r = await h.mount(<EntryField label="מייל" value="" onChangeText={() => {}} testID="email-field" />);
    expect(host(r.root, 'code-dash')).toHaveLength(0);
  });
});
