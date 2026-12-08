import { noticeActionLayout } from '../actionLayout.ts';

// Build note E (the architect's round-3 G4 co-sign, DEC-198): the two actions stack when they do not fit one row, decided
// from the widths React Native measured, never from a font-scale literal. The link sits first in both layouts.

describe('noticeActionLayout: one row, or stacked, from the measured widths', () => {
  const GAP = 16;

  it('two actions that fit the column with the gap between them share one row', () => {
    expect(noticeActionLayout(300, [120, 80], GAP)).toBe('row');
  });

  it('the boundary fits: the two widths plus the gap exactly the column', () => {
    expect(noticeActionLayout(216, [120, 80], GAP)).toBe('row');
  });

  it('one dp over the column stacks them', () => {
    expect(noticeActionLayout(215, [120, 80], GAP)).toBe('stack');
  });

  it('the gap counts: two labels that fit only without it stack', () => {
    expect(noticeActionLayout(205, [120, 80], GAP)).toBe('stack');
  });

  it('a label as wide as the column on its own (it wraps there) stacks', () => {
    expect(noticeActionLayout(300, [300, 60], GAP)).toBe('stack');
  });

  it('until the column and both actions are measured, they stack: a stacked pair never runs past the column', () => {
    expect(noticeActionLayout(null, [120, 80], GAP)).toBe('stack');
    expect(noticeActionLayout(300, [null, 80], GAP)).toBe('stack');
    expect(noticeActionLayout(300, [120, null], GAP)).toBe('stack');
  });

  it('no action, or one, is never a question of stacking: one row', () => {
    expect(noticeActionLayout(null, [], GAP)).toBe('row');
    expect(noticeActionLayout(null, [null], GAP)).toBe('row');
    expect(noticeActionLayout(10, [500], GAP)).toBe('row');
  });

  it('reads no font scale: the same widths give the same layout whatever the scale was that drew them', () => {
    // The rule's whole input is the three widths and the gap (its arity), so a scale cannot enter it.
    expect(noticeActionLayout.length).toBe(3);
  });
});

describe('glyphOffset is gone (D352-1)', () => {
  it('no helper derives a line from token × font scale: Android 14 and later scale text non-linearly', () => {
    expect((require('../actionLayout.ts') as Record<string, unknown>).glyphOffset).toBeUndefined();
  });
});
