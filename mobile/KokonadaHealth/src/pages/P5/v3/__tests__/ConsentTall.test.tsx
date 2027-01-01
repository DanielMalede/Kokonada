// UI-1126 (prototype :515, :212): the consent sheet is 86% high whatever is in it, and from large text (130%) it takes the
// whole screen with square corners, its two buttons staying in the sheet's own bar above the system bar.
import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { ConsentScreen } from '../ConsentScreen';

const panel = (root: any) => StyleSheet.flatten(root.findAll((n: any) => n.props.testID === 'consent-sheet-frame.panel' && typeof n.type === 'string')[0].props.style);

async function at(fontScale: number) {
  const h = await harness();
  const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={fontScale}><ConsentScreen /></PGProvider>);
  return { h, r };
}

describe('the consent sheet is tall', () => {
  it('86% of the screen at 100% text, not as high as its content', async () => {
    const { r } = await at(1);
    const s = panel(r.root);
    expect(s.height).toBeCloseTo(Dimensions.get('window').height * 0.86, 0);
  });
  it('the whole screen from 130% text, square cornered, with the choices still in the sheet', async () => {
    const { r } = await at(1.3);
    const s = panel(r.root);
    expect(s.height).toBeCloseTo(Dimensions.get('window').height, 0);
    expect(s.borderTopLeftRadius).toBe(0);
    expect(r.root.findAll((n: any) => n.props.testID === 'consent-choices').length).toBeGreaterThan(0);
  });
});
