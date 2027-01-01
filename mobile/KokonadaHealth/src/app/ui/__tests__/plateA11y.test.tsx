// UI-1121 (A11Y-04): the plate said "adjustable" and "a touch marks how you feel", and TalkBack can do neither (no increment or
// decrement action, a double tap has no point). It is a button, and its hint names the list button, the way that works.
import React from 'react';

import { harness } from './__fixtures__/harness';
import { Plate } from '../Pebble';
import { SessionScreen } from '../../../pages/P2/v3/SessionScreen';
import { t } from '../../../i18n/v3/t';

const plateOf = (root: any) => root.findAll((n: any) => n.props.testID === 'plate' && typeof n.props.onPress === 'function')[0];

describe('the plate for TalkBack', () => {
  it('is a button, never an adjustable with no actions', async () => {
    const h = await harness();
    const r = await h.mount(<Plate taps={[]} onTap={() => undefined} label="x" hint="y" />);
    const p = plateOf(r.root);
    expect(p.props.accessibilityRole).toBe('button');
    expect(p.props.accessibilityHint).toBe('y');
  });
  it('on the board its hint sends the person to "בחירה מרשימה"', async () => {
    const h = await harness();
    const r = await h.mount(<SessionScreen />);
    const hint = plateOf(r.root).props.accessibilityHint as string;
    expect(hint).toBe(t('session.plateHint', 'he', { pick: t('session.pick', 'he') }));
    expect(hint).toContain(t('session.pick', 'he'));
  });
});
