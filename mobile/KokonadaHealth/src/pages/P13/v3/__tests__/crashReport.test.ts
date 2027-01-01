// The crash screen's code and its mail carry nothing personal: the code is a hash of the error's kind and the names of the
// functions on its stack, never of the message (which can hold an email or a title) nor of any value; the mail holds the
// code, the version and the phone model and nothing else (prototype:487, :887).
import { crashCode } from '../crashCode';
import { buildReportMailto } from '../reportMail';

function thrown(message: string): Error {
  const e = new Error(message);
  e.stack = `Error: ${message}\n    at renderSession (address at index.android.bundle:1:2345)\n    at PebbleRoot (address at index.android.bundle:1:999)`;
  return e;
}

describe('crashCode', () => {
  it('has the prototype shape K- and four hex digits', () => {
    expect(crashCode(thrown('x'))).toMatch(/^K-[0-9A-F]{4}$/);
    expect(crashCode(undefined)).toMatch(/^K-[0-9A-F]{4}$/);
    expect(crashCode('a string was thrown')).toMatch(/^K-[0-9A-F]{4}$/);
    expect(crashCode({ weird: true })).toMatch(/^K-[0-9A-F]{4}$/);
  });

  it('is the same for the same fault and does not move with the message', () => {
    expect(crashCode(thrown('boom'))).toBe(crashCode(thrown('boom')));
    expect(crashCode(thrown('user dana@example.com has no moments'))).toBe(crashCode(thrown('a different sentence entirely')));
  });

  it('tells two different faults apart (a different stack, a different kind)', () => {
    const other = thrown('boom');
    other.stack = `Error: boom\n    at renderArchive (address at index.android.bundle:1:77)`;
    expect(crashCode(other)).not.toBe(crashCode(thrown('boom')));
    const typeError = new TypeError('boom');
    typeError.stack = thrown('boom').stack;
    expect(crashCode(typeError)).not.toBe(crashCode(thrown('boom')));
  });

  it('never throws on an error whose fields are hostile', () => {
    const hostile = Object.create(null) as Record<string, unknown>;
    Object.defineProperty(hostile, 'stack', { get() { throw new Error('no'); } });
    Object.defineProperty(hostile, 'name', { get() { throw new Error('no'); } });
    expect(crashCode(hostile)).toMatch(/^K-[0-9A-F]{4}$/);
  });
});

describe('buildReportMailto', () => {
  const base = { to: 'support@example.org', code: 'K-7F3A', version: '1.0.3', model: 'Pixel 7', lang: 'he' as const };

  it('addresses the support address and names the code, the version and the phone model', () => {
    const url = buildReportMailto(base);
    expect(url.startsWith('mailto:support@example.org?')).toBe(true);
    const query = decodeURIComponent(url.split('?')[1]);
    expect(query).toContain('K-7F3A');
    expect(query).toContain('1.0.3');
    expect(query).toContain('Pixel 7');
  });

  it('carries no other field than subject and body', () => {
    const params = [...buildReportMailto(base).split('?')[1].split('&')].map((p) => p.split('=')[0]).sort();
    expect(params).toEqual(['body', 'subject']);
  });

  it('is encoded: a model with spaces, ampersands or a new line cannot add a header', () => {
    const url = buildReportMailto({ ...base, model: 'A&B\nbcc=evil@example.org' });
    expect(url).not.toContain('\n');
    expect(url.split('?')[1].split('&')).toHaveLength(2);
    expect(url).not.toMatch(/[?&]bcc=/);
  });

  it('reads in the language of the screen', () => {
    expect(decodeURIComponent(buildReportMailto({ ...base, lang: 'he' }))).toContain('גרסה');
    expect(decodeURIComponent(buildReportMailto({ ...base, lang: 'en' }))).toContain('Version');
  });
});
