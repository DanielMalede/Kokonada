import { heartAvailable, liveAvailable, resolveWellMode, type WellInput } from '../../model/wellMode';
import type { HealthStateView } from '../../../../app/ports/healthState';
import type { PlaybackAvailability } from '../../../../app/ports/playback';

// Charter §4 "Well resolution" and §3; spec §2 "Well modes". One availability rule: a commit accepts
// {ready, disconnected}; heart, Live and the Live sentence need ready. Grant fails closed on unknown.

const OPEN: HealthStateView = { verdict: 'open', closedReason: null, reading: 'present', grant: 'current', owedWithdrawal: false };
const input = (over: Partial<WellInput> = {}): WellInput => ({ taps: 0, availability: 'ready', live: false, health: OPEN, ...over });

describe('resolveWellMode', () => {
  it('commit with taps under ready and disconnected', () => {
    expect(resolveWellMode(input({ taps: 1 }))).toBe('commit');
    expect(resolveWellMode(input({ taps: 3, availability: 'disconnected' }))).toBe('commit');
    expect(resolveWellMode(input({ taps: 2, availability: 'connecting' }))).toBe('commit');
  });

  it('providerNotice with taps under any other availability, none without taps (RA-57)', () => {
    for (const a of ['notInstalled', 'needsSignIn', 'noProvider'] as PlaybackAvailability[]) {
      expect(resolveWellMode(input({ taps: 1, availability: a }))).toBe('providerNotice');
      expect(resolveWellMode(input({ taps: 0, availability: a }))).toBe('none');
      expect(resolveWellMode(input({ taps: 0, availability: a, live: true }))).toBe('none');
    }
  });

  it('heart only with taps 0, a current grant, an open lane, a reading, ready, Live off and no owed withdrawal', () => {
    expect(resolveWellMode(input())).toBe('heart');
    expect(resolveWellMode(input({ health: { ...OPEN, grant: 'unknown' } }))).toBe('none');
    expect(resolveWellMode(input({ health: { ...OPEN, grant: 'none' } }))).toBe('none');
    expect(resolveWellMode(input({ health: { ...OPEN, verdict: 'unknown' } }))).toBe('none');
    expect(resolveWellMode(input({ health: { ...OPEN, reading: 'absent' } }))).toBe('none');
    expect(resolveWellMode(input({ health: { ...OPEN, owedWithdrawal: true } }))).toBe('none');
    expect(resolveWellMode(input({ availability: 'disconnected' }))).toBe('none');
  });

  it('liveSentence wins while Live is on and allowed; it falls to commit or none otherwise', () => {
    expect(resolveWellMode(input({ live: true }))).toBe('liveSentence');
    expect(resolveWellMode(input({ live: true, taps: 2 }))).toBe('liveSentence');
    expect(resolveWellMode(input({ live: true, availability: 'disconnected', taps: 2 }))).toBe('commit');
    expect(resolveWellMode(input({ live: true, availability: 'disconnected' }))).toBe('none');
    expect(resolveWellMode(input({ live: true, health: { ...OPEN, owedWithdrawal: true } }))).toBe('none');
  });

  it('is total over the product (shadow.p2WellTotality shape)', () => {
    const avail: PlaybackAvailability[] = ['ready', 'connecting', 'disconnected', 'notInstalled', 'needsSignIn', 'noProvider'];
    const modes = new Set<string>();
    for (const a of avail) for (const taps of [0, 1, 3]) for (const live of [false, true])
      for (const verdict of ['open', 'closed', 'unknown'] as const) for (const reading of ['present', 'absent'] as const)
        for (const grant of ['current', 'none', 'unknown'] as const) for (const owedWithdrawal of [false, true]) {
          const h: HealthStateView = { verdict, closedReason: null, reading, grant, owedWithdrawal };
          const m = resolveWellMode({ taps, availability: a, live, health: h });
          modes.add(m);
          if (m === 'heart' || m === 'liveSentence') {
            expect(a).toBe('ready');
            expect(grant).toBe('current');
            expect(verdict).toBe('open');
            expect(owedWithdrawal).toBe(false);
          }
        }
    expect([...modes].sort()).toEqual(['commit', 'heart', 'liveSentence', 'none', 'providerNotice']);
  });

  it('liveAvailable and heartAvailable name the gates', () => {
    expect(liveAvailable(OPEN, 'ready')).toBe(true);
    expect(liveAvailable({ ...OPEN, reading: 'absent' }, 'ready')).toBe(true);
    expect(heartAvailable({ ...OPEN, reading: 'absent' }, 'ready')).toBe(false);
  });
});
