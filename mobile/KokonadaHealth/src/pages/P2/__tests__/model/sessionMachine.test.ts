import { sessionView, type SessionViewInput } from '../../model/sessionMachine';
import type { HealthStateView } from '../../../../app/ports/healthState';

// Charter §4 (pure, total) and spec §2-§3: the voice box's priority (Genesis line, failure line, voice line,
// nothing), the CTA latch, Genesis on the field, and which Options rows exist.

const OPEN: HealthStateView = { verdict: 'open', closedReason: null, reading: 'present', grant: 'current', owedWithdrawal: false };
const base = (over: Partial<SessionViewInput> = {}): SessionViewInput => ({
  taps: [], generation: { phase: 'idle' }, availability: 'ready', live: false, health: OPEN, online: true,
  progressShown: false, failureDismissed: false, ...over,
});

describe('sessionView', () => {
  it('idle at open: nothing in the voice box, no genesis, no options without a point', () => {
    const v = sessionView(base({ health: { ...OPEN, verdict: 'closed', closedReason: 'noOptIn', grant: 'none' } }));
    expect(v.voiceBox).toEqual({ kind: 'none' });
    expect(v.well).toBe('none');
    expect(v.genesis).toBe(false);
    expect(v.busy).toBe(false);
    expect(v.optionsShown).toBe(false);
  });

  it('a point gives the voice line, the commit and Options', () => {
    const v = sessionView(base({ taps: [{ x: 0.5, y: 0.5 }] }));
    expect(v.voiceBox).toEqual({ kind: 'voice', key: 'placement.energyPleasant' });
    expect(v.well).toBe('commit');
    expect(v.optionsShown).toBe(true);
  });

  it('pending: latched, genesis on, and the Genesis line only after the progress delay', () => {
    const pending = base({ taps: [{ x: 0.5, y: 0.5 }], generation: { phase: 'pending', progress: null } });
    expect(sessionView(pending).busy).toBe(true);
    expect(sessionView(pending).genesis).toBe(true);
    expect(sessionView(pending).voiceBox).toEqual({ kind: 'voice', key: 'placement.energyPleasant' });
    expect(sessionView({ ...pending, progressShown: true }).voiceBox).toEqual({ kind: 'genesis', key: 'session.genesis.finding' });
    expect(sessionView({ ...pending, progressShown: true, generation: { phase: 'pending', progress: 'LIBRARY_BUILDING' } }).voiceBox)
      .toEqual({ kind: 'genesis', key: 'session.genesis.building' });
    expect(sessionView({ ...pending, progressShown: true, generation: { phase: 'pending', progress: 'ASSEMBLING' } }).voiceBox)
      .toEqual({ kind: 'genesis', key: 'session.genesis.assembling' });
  });

  it('failed: the failure line until dismissed; the CTA stays as the retry', () => {
    const failed = base({ taps: [{ x: 0.5, y: 0.5 }], generation: { phase: 'failed', failure: { source: 'client', kind: 'abandoned' } } });
    expect(sessionView(failed).voiceBox).toEqual({ kind: 'failure', key: 'session.failure.timeout' });
    expect(sessionView(failed).busy).toBe(false);
    expect(sessionView(failed).well).toBe('commit');
    expect(sessionView({ ...failed, online: false }).voiceBox).toEqual({ kind: 'failure', key: 'session.failure.offline' });
    expect(sessionView({ ...failed, failureDismissed: true }).voiceBox).toEqual({ kind: 'voice', key: 'placement.energyPleasant' });
  });

  it('ready: genesis released, the voice line returns', () => {
    const v = sessionView(base({ taps: [{ x: -0.5, y: -0.5 }], generation: { phase: 'ready' } }));
    expect(v.genesis).toBe(false);
    expect(v.voiceBox).toEqual({ kind: 'voice', key: 'placement.calmUnpleasant' });
  });

  it('Options rows: the note needs a current grant and no owed withdrawal; Live needs the Live gate (OD-10, RA-109)', () => {
    expect(sessionView(base()).noteRow).toBe(true);
    expect(sessionView(base()).liveRow).toBe(true);
    expect(sessionView(base({ health: { ...OPEN, grant: 'unknown' } })).noteRow).toBe(false);
    expect(sessionView(base({ health: { ...OPEN, owedWithdrawal: true } })).noteRow).toBe(false);
    expect(sessionView(base({ health: { ...OPEN, verdict: 'closed', closedReason: 'stale' } })).liveRow).toBe(false);
    expect(sessionView(base({ health: { ...OPEN, verdict: 'closed', closedReason: 'stale' } })).noteRow).toBe(true);
    expect(sessionView(base({ availability: 'disconnected' })).liveRow).toBe(false);
  });

  it('Options show in heart mode too (the heart row carries them)', () => {
    expect(sessionView(base()).well).toBe('heart');
    expect(sessionView(base()).optionsShown).toBe(true);
  });
});
