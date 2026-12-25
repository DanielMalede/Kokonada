// The code field reads Arabic-Indic and Persian digits as the plain ones (prototype :831).
import { codeDigits } from '../codeDigits';

describe('codeDigits', () => {
  it('plain digits, at most six', () => {
    expect(codeDigits('123456789')).toBe('123456');
    expect(codeDigits('12 34-5')).toBe('12345');
  });
  it('Arabic-Indic digits', () => {
    expect(codeDigits('١٢٣٤٥٦')).toBe('123456');
  });
  it('Persian digits', () => {
    expect(codeDigits('۱۲۳۴۵۶')).toBe('123456');
  });
  it('a mix, and letters dropped', () => {
    expect(codeDigits('1٢۳a4')).toBe('1234');
    expect(codeDigits('abc')).toBe('');
  });
});
