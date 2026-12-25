// UI-1002 (LOOK-1 findings 8 and 9): the board's two pills speak in two tones (prototype :530 the context pill, :1259 PLANP):
// the quiet part in the second tone, the chosen value in the first. Their label for TalkBack is one sentence.
import React from 'react';
import { render } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { PGText } from '../../../../design/pg/components/PGText';
import { Pressable48 } from '../../../../design/pg/components/Pressable48';

// The label TalkBack reads is the one on the pressable, not the pill's own prop (r23: the test read the pill's prop).
const pressOf = (root: any) => root.findAllByType(Pressable48)[0];
import { TwoTonePill } from '../TwoTonePill';

describe('TwoTonePill', () => {
  it('the quiet part in tone 2, the strong part in tone 1, both 500', async () => {
    const r = await render(<PGProvider theme="night" direction="rtl"><TwoTonePill testID="p" quiet="40 דק׳" strong="· יציב" accessibilityLabel="הסט הבא" onPress={() => undefined} /></PGProvider>);
    const runs = r.root.findAllByType(PGText).map((n: any) => ({ text: n.props.children, tone: n.props.tone ?? 1, weight: n.props.weight }));
    expect(runs).toEqual([{ text: '40 דק׳', tone: 2, weight: 500 }, { text: '· יציב', tone: 1, weight: 500 }]);
    expect(pressOf(r.root).props.accessibilityLabel).toBe('הסט הבא');
  });
  it('without a strong part: the quiet run alone, and it is the label', async () => {
    const r = await render(<PGProvider theme="night" direction="rtl"><TwoTonePill testID="p" quiet="הקשר · לא חובה" onPress={() => undefined} /></PGProvider>);
    const runs = r.root.findAllByType(PGText).map((n: any) => [n.props.children, n.props.tone]);
    expect(runs).toEqual([['הקשר · לא חובה', 2]]);
    expect(pressOf(r.root).props.accessibilityLabel).toBe('הקשר · לא חובה');
  });
});
