// T-12 type rules, T-13 large text (the size table), T-14 reflow decisions, T-23 tabular numbers.
import { PEBBLE } from '../../tokens/pebble.generated';
import {
  FONT_SCALE_LARGE, FONT_SCALE_MAX, STEPS, bidiIsolate, fontStyleFor, lineHeightFor, maxFontSizeMultiplierFor, shouldStack, sizeSp,
  tabularNumbers, textProps, type Step,
} from '../typeScale';

const table = PEBBLE.typography.scale;
const SCALES = [
  ['100%', 1],
  ['130%', 1.3],
  ['200%', 2],
] as const;

describe('T-13 each scale token resolves to the contract table within 0.5sp', () => {
  it('knows the seven steps', () => {
    expect([...STEPS].sort()).toEqual(Object.keys(table).sort());
  });
  it.each(STEPS.flatMap((step) => SCALES.map(([label, scale]) => [step, label, scale] as const)))('%s at %s', (step, label, scale) => {
    expect(Math.abs(sizeSp(step, scale) - table[step].sizeSp[label])).toBeLessThanOrEqual(0.5);
  });
  it('is monotonic between the table points (never shrinks as the user scales up)', () => {
    for (const step of STEPS) {
      let last = 0;
      for (let s = 0.85; s <= 2.01; s += 0.05) {
        const v = sizeSp(step, s);
        expect(v).toBeGreaterThanOrEqual(last - 1e-9);
        last = v;
      }
    }
  });
  it('the 130% and 200% constants are the table points', () => {
    expect(FONT_SCALE_LARGE).toBe(1.3);
    expect(FONT_SCALE_MAX).toBe(2);
  });
});

describe('T-12 type rules', () => {
  it('Bellefair only at 24sp or larger, Heebo everywhere else', () => {
    for (const step of STEPS) {
      const style = fontStyleFor(step);
      const isVoice = step.startsWith('voice');
      expect(style.family).toBe(isVoice ? PEBBLE.typography.families.voice : PEBBLE.typography.families.ui);
      if (isVoice) expect(sizeSp(step, 1)).toBeGreaterThanOrEqual(PEBBLE.typography.rules.minVoiceSizeSp);
    }
  });
  it('the minimum voice size is 24 and nothing below the caption is used', () => {
    expect(PEBBLE.typography.rules.minVoiceSizeSp).toBe(24);
    for (const step of STEPS) expect(sizeSp(step, 1)).toBeGreaterThanOrEqual(PEBBLE.typography.rules.minText3Sp);
  });
  it('allowFontScaling is never false', () => {
    for (const step of STEPS) expect(textProps(step).allowFontScaling).not.toBe(false);
  });
  it('maxFontSizeMultiplier is set only on voice.m and voice.l, and is the contract cap', () => {
    for (const step of STEPS) {
      const mult = textProps(step).maxFontSizeMultiplier;
      if (PEBBLE.typography.rules.maxFontSizeMultiplierOnlyOn.includes(step as never)) expect(mult).toBe(maxFontSizeMultiplierFor(step));
      else expect(mult).toBeUndefined();
    }
    expect(maxFontSizeMultiplierFor('voice.m')).toBeCloseTo(table['voice.m'].sizeSp['200%'] / table['voice.m'].sizeSp['100%'], 1);
    expect(maxFontSizeMultiplierFor('voice.l')).toBeCloseTo(table['voice.l'].sizeSp['200%'] / table['voice.l'].sizeSp['100%'], 1);
  });
  it('voice.s is uncapped (OPEN-15)', () => {
    expect(maxFontSizeMultiplierFor('voice.s')).toBeUndefined();
  });
  it('the weights a step may take are the ones the table lists, plus 500 and 600 on every Heebo step (the 12px tab at 600, :59)', () => {
    for (const step of STEPS) {
      for (const w of table[step].weights) expect(fontStyleFor(step, w).weight).toBe(w);
    }
    expect(fontStyleFor('body', PEBBLE.typography.extra.weight600).weight).toBe(PEBBLE.typography.extra.weight600);
    expect(fontStyleFor('caption', 600).weight).toBe(600);
    expect(fontStyleFor('body', 500).weight).toBe(500);
    expect(() => fontStyleFor('body', 700)).toThrow();
    expect(() => fontStyleFor('voice.m', PEBBLE.typography.extra.weight600)).toThrow();
  });
  it('line heights come from the ratios the contract carries, by step', () => {
    expect(lineHeightFor('voice.m')).toBeCloseTo(sizeSp('voice.m', 1) * 1.12, 5);
    expect(lineHeightFor('body')).toBeCloseTo(sizeSp('body', 1) * 1.45, 5);
    expect(lineHeightFor('body', 2)).toBeCloseTo(sizeSp('body', 2) * 1.45, 5);
  });
});

describe('T-14 reflow', () => {
  const { stackPairsBelowWidthDp, stackPairsAboveFontScale } = PEBBLE.typography.rules.reflow;
  it('pairs stack below 375dp width', () => {
    expect(shouldStack(stackPairsBelowWidthDp - 1, 1)).toBe(true);
    expect(shouldStack(360, 1)).toBe(true);
  });
  it('pairs stack above 150% font scale', () => {
    expect(shouldStack(390, stackPairsAboveFontScale + 0.01)).toBe(true);
    expect(shouldStack(390, 2)).toBe(true);
  });
  it('pairs sit side by side on a normal screen at normal text', () => {
    expect(shouldStack(390, 1)).toBe(false);
    expect(shouldStack(stackPairsBelowWidthDp, stackPairsAboveFontScale)).toBe(false);
  });
});

describe('T-23 tabular numbers and bidi', () => {
  it('numbers use tabular figures', () => {
    expect(tabularNumbers.fontVariant).toEqual(['tabular-nums']);
  });
  it('an English range is isolated left to right', () => {
    const s = bidiIsolate('60-80');
    expect(s.startsWith('\u2066')).toBe(true);
    expect(s.endsWith('\u2069')).toBe(true);
    expect(s).toContain('60-80');
  });
});

describe('every step is a Step', () => {
  it('types', () => {
    const s: Step = 'caption';
    expect(STEPS).toContain(s);
  });
});
