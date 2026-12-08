import type { ConsentStatus } from '../../../app/ports/consent';
import { connectionsSummary, healthView, identityView, monogram } from '../youModel';

// P9 §3 and §4: what each displayed field reads, as pure tables over the ports' answers.

const status = (grant: ConsentStatus['grant'], owed = false): ConsentStatus => ({ grant, owed, currentVersion: 1 });

describe('P9 youModel · health data (§3 "Health data", MB-050, DEC-089)', () => {
  it('reads On only for a current grant, with Withdraw as its one action', () => {
    expect(healthView(status('current'), false)).toEqual({ status: 'on', action: 'withdraw' });
  });

  it('reads {granted, stale} as stale, never On, with Review', () => {
    expect(healthView(status('stale'), false)).toEqual({ status: 'stale', action: 'review' });
  });

  it('reads no grant as Off with Turn on, and a failed read as unknown with Try again', () => {
    expect(healthView(status('none'), false)).toEqual({ status: 'off', action: 'turnOn' });
    expect(healthView(status('unknown'), false)).toEqual({ status: 'unknown', action: 'retry' });
  });

  it('reads pending (no answer yet) with no action', () => {
    expect(healthView(null, false)).toEqual({ status: 'pending', action: null });
  });

  it('(R2, item 112) an owed marker with the server answering granted reads `withdrawing`, never On, with no button', () => {
    expect(healthView(status('current', true), false)).toEqual({ status: 'withdrawing', action: null });
    expect(healthView(status('stale', true), false)).toEqual({ status: 'withdrawing', action: null });
  });

  it('(r3, item 126) once settleOwed clears the flag, a re-read of `granted` reads On', () => {
    expect(healthView(status('current', false), false)).toEqual({ status: 'on', action: 'withdraw' });
  });

  it('a running withdrawal reads `withdrawing`, whatever the last status said', () => {
    expect(healthView(status('current'), true)).toEqual({ status: 'withdrawing', action: null });
  });
});

describe('P9 youModel · identity (§3, P9-F, RA-120)', () => {
  it('is pending before the first answer', () => {
    expect(identityView(null, null)).toEqual({ kind: 'pending' });
  });

  it('draws a loaded identity with its monogram', () => {
    expect(identityView({ kind: 'loaded', identity: { displayName: 'dana levi', email: 'd@x.io' } }, null))
      .toEqual({ kind: 'loaded', name: 'dana levi', email: 'd@x.io', letter: 'D' });
  });

  it('keeps the last good identity for this uid when a refocus is unreachable', () => {
    const last = { displayName: 'Noa', email: 'n@x.io' };
    expect(identityView({ kind: 'unreachable' }, last)).toEqual({ kind: 'unreachable', name: 'Noa', email: 'n@x.io', letter: 'N' });
    expect(identityView({ kind: 'failed' }, last)).toEqual({ kind: 'loaded', name: 'Noa', email: 'n@x.io', letter: 'N' });
  });

  it('fails with no last good identity', () => {
    expect(identityView({ kind: 'unreachable' }, null)).toEqual({ kind: 'failed' });
    expect(identityView({ kind: 'failed' }, null)).toEqual({ kind: 'failed' });
  });
});

describe('P9 youModel · monogram (P9-F)', () => {
  it('takes the first visible character, uppercased, keeping a surrogate pair whole', () => {
    expect(monogram('  avi')).toBe('A');
    expect(monogram('נועה')).toBe('נ');
    expect(monogram('\u{1D49C}bc')).toBe('\u{1D49C}');
  });

  it('is null for no name', () => {
    expect(monogram(null)).toBeNull();
    expect(monogram('   ')).toBeNull();
  });
});

describe('P9 youModel · connections summary (§3 "Connections": never biometricProvider)', () => {
  it('names each linked lane in a fixed order, the strap by its sanitised label', () => {
    expect(connectionsSummary({ garmin: { linked: true }, spotifyConnected: true, youtubeConnected: false }, 'Polar H10'))
      .toEqual({ kind: 'list', names: 'Spotify, Garmin, Polar H10' });
  });

  it('is `none` with nothing linked and `unavailable` when the status could not be read', () => {
    expect(connectionsSummary({ garmin: { linked: false }, spotifyConnected: false, youtubeConnected: false }, null)).toEqual({ kind: 'none' });
    expect(connectionsSummary(null, null)).toEqual({ kind: 'unavailable' });
  });

  it('lists YouTube as status only (DEC-043)', () => {
    expect(connectionsSummary({ garmin: { linked: false }, spotifyConnected: false, youtubeConnected: true }, null)).toEqual({ kind: 'list', names: 'YouTube' });
  });
});
