// P2 the next set's plan sheet, its direction (prototype setplan :1289, DIRS :1233, DGLY): a radio group of four rows, each its
// name and its line, the line it draws (DirectionGlyph) and the ring with a dot on the chosen one; the explanation of the line
// stands under the heading. "לא ללמוד מהסט הבא" is a switch row with its line.
import React from 'react';
import { Image } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { DirectionGlyph } from '../../../../design/pg/components/PGGlyph';
import { SetPlanSheet } from '../BoardSheets';

const radios = (root: any) => root.findAll((n: any) => n.props.accessibilityRole === 'radio' && typeof n.type === 'string');

describe('the set plan\'s direction', () => {
  it('four radio rows with their names, lines and glyphs, the chosen one checked', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    const group = r.root.findAll((n: any) => n.props.accessibilityRole === 'radiogroup' && typeof n.type === 'string');
    expect(group).toHaveLength(1);
    expect(group[0].props.accessibilityLabel).toBe('לאן הסט הולך');
    const rows = radios(r.root);
    expect(rows).toHaveLength(4);
    const all = texts(r.root);
    for (const line of ['Kokonada בוחרת', 'לפי מה שסימנת וההקשר. עם נתוני דופק יכולה להופיע הצעה בזמן הסט.', 'להישאר כאן', 'השירים נשארים באותה אנרגיה לאורך הסט.',
      'רך בהדרגה', 'השירים נעשים רכים יותר לאורך הסט.', 'חי בהדרגה', 'השירים נעשים חיים יותר לאורך הסט.']) expect(all).toContain(line);
    expect(all).toContain('הסט נבנה כקו אחד של אנרגיית השירים');
    expect(r.root.findAllByType(DirectionGlyph).map((g: any) => g.props.name)).toEqual(['auto', 'stay', 'down', 'up']);
    const chosen = h.s().nextPlan!.persistent.dir;
    expect(rows.map((n: any) => n.props.accessibilityState?.checked)).toEqual(['auto', 'stay', 'down', 'up'].map((d) => d === chosen));
    expect(r.root.findAllByType(Image).length).toBeGreaterThanOrEqual(4);
  });
  it('a press chooses its direction', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    const up = r.root.findAll((n: any) => n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function' && /^חי בהדרגה/.test(n.props.accessibilityLabel ?? ''));
    await act(() => up[0].props.onPress());
    expect(radios(r.root)[3].props.accessibilityState.checked).toBe(true);
  });
  it('"לא ללמוד מהסט הבא" is a switch row with its line', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'setplan' });
    const r = await h.mount(<SetPlanSheet />);
    const sw = r.root.findAll((n: any) => n.props.accessibilityRole === 'switch' && typeof n.type === 'string');
    expect(sw).toHaveLength(1);
    expect(texts(r.root)).toContain('הסט מתנגן כרגיל, והכפתורים וההצעות עובדים');
  });
});
