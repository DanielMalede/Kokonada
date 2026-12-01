// C-P5-7 / B3X-3 rules 2 and 3, C-P6-4: the one health-read gate. It reads the owed-withdrawal marker by
// presence and the per-account Health Connect read switch, and fails closed on anything it cannot read.
import {
  configureHealthReadGate,
  healthReadAllowed,
  owedWithdrawKey,
  hcReadKey,
  subscribeHealthReadGate,
  notifyHealthReadGateChanged,
} from '../healthReadGate';

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);

function device(initial: Record<string, string> = {}) {
  const keys = new Map(Object.entries(initial));
  return {
    keys,
    kv: {
      getString: (k: string) => keys.get(k) ?? null,
      set: (k: string, v: string) => { keys.set(k, v); },
    },
  };
}

afterEach(() => configureHealthReadGate({ kv: null }));

describe('healthReadGate (C-P5-7, C-P6-4)', () => {
  it('names the marker and the switch per account', () => {
    expect(owedWithdrawKey(A)).toBe(`koko.consent.${A}.owedWithdraw`);
    expect(hcReadKey(A)).toBe(`koko.prefs.${A}.hcRead`);
  });

  it('allows every read for an account with no marker and the switch at its default (on)', () => {
    configureHealthReadGate({ kv: device().kv });
    expect(healthReadAllowed(A, 'healthConnect')).toBe(true);
    expect(healthReadAllowed(A, 'other')).toBe(true);
  });

  it.each(['{"requestId":"r1","at":1}', '', 'not json', 'null'])(
    'rule 2: a marker blocks every read whatever its value parses to (%p)',
    (value) => {
      configureHealthReadGate({ kv: device({ [owedWithdrawKey(A)]: value }).kv });
      expect(healthReadAllowed(A, 'healthConnect')).toBe(false);
      expect(healthReadAllowed(A, 'other')).toBe(false);
    },
  );

  it("one account's marker never blocks another account", () => {
    configureHealthReadGate({ kv: device({ [owedWithdrawKey(A)]: '{}' }).kv });
    expect(healthReadAllowed(B, 'healthConnect')).toBe(true);
  });

  it('the read switch off blocks Health Connect reads only, for that account only', () => {
    configureHealthReadGate({ kv: device({ [hcReadKey(A)]: '0' }).kv });
    expect(healthReadAllowed(A, 'healthConnect')).toBe(false);
    expect(healthReadAllowed(A, 'other')).toBe(true);
    expect(healthReadAllowed(B, 'healthConnect')).toBe(true);
  });

  it('a switch value this build does not recognise reads as off', () => {
    configureHealthReadGate({ kv: device({ [hcReadKey(A)]: 'maybe' }).kv });
    expect(healthReadAllowed(A, 'healthConnect')).toBe(false);
  });

  it('the kind defaults to the strict one (Health Connect)', () => {
    configureHealthReadGate({ kv: device({ [hcReadKey(A)]: '0' }).kv });
    expect(healthReadAllowed(A)).toBe(false);
  });

  it.each([
    ['no account', () => configureHealthReadGate({ kv: device().kv }), null],
    ['no store bound', () => configureHealthReadGate({ kv: null }), A],
    ['a store that throws', () => configureHealthReadGate({ kv: { getString: () => { throw new Error('locked'); }, set: () => {} } }), A],
  ])('fails closed with %s', (_label, setup, uid) => {
    setup();
    expect(healthReadAllowed(uid as string | null, 'other')).toBe(false);
    expect(healthReadAllowed(uid as string | null, 'healthConnect')).toBe(false);
  });

  it('reads the switch live: a write by its writer (P6) followed by a notice reaches subscribers at once', () => {
    const d = device();
    configureHealthReadGate({ kv: d.kv });
    const seen: boolean[] = [];
    const off = subscribeHealthReadGate(() => seen.push(healthReadAllowed(A, 'healthConnect')));
    d.keys.set(hcReadKey(A), '0');
    notifyHealthReadGateChanged();
    d.keys.set(hcReadKey(A), '1');
    notifyHealthReadGateChanged();
    expect(seen).toEqual([false, true]);
    off();
    notifyHealthReadGateChanged();
    expect(seen).toHaveLength(2);
  });

  it('notifyHealthReadGateChanged reaches every subscriber, and one that throws never stops the rest', () => {
    const seen: string[] = [];
    subscribeHealthReadGate(() => { throw new Error('bad listener'); });
    const off = subscribeHealthReadGate(() => seen.push('ok'));
    notifyHealthReadGateChanged();
    expect(seen).toEqual(['ok']);
    off();
  });
});
