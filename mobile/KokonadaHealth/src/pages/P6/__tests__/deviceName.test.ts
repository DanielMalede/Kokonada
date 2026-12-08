import { DEVICE_NAME_MAX, isolateName, sanitizeDeviceName } from '../deviceName.ts';

// RA-111: the strap's advertised name is data from a stranger's radio. Control and bidi characters are stripped, it is
// capped at 32 characters, and it is shown isolated, so it can never reorder the row around it.
const ch = (code: number) => String.fromCodePoint(code);
const RLO = ch(0x202e);
const LRI = ch(0x2066);
const RLM = ch(0x200f);
const LS = ch(0x2028);
const HEART = ch(0x1f493);

describe('sanitizeDeviceName', () => {
  it('keeps a plain name', () => {
    expect(sanitizeDeviceName('Polar H10 1A2B')).toBe('Polar H10 1A2B');
  });

  it('strips control, format and bidi characters', () => {
    expect(sanitizeDeviceName(`Po${ch(0)}lar${RLO} H10${LRI}${RLM}${ch(7)}`)).toBe('Polar H10');
    expect(sanitizeDeviceName(`A${LS}B`)).toBe('AB');
  });

  it('collapses whitespace and trims', () => {
    expect(sanitizeDeviceName('  HRM \t\n  Pro  ')).toBe('HRM Pro');
  });

  it('caps at 32 characters, counting code points, never splitting a surrogate pair', () => {
    const out = sanitizeDeviceName(HEART.repeat(40))!;
    expect(Array.from(out)).toHaveLength(DEVICE_NAME_MAX);
    expect(out).toBe(HEART.repeat(32));
  });

  it('is null for nothing left, or a non-string', () => {
    expect(sanitizeDeviceName(`${RLO}${ch(0)}  `)).toBeNull();
    expect(sanitizeDeviceName(null)).toBeNull();
    expect(sanitizeDeviceName(42)).toBeNull();
  });

  it('isolates a name for display', () => {
    expect(isolateName('Polar')).toBe(`${ch(0x2068)}Polar${ch(0x2069)}`);
  });
});
