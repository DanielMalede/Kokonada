// UI-1174: Android lays out a Text by its first strong character (TextLayoutManager uses TextDirectionHeuristics.FIRSTSTRONG_LTR
// and ignores writingDirection, TextAttributeProps TA_KEY_BEST_WRITING_DIRECTION -> {}). A Hebrew line that starts with a Latin
// word ("Kokonada בוחרת", "Spotify מחוברת", a strap's name) is then drawn left to right. The rule: in a right-to-left app, a line
// that holds right-to-left letters but whose first strong character is Latin gets a right-to-left mark in front. A line with no
// right-to-left letter at all (a time, a code, an e-mail address, a track title on its own) is left as it is.
import React from 'react';
import { Text } from 'react-native';
import { RLM, needsRtlLead } from '../paragraphDirection';

const FSI = '\u2068';
const PDI = '\u2069';

describe('needsRtlLead', () => {
  it.each([
    '· Kokonada בוחרת',
    'Kokonada בוחרת מכל הסגנונות',
    'Spotify מחוברת',
    'Health Connect · אין גישה',
    '"Slow Water", מהנקודות שסימנת',
    `${FSI}Polar H10${PDI} · לפני 4 דק׳`,
    'R&B וסול',
  ])('a Hebrew line that starts Latin: %s', (s) => {
    expect(needsRtlLead(s)).toBe(true);
  });
  it.each(['בוקר טוב.', '40 דק׳', '3 מתוך 3 · הבחירה שלך', '12:05', 'a@b.c', 'Slow Water', '123456', '', `${RLM}Spotify מחוברת`])('left alone: %s', (s) => {
    expect(needsRtlLead(s)).toBe(false);
  });
  it('reads nested text in order, as Android reads one paragraph', () => {
    expect(needsRtlLead(['', React.createElement(Text, null, 'Spotify'), ' מחוברת'])).toBe(true);
    expect(needsRtlLead(['הקשר ', React.createElement(Text, null, '· Kokonada')])).toBe(false);
    expect(needsRtlLead([7, ' Kokonada', null, false, ' בוחרת'])).toBe(true);
  });
});
