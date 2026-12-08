import { voiceLine, VOICE_LINE_KEYS } from '../../model/voiceLine';

// Charter §3 "Voice line": voiceLine(taps) gives a key in the person's axis words (DEC-139), from the latest point only.

describe('voiceLine', () => {
  it('is null with no taps', () => {
    expect(voiceLine([])).toBeNull();
  });

  it('names the latest point by its axes: up is more energy, right is pleasant', () => {
    expect(voiceLine([{ x: 0.6, y: 0.6 }])).toBe('placement.energyPleasant');
    expect(voiceLine([{ x: -0.6, y: 0.6 }])).toBe('placement.energyUnpleasant');
    expect(voiceLine([{ x: 0.6, y: -0.6 }])).toBe('placement.calmPleasant');
    expect(voiceLine([{ x: -0.6, y: -0.6 }])).toBe('placement.calmUnpleasant');
    expect(voiceLine([{ x: 0.05, y: -0.05 }])).toBe('placement.neutral');
  });

  it('reads only the latest of several', () => {
    expect(voiceLine([{ x: 0.6, y: 0.6 }, { x: -0.6, y: -0.6 }])).toBe('placement.calmUnpleasant');
  });

  it('a non-finite point is neutral, never a throw', () => {
    expect(voiceLine([{ x: Number.NaN, y: 1 }])).toBe('placement.neutral');
  });

  it('every key it can give is listed', () => {
    expect([...VOICE_LINE_KEYS].sort()).toEqual([
      'placement.calmPleasant', 'placement.calmUnpleasant', 'placement.energyPleasant', 'placement.energyUnpleasant', 'placement.neutral',
    ]);
  });
});
