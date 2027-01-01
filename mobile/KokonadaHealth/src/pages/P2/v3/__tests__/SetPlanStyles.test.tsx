// UI-1146 (audit4 row 8, prototype GCHIPS :1232, setplan :1290): the next set's style chips carry the check on a chosen one;
// with three chosen the rest dim and are told disabled, and the sheet says why ("בחרת 3…"); a style left out in the settings
// is drawn dimmed and disabled, with the prototype's note, instead of missing.
import React from 'react';
import { act, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { Chip } from '../../../../design/pg/components/Selection';
import { t } from '../../../../i18n/v3/t';
import { SetPlanSheet } from '../BoardSheets';

const chip = (root: any, label: string) => root.findAllByType(Chip).find((c: any) => c.props.label === label);

async function sheet(exclude: string[] = []) {
  const h = await harness();
  await act(() => h.store.setState((s: any) => ({ nextPlan: { ...s.nextPlan, persistent: { ...s.nextPlan.persistent, excludeStyles: exclude }, oneShot: { ...s.nextPlan.oneShot, styles: null } } }) as never));
  h.s().openSheet({ kind: 'setplan' });
  const r = await h.mount(<SetPlanSheet />);
  return { h, r };
}

describe('the next set\'s style chips', () => {
  it('a chosen style carries the check', async () => {
    const { r } = await sheet();
    await press(r.root, t('style.pop', 'he'));
    expect(chip(r.root, t('style.pop', 'he')).props.multi).toBe(true);
    expect(chip(r.root, t('style.pop', 'he')).props.selected).toBe(true);
  });

  it('three chosen: the rest are disabled, and the sheet says why', async () => {
    const { r } = await sheet();
    expect(texts(r.root)).not.toContain(t('genres.full', 'he'));
    for (const k of ['pop', 'rock', 'indie']) await press(r.root, t(`style.${k}` as never, 'he'));
    expect(chip(r.root, t('style.jazz', 'he')).props.disabled).toBe(true);
    expect(chip(r.root, t('style.pop', 'he')).props.disabled).toBeFalsy();
    expect(texts(r.root)).toContain(t('genres.full', 'he'));
    await press(r.root, t('style.pop', 'he'));
    expect(chip(r.root, t('style.jazz', 'he')).props.disabled).toBeFalsy();
    expect(texts(r.root)).not.toContain(t('genres.full', 'he'));
  });

  it('a style left out in the settings is drawn disabled, with the note', async () => {
    const { r } = await sheet(['metal']);
    const metal = chip(r.root, t('style.metal', 'he'));
    expect(metal).toBeDefined();
    expect(metal.props.disabled).toBe(true);
    expect(texts(r.root)).toContain(t('plan.excludedNote', 'he'));
  });

  it('none left out: no note', async () => {
    const { r } = await sheet();
    expect(texts(r.root)).not.toContain(t('plan.excludedNote', 'he'));
  });
});
