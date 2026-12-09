import { checkAnswer, normaliseDigits, parseMonth, parseYear } from '../age/ageInput';
import { monogram } from '../system/monogram';
import { shouldShowPolicyNotice } from '../system/policyNotice';
import { createConnectionDisplay, BANNER_GRACE_MS, BANNER_HOLD_MS, INITIAL_CONNECT_GRACE_MS } from '../system/connectionDisplay';

// P1's pure helpers: ageInput.ts (RA-44), monogram.ts (RA-23), policyNotice.ts (C10, RA-168) and
// connectionDisplay.ts (§3 banner: grace 1400 ms, hold 1600 ms, DEC-087 values of §16).

describe('P1 · ageInput (RA-44 table)', () => {
  it.each([
    ['12', '12'],
    [' 7 ', '7'],
    ['١٢', '12'], // Arabic-Indic
    ['۱۹۹۰', '1990'], // Extended Arabic-Indic
    ['१९९०', '1990'], // Devanagari
    ['1a9-9 0', '1990'],
    ['', ''],
  ])('%p normalises to %p', (input, out) => {
    expect(normaliseDigits(input)).toBe(out);
  });

  it('a month is 1 to 12; a year is 4 digits within the bounds', () => {
    expect(parseMonth('0')).toBeNull();
    expect(parseMonth('13')).toBeNull();
    expect(parseMonth('07')).toBe(7);
    expect(parseYear('199', { min: 1906, max: 2026 })).toBeNull();
    expect(parseYear('1905', { min: 1906, max: 2026 })).toBeNull();
    expect(parseYear('2027', { min: 1906, max: 2026 })).toBeNull();
    expect(parseYear('1990', { min: 1906, max: 2026 })).toBe(1990);
  });
});

describe('P1 · checkAnswer (FY-2)', () => {
  const b = { min: 1906, max: 2026 };
  it('one result per line, "today" from the trusted bounds', () => {
    const dec = new Date(2026, 11, 8);
    expect(checkAnswer(13, 1990, b, dec)).toBe('invalidMonth');
    expect(checkAnswer(5, 1800, b, dec)).toBe('invalidYear');
    expect(checkAnswer(12, 2026, b, dec)).toBe('ok');
    expect(checkAnswer(6, 2026, b, new Date(2026, 4, 1))).toBe('future');
    expect(checkAnswer(12, 2026, b, new Date(2031, 0, 1))).toBe('ok'); // past the cap: December
    expect(checkAnswer(2, 2026, b, new Date(2020, 0, 1))).toBe('future'); // before the floor: January
  });
});

describe('P1 · monogram (RA-23)', () => {
  it.each([
    ['dana', 'D'],
    ['  ‏דנה', 'ד'],
    ['‪étienne', 'É'],
    ['émile', 'É'],
    ['9lives', '9'],
    ['   ', null],
    ['!!!', null],
    [null, null],
  ])('%p gives %p', (name, out) => {
    expect(monogram(name)).toBe(out);
  });
});

describe('P1 · policyNotice (C10)', () => {
  const show = (s: unknown, b: number | null, l: unknown) => shouldShowPolicyNotice({ server: s, bundled: b, dismissed: l });
  it('shows only when S and B are positive integers, S > B, and L is absent or below S', () => {
    expect(show(3, 2, null)).toBe(true);
    expect(show(3, 2, 2)).toBe(true);
    expect(show(3, 2, 3)).toBe(false);
    expect(show(2, 2, null)).toBe(false); // S equal to B: a first install on a current build
    expect(show(1, 2, null)).toBe(false); // a server rollback
    expect(show(null, 2, null)).toBe(false);
    expect(show(undefined, 2, null)).toBe(false); // unreachable
    expect(show('3', 2, null)).toBe(false);
    expect(show(2.5, 2, null)).toBe(false);
    expect(show(3, null, null)).toBe(false); // B null: no bundled document
  });
  it('a malformed L reads as absent (fails toward showing)', () => {
    expect(show(3, 2, 'x')).toBe(true);
    expect(show(3, 2, -1)).toBe(true);
  });
});

