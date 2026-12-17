// T-10 contrast, computed from the tokens. The reference values are the contract's own, quoted in its README § 2.
import { PEBBLE } from '../../tokens/pebble.generated';
import { contrastOn } from '../colour';
import type { Theme } from '../mood';

const themes: Theme[] = ['night', 'day'];
const MIN_TEXT = 4.5;
const MIN_NON_TEXT = 3;
// docs/contracts/tokens/README.md § 2, T-10
const REFERENCE = {
  night: { 1: 17.2, 2: 12.1, 3: 9.0 },
  day: { 1: 16.1, 2: 8.2, 3: 5.1 },
} as const;
const REFERENCE_PRIMARY = { night: 15.4, day: 17.5 } as const;
const REFERENCE_DAY_CONTROL_BORDER = 3.9;

describe.each(themes)('T-10 text on the ground, %s', (theme) => {
  const t = PEBBLE.themes[theme];
  it.each([1, 2, 3] as const)('text.%i is at least 4.5:1', (level) => {
    expect(contrastOn(t.text[level], t.ground)).toBeGreaterThanOrEqual(MIN_TEXT);
  });
  it.each([1, 2, 3] as const)('text.%i matches the contract reference (within 0.15)', (level) => {
    expect(Math.abs(contrastOn(t.text[level], t.ground) - REFERENCE[theme][level])).toBeLessThan(0.15);
  });
  it('the primary button text on its fill is at least 4.5:1 and matches the reference', () => {
    const r = contrastOn(t.primary.text, t.primary.fill);
    expect(r).toBeGreaterThanOrEqual(MIN_TEXT);
    expect(Math.abs(r - REFERENCE_PRIMARY[theme])).toBeLessThan(0.15);
  });
  it('the secondary text on the primary fill is at least 4.5:1 (OPEN-12)', () => {
    expect(contrastOn(t.primary.textSecondary, t.primary.fill)).toBeGreaterThanOrEqual(MIN_TEXT);
  });
  it('the focus ring is a non-text contrast of at least 3:1 on the ground', () => {
    expect(contrastOn(t.focusRing, t.ground)).toBeGreaterThanOrEqual(MIN_NON_TEXT);
  });
  it('the selected ring is a non-text contrast of at least 3:1 on the ground', () => {
    expect(contrastOn(t.selected.ring, t.ground)).toBeGreaterThanOrEqual(MIN_NON_TEXT);
  });
  it('the disclosure notice text on its fill (over the ground) is at least 4.5:1', () => {
    const fill = t.disclosureNotice.fill;
    // the fill is translucent: the notice sits over the ground at worst
    const under = { hex: t.ground.hex };
    const shown = { hex: fill.hex, alpha: fill.alpha };
    const bg = compositeHex(shown, under);
    expect(contrastOn(t.disclosureNotice.text, { hex: bg })).toBeGreaterThanOrEqual(MIN_TEXT);
  });
});

describe('T-10 the day control border against the sheet fill', () => {
  it('is at least 3:1 and matches the reference 3.9 at alpha .55 (OPEN-10)', () => {
    const day = PEBBLE.themes.day;
    const sheet = { hex: compositeHex(day.glass.fallbackSheetFill, day.ground) };
    const r = contrastOn(day.controlBorder, sheet);
    expect(day.controlBorder.alpha).toBe(0.55);
    expect(r).toBeGreaterThanOrEqual(MIN_NON_TEXT);
    expect(Math.abs(r - REFERENCE_DAY_CONTROL_BORDER)).toBeLessThan(0.15);
  });
});

/** `top` over an opaque `under` as #RRGGBB (for a second contrast step). */
function compositeHex(top: { hex: string; alpha?: number }, under: { hex: string }): string {
  const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = top.alpha ?? 1;
  const t = ch(top.hex);
  const u = ch(under.hex);
  // eslint-disable-next-line kokonada/no-color-literals -- the test's own reference blend, written independently of the code under test
  return `#${t.map((v, i) => Math.round(v * a + u[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
}
