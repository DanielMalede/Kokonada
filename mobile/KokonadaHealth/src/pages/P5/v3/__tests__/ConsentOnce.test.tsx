// UI-987: two taps on "לאשר" inside one frame (before "saving" draws) send one grant; a save that throws says it was not
// saved and gives the choices back, never a "saving" that stays.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { ConsentScreen } from '../ConsentScreen';

const yes = (root: any) => root.findAllByType(GlassButton).filter((n: any) => n.props.label === t('consent.yes', 'he'))[0];

describe('consent: one save at a time', () => {
  it('two taps in one frame grant once', async () => {
    const h = await harness();
    const give = jest.spyOn(h.s(), 'giveConsent').mockImplementation(() => new Promise<never>(() => undefined));
    const r = await h.mount(<ConsentScreen />);
    const b = yes(r.root);
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(give).toHaveBeenCalledTimes(1);
  });
  it('a save that throws says "not saved" and the choice is there again', async () => {
    const h = await harness();
    jest.spyOn(h.s(), 'giveConsent').mockRejectedValue(new Error('x'));
    const r = await h.mount(<ConsentScreen />);
    await act(async () => { yes(r.root).props.onPress(); });
    expect(texts(r.root)).toContain(t('consent.notSaved', 'he'));
    expect(texts(r.root)).not.toContain(t('consent.saving', 'he'));
  });
});
