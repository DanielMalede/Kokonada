// UI-1122 (A11Y-06): the mood list goes to two columns from large text (prototype :211, .fsL .sheet repeat(4) -> repeat(2)),
// so a word is never cut in the middle of itself; four at 100%.
import React from 'react';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { PICK_MOODS, PickSheet } from '../BoardSheets';

const rows = (root: any) => root.findAll((n: any) => typeof n.type === 'string' && /^pick-row\.\d+$/.test(n.props.testID ?? ''));

describe('the mood list by text size', () => {
  it.each([[1, 4], [1.3, 2], [2, 2]])('at %s the rows hold %s', async (fontScale, cols) => {
    const h = await harness();
    h.s().openSheet({ kind: 'pick' } as never);
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={fontScale}><PickSheet /></PGProvider>);
    const all = rows(r.root);
    expect(PICK_MOODS).toHaveLength(16); // :335 leaves the centre out
    expect(all).toHaveLength(PICK_MOODS.length / cols);
    for (const row of all) expect(row.findAll((n: any) => typeof n.type === 'string' && /^pick-tile\./.test(n.props.testID ?? ''))).toHaveLength(cols);
  });
});