describe('P1 · connectionDisplay (§3, P1-N A)', () => {
  const clock = () => {
    let t = 0;
    return { now: () => t, advance: (ms: number) => { t += ms; } };
  };

  it('a short drop inside the grace shows nothing', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    expect(d.next({ status: 'up' })).toEqual({ banner: 'hidden', announce: null });
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(BANNER_GRACE_MS - 1);
    expect(d.next({ status: 'up' }).banner).toBe('hidden');
  });

  it('a drop past the grace shows down, announced once; back up shows backOnline for the hold, then hides', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'up' });
    d.next({ status: 'down', cause: 'refused', retryAfterMs: null });
    c.advance(BANNER_GRACE_MS);
    expect(d.next({ status: 'down', cause: 'refused', retryAfterMs: null })).toEqual({ banner: 'down', announce: 'down' });
    expect(d.next({ status: 'down', cause: 'refused', retryAfterMs: null }).announce).toBeNull();
    c.advance(BANNER_HOLD_MS);
    expect(d.next({ status: 'up' })).toEqual({ banner: 'backOnline', announce: 'backOnline' });
    c.advance(BANNER_HOLD_MS);
    expect(d.next({ status: 'up' }).banner).toBe('hidden');
  });

  it('connecting after a visible down shows reconnecting; backOnline only after a visible banner', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'up' });
    d.next({ status: 'connecting' });
    c.advance(BANNER_GRACE_MS);
    expect(d.next({ status: 'connecting' }).banner).toBe('reconnecting');
    c.advance(BANNER_HOLD_MS);
    expect(d.next({ status: 'up' }).banner).toBe('backOnline');
    const fresh = createConnectionDisplay({ now: c.now });
    expect(fresh.next({ status: 'up' }).banner).toBe('hidden');
  });

  it('the banner changes state at most once per hold', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'up' });
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(BANNER_GRACE_MS);
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null }).banner).toBe('down');
    c.advance(100);
    expect(d.next({ status: 'connecting' }).banner).toBe('down');
    c.advance(BANNER_HOLD_MS);
    expect(d.next({ status: 'connecting' }).banner).toBe('reconnecting');
  });

  it('a failed retry goes back to down and is told as retryFailed', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'up' });
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(BANNER_GRACE_MS);
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    d.retried();
    c.advance(BANNER_HOLD_MS);
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null })).toEqual({ banner: 'retryFailed', announce: 'retryFailed' });
  });

  // E2E #92: the socket is not connected for the first seconds of every cold start (production round trip), and the
  // warm store starts 'disconnected'; the banner must not tell a connection that never had a chance.
  it('the first connect gets its own grace: down and connecting show nothing until the window ends', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null }).banner).toBe('hidden');
    c.advance(BANNER_GRACE_MS + 100);
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null })).toEqual({ banner: 'hidden', announce: null });
    c.advance(INITIAL_CONNECT_GRACE_MS - BANNER_GRACE_MS - 200);
    expect(d.next({ status: 'connecting' }).banner).toBe('hidden');
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null }).banner).toBe('hidden');
  });

  it('a first connect that fails past the window shows down once', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(INITIAL_CONNECT_GRACE_MS);
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null })).toEqual({ banner: 'down', announce: 'down' });
  });

  it('a first connect inside the window shows nothing at all, then up stays hidden (no "Connected again")', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(INITIAL_CONNECT_GRACE_MS - 1000);
    expect(d.next({ status: 'up' })).toEqual({ banner: 'hidden', announce: null });
  });

  it('after the first connection a real drop uses the short grace, not the first-connect window', () => {
    const c = clock();
    const d = createConnectionDisplay({ now: c.now });
    d.next({ status: 'up' });
    c.advance(100);
    d.next({ status: 'down', cause: 'network', retryAfterMs: null });
    c.advance(BANNER_GRACE_MS);
    expect(d.next({ status: 'down', cause: 'network', retryAfterMs: null }).banner).toBe('down');
  });
});
