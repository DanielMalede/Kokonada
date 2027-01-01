// UI-1174: Android lays out each paragraph of a Text by its first strong character (StaticLayout's default text direction is
// TextDirectionHeuristics.FIRSTSTRONG_LTR, applied per paragraph; React Native sets no other and drops `writingDirection`,
// TextAttributeProps TA_KEY_BEST_WRITING_DIRECTION -> {}). A Hebrew paragraph that starts with a Latin word is then drawn left to
// right. The rule: in a right-to-left app, a paragraph that holds right-to-left letters and whose first strong letter is Latin
// opens with a right-to-left mark. A paragraph with no right-to-left letter at all is left as it is.
import React from 'react';
import { Text } from 'react-native';
import { RLM, withRtlLeads } from '../paragraphDirection';

/** The children were given a mark: what is drawn is no longer what was passed. */
const marked = (x: React.ReactNode) => withRtlLeads(x) !== x;

const FSI = '\u2068';
const PDI = '\u2069';

describe('which paragraphs are marked', () => {
  it.each([
    '· Kokonada בוחרת',
    'Kokonada בוחרת מכל הסגנונות',
    'Spotify מחוברת',
    'Health Connect · אין גישה',
    '"Slow Water", מהנקודות שסימנת',
    `${FSI}Polar H10${PDI} · לפני 4 דק׳`,
    'R&B וסול',
  ])('a Hebrew line that starts Latin: %s', (s) => {
    expect(withRtlLeads(s)).toBe(`${RLM}${s}`);
  });
  it.each(['בוקר טוב.', '40 דק׳', '3 מתוך 3 · הבחירה שלך', '12:05', 'a@b.c', 'Slow Water', '123456', '', `${RLM}Spotify מחוברת`])('left alone: %s', (s) => {
    expect(withRtlLeads(s)).toBe(s);
  });
  // RA-A30: Android's FirstStrong skips what stands inside an isolate (AOSP TextDirectionHeuristics.FirstStrong.checkRtl counts
  // FSI/LRI/RLI…PDI and reads only outside them). A line whose first strong letter outside the isolate is Latin needs the mark,
  // though the isolate itself starts in Hebrew.
  it('RA-A30: an isolate is skipped as Android skips it', () => {
    expect(withRtlLeads(`${FSI}דניאל${PDI} Spotify מחוברת`)).toBe(`${RLM}${FSI}דניאל${PDI} Spotify מחוברת`);
  });
  // RA-A36: with the isolate skipped Android finds no strong letter at all and falls back to left to right.
  it('RA-A36: Hebrew only inside an isolate, nothing strong outside it', () => {
    expect(withRtlLeads(`${FSI}דניאל${PDI} · 12`)).toBe(`${RLM}${FSI}דניאל${PDI} · 12`);
    expect(withRtlLeads(`${FSI}דניאל${PDI} שלום`)).toBe(`${FSI}דניאל${PDI} שלום`);
  });
  it('reads nested text in order, as Android reads one paragraph', () => {
    expect(marked(['', React.createElement(Text, null, 'Spotify'), ' מחוברת'])).toBe(true);
    expect(marked(['הקשר ', React.createElement(Text, null, '· Kokonada')])).toBe(false);
    expect(marked([7, ' Kokonada', null, false, ' בוחרת'])).toBe(true);
  });
});

describe('withRtlLeads', () => {
  it('the same children, by reference, when nothing is to be marked', () => {
    const kids = ['בוקר טוב', React.createElement(Text, null, ' Spotify')];
    expect(withRtlLeads(kids)).toBe(kids);
    expect(withRtlLeads('Slow Water')).toBe('Slow Water');
  });
  it('RA-A29: each paragraph is decided on its own, after every line break', () => {
    expect(withRtlLeads('שורה\nSpotify נגמר')).toBe(`שורה\n${RLM}Spotify נגמר`);
    expect(withRtlLeads('Spotify מחוברת\nשורה\nKokonada בוחרת')).toBe(`${RLM}Spotify מחוברת\nשורה\n${RLM}Kokonada בוחרת`);
    expect(withRtlLeads('Spotify\nשורה')).toBe('Spotify\nשורה');
  });
  it('a mark at the start of a paragraph that begins inside nested text goes into that text', () => {
    const out = withRtlLeads(['', React.createElement(Text, { key: 'a' }, 'Spotify'), ' מחוברת']) as unknown[];
    const nested = out.find((c) => React.isValidElement(c)) as React.ReactElement<{ children: unknown }>;
    expect(([] as unknown[]).concat(nested.props.children).join('')).toBe(`${RLM}Spotify`);
  });
  it('RA-A31: a long text with no right-to-left letter is not read letter by letter', () => {
    const long = 'Spotify '.repeat(5000);
    const spy = jest.spyOn(String.prototype, 'codePointAt');
    expect(withRtlLeads(long)).toBe(long);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
