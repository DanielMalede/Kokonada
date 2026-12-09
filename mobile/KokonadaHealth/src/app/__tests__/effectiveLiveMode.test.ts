import { effectiveLiveMode, type EffectiveLiveInputs } from '../adapters/effectiveLiveMode';

// Charter §2 C-P2-3 (R2, RA-96; r3, E-P2-1, E-P2-3): stored ∧ foreground ∧ availability==='ready' ∧ lane open
// (armed) ∧ grant current ∧ ¬owedWithdrawal. Every term is necessary.

const ON: EffectiveLiveInputs = { stored: true, foreground: true, availability: 'ready', verdict: 'open', grant: 'current', owedWithdrawal: false };

describe('effectiveLiveMode', () => {
  it('is on only when every term holds', () => {
    expect(effectiveLiveMode(ON)).toBe(true);
  });

  it.each([
    ['stored off', { stored: false }],
    ['background', { foreground: false }],
    ['disconnected', { availability: 'disconnected' }],
    ['connecting', { availability: 'connecting' }],
    ['noProvider', { availability: 'noProvider' }],
    ['lane closed', { verdict: 'closed' }],
    ['lane unknown', { verdict: 'unknown' }],
    ['grant unknown', { grant: 'unknown' }],
    ['grant none', { grant: 'none' }],
    ['owed withdrawal', { owedWithdrawal: true }],
  ] as const)('is off when %s', (_name, over) => {
    expect(effectiveLiveMode({ ...ON, ...(over as Partial<EffectiveLiveInputs>) })).toBe(false);
  });
});
